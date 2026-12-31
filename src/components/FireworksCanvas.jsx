import { useEffect, useRef } from 'react';

const DT_CLAMP = 0.05;
const DPR_MAX = 2;
const MAX_MOBILE_GLINTS = 24;
const MAX_DESKTOP_GLINTS = 72;
const MAX_HISTORY_LEN = 16;
const CONFETTI_COLORS = [
  '#e83ed6', '#a78bfa', '#7c3aed', '#ffb85c',
  '#f06292', '#fde68a', '#f8fafc', '#c4b5fd',
];
const MAX_ROCKETS = 18;
const FLASH_THROTTLE_MS = 900;
const INTERACTIVE_SELECTOR =
  'button, a, input, textarea, select, [role="dialog"], .info-modal-overlay, .navbar, .navbar-drawer, .navbar-drawer-panel';

const TIER_CONFIG = {
  high: {
    resScale: 0.85,
    framePacingMs: 0,
    maxParticles: 1400,
    maxStrobes: 900,
    maxSmokes: 24,
    maxFlashes: 16,
    maxConfetti: 400,
    maxFuseSparks: 220,
  },
  balanced: {
    resScale: 0.72,
    framePacingMs: 0,
    maxParticles: 680,
    maxStrobes: 380,
    maxSmokes: 10,
    maxFlashes: 8,
    maxConfetti: 220,
    maxFuseSparks: 120,
  },
  potato: {
    resScale: 0.60,
    framePacingMs: 0,
    maxParticles: 520,
    maxStrobes: 180,
    maxSmokes: 5,
    maxFlashes: 4,
    maxConfetti: 160,
    maxFuseSparks: 80,
  },
};

const GLOW_PALETTE = {
  white: [255, 255, 255],
  gold: [255, 198, 102],
  magenta: [232, 62, 214],
  coral: [255, 138, 108],
  crimson: [255, 92, 126],
  violet: [164, 128, 255],
  ice: [182, 208, 255],
};

const FLASH_KEYS = ['gold', 'magenta', 'coral', 'crimson', 'violet', 'ice'];

const SMOKE_PALETTE = {
  violet: [112, 74, 224],
  rose: [208, 82, 142],
  amber: [220, 148, 78],
};

const ARCHETYPES = {
  magentaRibbon: {
    idx: 0,
    tint: 'violet',
    head: [255, 224, 253],
    mid: [232, 62, 214],
    tail: [109, 40, 217],
    smoke: 'violet',
    glowKey: 'magenta',
  },
  coralRibbon: {
    idx: 1,
    tint: 'coral',
    head: [255, 240, 204],
    mid: [255, 148, 86],
    tail: [188, 52, 128],
    smoke: 'rose',
    glowKey: 'coral',
  },
  chrysanthemumShift: {
    idx: 2,
    tint: 'gold',
    head: [255, 248, 220],
    mid: [255, 190, 92],
    tail: [186, 104, 28],
    strobeColors: [
      { rgb: [188, 208, 255], glowKey: 'ice' },
      { rgb: [167, 139, 250], glowKey: 'violet' },
      { rgb: [235, 230, 255], glowKey: 'white' },
    ],
    smoke: 'violet',
    glowKey: 'gold',
  },
  goldBrocade: {
    idx: 3,
    tint: 'gold',
    head: [255, 249, 228],
    mid: [245, 180, 84],
    tail: [168, 88, 18],
    smoke: 'amber',
    glowKey: 'gold',
  },
  fanBouquet: {
    idx: 4,
    tint: 'gold',
    head: [255, 255, 245],
    mid: [255, 210, 125],
    tail: [217, 122, 34],
    smoke: 'amber',
    glowKey: 'gold',
  },
  crimsonMine: {
    idx: 5,
    tint: 'coral',
    head: [255, 228, 220],
    mid: [255, 92, 118],
    tail: [204, 48, 156],
    smoke: 'rose',
    glowKey: 'crimson',
  },
  violetHalo: {
    idx: 6,
    tint: 'violet',
    head: [236, 224, 255],
    mid: [158, 122, 252],
    tail: [92, 48, 188],
    strobeColors: [
      { rgb: [196, 181, 253], glowKey: 'violet' },
      { rgb: [188, 208, 255], glowKey: 'ice' },
    ],
    smoke: 'violet',
    glowKey: 'violet',
  },
};

const ALPHA_LEVELS = [0.3, 0.62, 0.94];
const ALPHA_BUCKET_COUNT = ALPHA_LEVELS.length;
const ARCHETYPE_COUNT = Object.keys(ARCHETYPES).length;
const STROKE_SLOT_COUNT = ARCHETYPE_COUNT * 3;
const STROKE_BUCKET_COUNT = STROKE_SLOT_COUNT * ALPHA_BUCKET_COUNT;

function rand(min, max) {
  return min + Math.random() * (max - min);
}

function randInt(min, max) {
  return Math.floor(rand(min, max + 1));
}

function clamp(v, min, max) {
  return Math.min(Math.max(v, min), max);
}

function rgba(rgb, a) {
  return `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${clamp(a, 0, 1).toFixed(3)})`;
}

function rgbCss(rgb) {
  return `rgb(${rgb[0]},${rgb[1]},${rgb[2]})`;
}

// Precomputed fade lookup tables for hot loops
const FADE_POW_135 = new Float32Array(256);
const FADE_POW_125 = new Float32Array(256);
const FADE_POW_140 = new Float32Array(256);
for (let i = 0; i < 256; i++) {
  const t = 1 - i / 255;
  FADE_POW_135[i] = Math.pow(t, 1.35);
  FADE_POW_125[i] = Math.pow(t, 1.25);
  FADE_POW_140[i] = Math.pow(t, 1.4);
}

const STROKE_COLORS = new Array(STROKE_SLOT_COUNT);
for (const spec of Object.values(ARCHETYPES)) {
  spec.headCss = rgbCss(spec.head);
  spec.midCss = rgbCss(spec.mid);
  spec.tailCss = rgbCss(spec.tail);
  STROKE_COLORS[spec.idx * 3] = spec.tailCss;
  STROKE_COLORS[spec.idx * 3 + 1] = spec.midCss;
  STROKE_COLORS[spec.idx * 3 + 2] = spec.headCss;
}

const cornerColors = {};
const cornerGlowCss = {};
const cornerMixCss = {};
for (const [key, rgb] of Object.entries(GLOW_PALETTE)) {
  cornerColors[key] = {
    fin: rgba(rgb, 0.88),
    band: rgba(rgb, 0.9),
    nose: rgba(rgb, 0.96),
  };
  cornerGlowCss[key] = rgbCss(rgb);
  cornerMixCss[key] = rgbCss([
    Math.round((rgb[0] + 255) / 2),
    Math.round((rgb[1] + 240) / 2),
    Math.round((rgb[2] + 190) / 2),
  ]);
}

function createGlowSprite(rgb, size) {
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const c = size / 2;
  const ctx = off.getContext('2d');
  const grad = ctx.createRadialGradient(c, c, 0, c, c, c);
  grad.addColorStop(0, rgba([255, 255, 255], 0.96));
  grad.addColorStop(0.18, rgba(rgb, 0.78));
  grad.addColorStop(0.46, rgba(rgb, 0.24));
  grad.addColorStop(1, rgba(rgb, 0));
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return off;
}

function createFlashSprite(rgb, size) {
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const c = size / 2;
  const ctx = off.getContext('2d');
  const grad = ctx.createRadialGradient(c, c, 0, c, c, c);
  grad.addColorStop(0, rgba(rgb, 1));
  grad.addColorStop(0.28, rgba(rgb, 0.42));
  grad.addColorStop(0.65, rgba(rgb, 0.08));
  grad.addColorStop(1, rgba(rgb, 0));
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return off;
}

function createGlintSprite(size) {
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const c = size / 2;
  const s = size / 64;
  const ctx = off.getContext('2d');

  const halo = ctx.createRadialGradient(c, c, 0, c, c, 15 * s);
  halo.addColorStop(0, 'rgba(255,255,255,0.95)');
  halo.addColorStop(0.35, 'rgba(225,220,255,0.45)');
  halo.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, size, size);

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(c, 2 * s);
  ctx.quadraticCurveTo(c + 2.2 * s, c - 2.2 * s, size - 2 * s, c);
  ctx.quadraticCurveTo(c + 2.2 * s, c + 2.2 * s, c, size - 2 * s);
  ctx.quadraticCurveTo(c - 2.2 * s, c + 2.2 * s, 2 * s, c);
  ctx.quadraticCurveTo(c - 2.2 * s, c - 2.2 * s, c, 2 * s);
  ctx.closePath();
  ctx.fill();

  return off;
}

function createSmokeSprite(rgb, size) {
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const c = size / 2;
  const sc = size / 160;
  const ctx = off.getContext('2d');
  for (let i = 0; i < 4; i++) {
    const ox = (Math.random() - 0.5) * 28 * sc;
    const oy = (Math.random() - 0.5) * 24 * sc;
    const rad = rand(36, 56) * sc;
    const grad = ctx.createRadialGradient(c + ox, c + oy, 0, c + ox, c + oy, rad);
    grad.addColorStop(0, rgba(rgb, 0.085));
    grad.addColorStop(0.55, rgba(rgb, 0.032));
    grad.addColorStop(1, rgba(rgb, 0));
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(c + ox, c + oy, rad, 0, Math.PI * 2);
    ctx.fill();
  }
  return off;
}

// Packing pas di dalam 512x512 dengan padding 2px per sel
function createSpriteAtlas() {
  const atlas = document.createElement('canvas');
  atlas.width = 512;
  atlas.height = 512;
  const ctx = atlas.getContext('2d');
  const glowUVs = {};
  const flashUVs = {};
  const smokeUVs = {};
  const pad = 2;

  // Row 0 (y=2..62): 7 glow + 1 glint (sel 64x64, isi 60x60)
  const glowKeys = Object.keys(GLOW_PALETTE);
  for (let i = 0; i < glowKeys.length; i++) {
    const key = glowKeys[i];
    const x = i * 64 + pad;
    const y = pad;
    const sprite = createGlowSprite(GLOW_PALETTE[key], 60);
    ctx.drawImage(sprite, 0, 0, 60, 60, x, y, 60, 60);
    glowUVs[key] = { x, y, w: 60, h: 60 };
  }
  const glintSprite = createGlintSprite(60);
  const glintX = 7 * 64 + pad;
  ctx.drawImage(glintSprite, 0, 0, 60, 60, glintX, pad, 60, 60);
  const glintUV = { x: glintX, y: pad, w: 60, h: 60 };

  // Row 1-2 (y=66, y=194): 6 flash (sel 128x128, isi 124x124)
  for (let i = 0; i < FLASH_KEYS.length; i++) {
    const key = FLASH_KEYS[i];
    const col = i % 4;
    const row = Math.floor(i / 4);
    const x = col * 128 + pad;
    const y = 64 + row * 128 + pad;
    const sprite = createFlashSprite(GLOW_PALETTE[key], 124);
    ctx.drawImage(sprite, 0, 0, 124, 124, x, y, 124, 124);
    flashUVs[key] = { x, y, w: 124, h: 124 };
  }

  // Sisa slot row 2 (col 2,3) & row 3 (col 0): 3 smoke
  const smokeKeys = Object.keys(SMOKE_PALETTE);
  const smokeSlots = [
    { col: 2, row: 1 },
    { col: 3, row: 1 },
    { col: 0, row: 2 },
  ];
  for (let i = 0; i < smokeKeys.length; i++) {
    const key = smokeKeys[i];
    const slot = smokeSlots[i];
    const x = slot.col * 128 + pad;
    const y = 64 + slot.row * 128 + pad;
    const sprite = createSmokeSprite(SMOKE_PALETTE[key], 124);
    ctx.drawImage(sprite, 0, 0, 124, 124, x, y, 124, 124);
    smokeUVs[key] = { x, y, w: 124, h: 124 };
  }

  return { atlas, glowUVs, flashUVs, smokeUVs, glintUV };
}

function strokePolyline(ctx, pts, startIdx) {
  ctx.beginPath();
  ctx.moveTo(pts[startIdx].x, pts[startIdx].y);
  for (let i = startIdx + 1; i < pts.length; i++) {
    ctx.lineTo(pts[i].x, pts[i].y);
  }
  ctx.stroke();
}

function pushRingPoint(p, x, y) {
  p.hx[p.hHead] = x;
  p.hy[p.hHead] = y;
  p.hHead = (p.hHead + 1) % p.historyLen;
  if (p.hCount < p.historyLen) p.hCount++;
}

function toAlphaBucket(alpha) {
  if (alpha >= 0.72) return 2;
  if (alpha >= 0.42) return 1;
  return 0;
}

function detectInitialTier(isMobilePerf) {
  const mem = typeof navigator.deviceMemory === 'number' ? navigator.deviceMemory : 8;
  const cores = typeof navigator.hardwareConcurrency === 'number' ? navigator.hardwareConcurrency : 8;
  if (isMobilePerf && mem <= 4) return 'potato';
  if (isMobilePerf || mem <= 3 || cores <= 2) return 'balanced';
  return 'high';
}

function FireworksCanvas({
  mode = 'ambient',
  salvoSignal = 0,
  targetMs = null,
  onExplosion,
  onFlashTint,
  onHeroBurst,
  onTierChange,
}) {
  const canvasRef = useRef(null);
  const modeRef = useRef(mode);
  const targetMsRef = useRef(targetMs);
  const onExplosionRef = useRef(onExplosion);
  const onFlashTintRef = useRef(onFlashTint);
  const onHeroBurstRef = useRef(onHeroBurst);
  const onTierChangeRef = useRef(onTierChange);
  const applyModeRef = useRef(null);
  const triggerSalvoRef = useRef(null);
  const lastSalvoRef = useRef(salvoSignal);
  const lastTintAtRef = useRef(0);

  useEffect(() => {
    onExplosionRef.current = onExplosion;
  }, [onExplosion]);

  useEffect(() => {
    onFlashTintRef.current = onFlashTint;
  }, [onFlashTint]);

  useEffect(() => {
    onHeroBurstRef.current = onHeroBurst;
  }, [onHeroBurst]);

  useEffect(() => {
    targetMsRef.current = targetMs;
  }, [targetMs]);

  useEffect(() => {
    onTierChangeRef.current = onTierChange;
  }, [onTierChange]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = window.innerWidth || 1280;
    let height = window.innerHeight || 720;
    let lastW = 0;
    let lastH = 0;
    let lastDpr = 0;
    let currentDpr = 1;
    let transformScale = 1;
    let isNarrow = false;
    let isPortrait = false;
    let isShort = false;
    let isMobilePerf = false;
    let needsClear = true;
    let cornerBodyGrad;
    let rocketScale = 1;
    let burstScale = 1;
    let rafId = 0;
    let lastTime = performance.now();
    let hidden = document.hidden;
    let reducedMotion = false;

    let currentTier = 'high';
    let tierInitialized = false;
    let resScale = 1.0;
    let framePacingMs = 0;
    let emaFrameMs = 16.67;
    let slowFrames = 0;
    let maxParticles = 1400;
    let maxStrobes = 900;
    let maxSmokes = 24;
    let maxFlashes = 16;
    let maxConfetti = 400;
    let maxFuseSparks = 220;

    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    reducedMotion = mq.matches;

    const particles = [];
    const particlePool = [];
    const strobes = [];
    const smokes = [];
    const flashes = [];
    const rockets = [];
    const fuseSparks = [];
    const confetti = [];
    const lastSmokeByCorner = [0, 0, 0, 0];
    const sparkCounts = [0, 0, 0, 0];
    const modeTimers = new Set();
    const fxTimers = new Set();

    let pOverwrite = 0;
    let sOverwrite = 0;
    let smOverwrite = 0;
    let fOverwrite = 0;
    let cOverwrite = 0;
    let fsOverwrite = 0;

    const strokeBucketItems = Array.from({ length: STROKE_BUCKET_COUNT }, () => []);
    const strokeBucketOffs = Array.from({ length: STROKE_BUCKET_COUNT }, () => []);
    const confettiSolidBuckets = Array.from({ length: CONFETTI_COLORS.length }, () => []);
    const confettiFadeList = [];

    let cornerConfigs = [];
    const cornerPoses = [
      { angle: 0, tailLocalX: 0, noseBaseLocalX: 0, noseTipLocalX: 0, cpLX: 0, cpLY: 0, endLX: 0, endLY: 0, tipX: 0, tipY: 0 },
      { angle: 0, tailLocalX: 0, noseBaseLocalX: 0, noseTipLocalX: 0, cpLX: 0, cpLY: 0, endLX: 0, endLY: 0, tipX: 0, tipY: 0 },
      { angle: 0, tailLocalX: 0, noseBaseLocalX: 0, noseTipLocalX: 0, cpLX: 0, cpLY: 0, endLX: 0, endLY: 0, tipX: 0, tipY: 0 },
      { angle: 0, tailLocalX: 0, noseBaseLocalX: 0, noseTipLocalX: 0, cpLX: 0, cpLY: 0, endLX: 0, endLY: 0, tipX: 0, tipY: 0 },
    ];
    let cornerPosesValid = false;

    const { atlas: spriteAtlas, glowUVs, flashUVs, smokeUVs, glintUV } = createSpriteAtlas();

    function applyTier(tier, shouldResizeCanvas = true) {
      currentTier = tier;
      const cfg = TIER_CONFIG[tier];
      resScale = cfg.resScale;
      framePacingMs = cfg.framePacingMs;
      maxParticles = cfg.maxParticles;
      maxStrobes = cfg.maxStrobes;
      maxSmokes = cfg.maxSmokes;
      maxFlashes = cfg.maxFlashes;
      maxFuseSparks = cfg.maxFuseSparks;
      maxConfetti = cfg.maxConfetti;
      if (shouldResizeCanvas) {
        transformScale = currentDpr * resScale;
        canvas.width = Math.round(width * transformScale);
        canvas.height = Math.round(height * transformScale);
        ctx.setTransform(transformScale, 0, 0, transformScale, 0, 0);
        needsClear = true;
      }
      onTierChangeRef.current?.(tier);
    }

    function schedule(timerSet, fn, ms) {
      const id = setTimeout(() => {
        timerSet.delete(id);
        fn();
      }, ms);
      timerSet.add(id);
      return id;
    }

    function clearTimerSet(timerSet) {
      timerSet.forEach((id) => clearTimeout(id));
      timerSet.clear();
    }

    function getCornerConfigs(w, h) {
      let topY;
      let bottomY;
      let sideX;
      if (isPortrait) {
        topY = clamp(h * 0.16, 108, 152);
        bottomY = h - clamp(h * 0.175, 122, 162);
        sideX = clamp(w * 0.135, 48, 74);
      } else if (isShort) {
        topY = clamp(h * 0.19, 76, 98);
        bottomY = h - clamp(h * 0.23, 86, 108);
        sideX = clamp(w * 0.085, 48, 96);
      } else {
        topY = clamp(h * 0.145, 86, 128);
        bottomY = h - clamp(h * 0.125, 86, 124);
        sideX = clamp(w * 0.085, 42, 112);
      }

      const tlX = isPortrait ? w * 0.29 : w * 0.24;
      const trX = isPortrait ? w * 0.71 : w * 0.76;
      const topTargetY = isPortrait ? h * 0.24 : h * 0.28;
      const bottomTargetY = isPortrait ? h * 0.64 : h * 0.52;
      const blX = isPortrait ? w * 0.29 : w * 0.22;
      const brX = isPortrait ? w * 0.71 : w * 0.78;

      return [
        { idx: 0, key: 'topLeft', x: sideX, y: topY, glowKey: 'magenta', smokeKey: 'violet', burstType: 'magentaRibbon', targetX: tlX, targetY: topTargetY },
        { idx: 1, key: 'topRight', x: w - sideX, y: topY, glowKey: 'coral', smokeKey: 'rose', burstType: 'coralRibbon', targetX: trX, targetY: topTargetY },
        { idx: 2, key: 'bottomLeft', x: sideX, y: bottomY, glowKey: 'violet', smokeKey: 'violet', burstType: 'violetHalo', targetX: blX, targetY: bottomTargetY },
        { idx: 3, key: 'bottomRight', x: w - sideX, y: bottomY, glowKey: 'gold', smokeKey: 'amber', burstType: 'goldBrocade', targetX: brX, targetY: bottomTargetY },
      ];
    }

    function updateCornerPoses(burn) {
      const midX = width * 0.5;
      const midY = height * 0.5;
      const tailLocalX = -16 * rocketScale;
      const noseBaseLocalX = 14 * rocketScale;
      const noseTipLocalX = 27 * rocketScale;
      const fuseLen = (32 - burn * 27) * rocketScale;

      for (let i = 0; i < 4; i++) {
        const c = cornerConfigs[i];
        const pose = cornerPoses[i];
        const angle = Math.atan2(midY - c.y, midX - c.x);
        const cos = Math.cos(angle);
        const sin = Math.sin(angle);
        const bendSign = i === 0 || i === 3 ? 1 : -1;
        const cpLX = tailLocalX - fuseLen * 0.5;
        const cpLY = bendSign * fuseLen * 0.36;
        const endLX = tailLocalX - fuseLen;
        const endLY = bendSign * fuseLen * 0.1;

        pose.angle = angle;
        pose.tailLocalX = tailLocalX;
        pose.noseBaseLocalX = noseBaseLocalX;
        pose.noseTipLocalX = noseTipLocalX;
        pose.cpLX = cpLX;
        pose.cpLY = cpLY;
        pose.endLX = endLX;
        pose.endLY = endLY;
        pose.tipX = c.x + endLX * cos - endLY * sin;
        pose.tipY = c.y + endLX * sin + endLY * cos;
      }
      cornerPosesValid = true;
    }

    function resize(force = false) {
      const rect = canvas.getBoundingClientRect();
      width = rect.width || window.innerWidth || 1280;
      height = rect.height || window.innerHeight || 720;

      const isCoarse = window.matchMedia('(pointer: coarse)').matches;
      const nextNarrow = width < 540;
      const nextPortrait = height > width * 1.1;
      const nextShort = height < 520;
      const nextMobilePerf = nextNarrow || nextShort || isCoarse;
      const dpr = Math.min(window.devicePixelRatio || 1, nextMobilePerf ? 1 : DPR_MAX);

      // Guard address-bar vertikal khusus mobile
      if (!force && nextMobilePerf && width === lastW && Math.abs(height - lastH) < 120 && dpr === lastDpr) {
        return;
      }
      if (!force && width === lastW && height === lastH && dpr === lastDpr) return;

      isNarrow = nextNarrow;
      isPortrait = nextPortrait;
      isShort = nextShort;
      isMobilePerf = nextMobilePerf;
      lastW = width;
      lastH = height;
      lastDpr = dpr;
      currentDpr = dpr;

      if (!tierInitialized) {
        tierInitialized = true;
        applyTier(detectInitialTier(isMobilePerf), false);
      }

      const baseScale = clamp(Math.min(width, height) / 860, 0.58, 1.32);
      rocketScale = isPortrait
        ? clamp(width / 740, 0.48, 0.72)
        : isShort
          ? clamp(height / 640, 0.5, 0.78)
          : baseScale;
      burstScale = isPortrait
        ? clamp(width / 760, 0.48, 0.68)
        : isShort
          ? clamp(height / 760, 0.44, 0.72)
          : baseScale;

      transformScale = currentDpr * resScale;
      canvas.width = Math.round(width * transformScale);
      canvas.height = Math.round(height * transformScale);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(transformScale, 0, 0, transformScale, 0, 0);

      const hw = 5.5 * rocketScale;
      cornerBodyGrad = ctx.createLinearGradient(0, -hw, 0, hw);
      cornerBodyGrad.addColorStop(0, 'rgba(68, 56, 94, 0.96)');
      cornerBodyGrad.addColorStop(0.38, 'rgba(118, 102, 152, 0.96)');
      cornerBodyGrad.addColorStop(1, 'rgba(30, 22, 46, 0.96)');

      cornerConfigs = getCornerConfigs(width, height);
      cornerPosesValid = false;
      needsClear = true;
    }

    function emitFlashTint(tint) {
      if (isMobilePerf || modeRef.current !== 'celebration' || !onFlashTintRef.current) return;
      const now = performance.now();
      if (now - lastTintAtRef.current < FLASH_THROTTLE_MS) return;
      lastTintAtRef.current = now;
      onFlashTintRef.current(tint);
    }

    function addSmoke(x, y, smokeKey, intensity, maxAlphaOverride) {
      const mobileScale = isMobilePerf || currentTier === 'potato' ? 0.65 : 1;
      const alphaScale = isMobilePerf || currentTier === 'potato' ? 0.75 : 1;
      const size = clamp(rand(130, 195) * burstScale * intensity * mobileScale, 70, 260);
      const grow = rand(18, 30) * burstScale * mobileScale;
      const maxAlpha = (maxAlphaOverride != null
        ? (reducedMotion ? maxAlphaOverride * 0.62 : maxAlphaOverride)
        : (reducedMotion ? 0.36 : 0.58)) * alphaScale;
      const vx = rand(-10, 10) * burstScale;
      const vy = rand(-22, -10) * burstScale;
      const life = rand(2.2, 3.5);

      if (smokes.length < maxSmokes) {
        smokes.push({ x, y, vx, vy, size, grow, maxAlpha, life, age: 0, smokeKey });
      } else {
        const sm = smokes[smOverwrite % maxSmokes];
        smOverwrite++;
        sm.x = x; sm.y = y; sm.vx = vx; sm.vy = vy;
        sm.size = size; sm.grow = grow; sm.maxAlpha = maxAlpha;
        sm.life = life; sm.age = 0; sm.smokeKey = smokeKey;
      }
    }

    function addFlash(x, y, flashKey, intensity, options = {}) {
      const baseOpacity = options.opacity != null ? options.opacity : 0.16 * intensity;
      const mobileScale = isMobilePerf || currentTier === 'potato' ? 0.68 : 1;
      const opacity = clamp(isMobilePerf ? baseOpacity * 1.1 : baseOpacity, 0.06, 0.28);
      const radius = Math.min(rand(options.minRadius ?? 120, options.maxStartRadius ?? 185) * burstScale * intensity * mobileScale, 260);
      const maxRadius = Math.min(rand(options.minEndRadius ?? 210, options.maxEndRadius ?? 300) * burstScale * intensity * mobileScale, isMobilePerf || currentTier === 'potato' ? 300 : 400);
      const life = options.life ?? rand(0.38, 0.62);

      if (flashes.length < maxFlashes) {
        flashes.push({ x, y, flashKey, radius, maxRadius, opacity, life, age: 0 });
      } else {
        const f = flashes[fOverwrite % maxFlashes];
        fOverwrite++;
        f.x = x; f.y = y; f.flashKey = flashKey;
        f.radius = radius; f.maxRadius = maxRadius;
        f.opacity = opacity; f.life = life; f.age = 0;
      }
    }

    function acquireParticle() {
      if (particles.length < maxParticles) {
        const p = particlePool.length > 0
          ? particlePool.pop()
          : { hx: new Float32Array(MAX_HISTORY_LEN), hy: new Float32Array(MAX_HISTORY_LEN) };
        particles.push(p);
        return p;
      }
      const p = particles[pOverwrite % maxParticles];
      pOverwrite++;
      return p;
    }

    function pushParticle(
      x, y, vx, vy, gravity, drag, life, headWidth, alphaScale,
      historyLen, spec, hasGlint, glintSize, shiftAt = null, strobeColors = null,
      strobeCopies = null, strobeSpread = null, strobeLife = null, strobeSize = null
    ) {
      const p = acquireParticle();
      const useShort = isMobilePerf || currentTier === 'potato';
      p.x = x; p.y = y; p.vx = vx; p.vy = vy;
      p.gravity = gravity; p.drag = drag;
      p.life = useShort ? life * 0.85 : life;
      p.age = 0;
      p.headWidth = headWidth;
      p.alphaScale = alphaScale;
      p.historyLen = Math.min(useShort ? Math.min(historyLen, 7) : historyLen, MAX_HISTORY_LEN);
      p.archIdx = spec.idx;
      p.glowKey = spec.glowKey;
      p.hasGlint = hasGlint;
      p.glintSize = glintSize;
      p.shiftAt = shiftAt;
      p.shifted = false;
      p.strobeColors = strobeColors;
      p.strobeCopies = strobeCopies;
      p.strobeSpread = strobeSpread;
      p.strobeLife = strobeLife;
      p.strobeSize = strobeSize;
      p.hHead = 0;
      p.hCount = 0;
      p._alpha = 1;
      p._t = 0;
      pushRingPoint(p, x, y);
    }

    function pushStrobe(x, y, vx, vy, gravity, drag, life, freq, phase, size, glowKey) {
      const scaledSize = isMobilePerf || currentTier === 'potato' ? size * 0.84 : size;
      if (strobes.length < maxStrobes) {
        strobes.push({ x, y, vx, vy, gravity, drag, life, age: 0, freq, phase, size: scaledSize, glowKey });
      } else {
        const s = strobes[sOverwrite % maxStrobes];
        sOverwrite++;
        s.x = x; s.y = y; s.vx = vx; s.vy = vy;
        s.gravity = gravity; s.drag = drag; s.life = life; s.age = 0;
        s.freq = freq; s.phase = phase; s.size = scaledSize; s.glowKey = glowKey;
      }
    }

    function pushConfetti(x, y, vx, vy, gravity, drag, angle, spin, swayFreq, swayAmp, flipFreq, phase, life, kind, w, h, colorIdx) {
      if (confetti.length < maxConfetti) {
        confetti.push({ x, y, vx, vy, gravity, drag, angle, spin, swayFreq, swayAmp, flipFreq, phase, life, age: 0, kind, w, h, colorIdx });
      } else {
        const c = confetti[cOverwrite % maxConfetti];
        cOverwrite++;
        c.x = x; c.y = y; c.vx = vx; c.vy = vy;
        c.gravity = gravity; c.drag = drag; c.angle = angle; c.spin = spin;
        c.swayFreq = swayFreq; c.swayAmp = swayAmp; c.flipFreq = flipFreq; c.phase = phase;
        c.life = life; c.age = 0; c.kind = kind; c.w = w; c.h = h; c.colorIdx = colorIdx;
      }
    }

    function spawnConfettiBurst(x, y, count, options = {}) {
      const spread = options.spread ?? Math.PI * 2;
      const baseAngle = options.baseAngle ?? -Math.PI / 2;
      const minSpeed = options.minSpeed ?? 120;
      const maxSpeed = options.maxSpeed ?? 420;
      const sizeScale = isMobilePerf ? 0.85 : 1;
      const total = Math.max(1, Math.round(count * (reducedMotion ? 0.4 : 1)));
      const gScale = Math.max(burstScale, 0.55);
      for (let i = 0; i < total; i++) {
        const roll = Math.random();
        let kind;
        let w;
        let h;
        if (roll < 0.55) {
          kind = 'rect';
          w = rand(5, 9);
          h = rand(3, 5);
        } else if (roll < 0.77) {
          kind = 'ribbon';
          w = rand(2.5, 3.8);
          h = rand(11, 16);
        } else {
          kind = 'glitter';
          w = rand(2.5, 4);
          h = rand(2.5, 4);
        }
        const isGlitter = kind === 'glitter';
        const angle = baseAngle + rand(-spread * 0.5, spread * 0.5);
        const speed = rand(minSpeed, maxSpeed);
        pushConfetti(
          x, y,
          Math.cos(angle) * speed,
          Math.sin(angle) * speed,
          isGlitter ? rand(60, 95) * gScale : rand(115, 165) * gScale,
          0.978,
          rand(0, Math.PI * 2),
          rand(-6, 6),
          rand(2.5, 5.2),
          rand(35, 85) * Math.max(burstScale, 0.5),
          rand(4.5, 9),
          rand(0, Math.PI * 2),
          isGlitter ? rand(1.8, 3.4) : rand(2.8, 5.2),
          kind,
          w * sizeScale,
          h * sizeScale,
          randInt(0, CONFETTI_COLORS.length - 1)
        );
      }
    }

    function spawnConfettiCannons(perSide) {
      spawnConfettiBurst(width * 0.04, height * 0.92, perSide, {
        baseAngle: -Math.PI * 0.34,
        spread: 0.72,
        minSpeed: 320,
        maxSpeed: 640,
      });
      spawnConfettiBurst(width * 0.96, height * 0.92, perSide, {
        baseAngle: -Math.PI * 0.66,
        spread: 0.72,
        minSpeed: 320,
        maxSpeed: 640,
      });
    }

    function spawnGrandFinaleBurst(x, y) {
      const mobileScale = isMobilePerf ? 0.85 : 1;
      const rmFactor = (reducedMotion ? 0.56 : 1) * mobileScale;
      const outerSpec = ARCHETYPES.chrysanthemumShift;
      const magentaSpec = ARCHETYPES.magentaRibbon;
      const coralSpec = ARCHETYPES.coralRibbon;

      addFlash(x, y, 'gold', 1.35, {
        opacity: 0.25,
        minRadius: 190,
        maxStartRadius: 240,
        minEndRadius: 380,
        maxEndRadius: 460,
        life: 0.82,
      });
      addSmoke(x, y, 'amber', 1.35, 0.4);

      onExplosionRef.current?.({
        xRatio: clamp(x / Math.max(1, width), 0, 1),
        intensity: 1.35,
        type: 'chrysanthemumShift',
        palette: 'gold',
      });
      emitFlashTint('gold');

      const outerIntensity = 1.65;
      const outerCount = Math.max(isMobilePerf ? 40 : 50, Math.round(randInt(88, 108) * rmFactor));
      for (let i = 0; i < outerCount; i++) {
        const ring = i % 3 === 0 ? 0.72 : i % 3 === 1 ? 0.92 : 1.08;
        const angle = (i / outerCount) * Math.PI * 2 + rand(-0.05, 0.05);
        const speed = ring * rand(320, 440) * burstScale * outerIntensity;
        pushParticle(
          x, y,
          Math.cos(angle) * speed,
          Math.sin(angle) * speed,
          112 * burstScale, 0.962, rand(1.3, 1.75),
          rand(2.5, 3.8) * burstScale, 1, randInt(11, 15),
          outerSpec, Math.random() < 0.22, rand(19, 30) * burstScale,
          rand(0.46, 0.72), outerSpec.strobeColors,
          isMobilePerf ? 2 : 3,
          { vx: 78, vyMin: -66, vyMax: 46 },
          [2.0, 3.2], [15, 24]
        );
      }

      const ribbonCount = Math.max(isMobilePerf ? 10 : 12, Math.round(randInt(14, 18) * rmFactor));
      const baseAngle = rand(0, Math.PI * 2);
      const layers = [
        { spec: magentaSpec, offset: 0 },
        { spec: coralSpec, offset: Math.PI / ribbonCount },
      ];
      for (const layer of layers) {
        const layerIntensity = rand(1.15, 1.35);
        for (let i = 0; i < ribbonCount; i++) {
          const angle = baseAngle + layer.offset + (i / ribbonCount) * Math.PI * 2 + rand(-0.07, 0.07);
          const speed = rand(340, 520) * burstScale * layerIntensity;
          pushParticle(
            x, y,
            Math.cos(angle) * speed,
            Math.sin(angle) * speed - 30 * burstScale,
            160 * burstScale, 0.967, rand(1.55, 2.2),
            rand(2.6, 3.9) * burstScale, 1, randInt(10, 14),
            layer.spec, Math.random() < 0.28, rand(20, 30) * burstScale
          );
        }
      }

      spawnConfettiBurst(x, y, isMobilePerf ? 56 : 110, { minSpeed: 90, maxSpeed: 380 });
    }

    function spawnBurst(x, y, type = 'chrysanthemumShift', intensity = 1.0, options = {}) {
      const spec = ARCHETYPES[type] || ARCHETYPES.chrysanthemumShift;
      const countScale = options.countScale ?? 1;
      const soft = Boolean(options.soft);
      const mobileScale = isMobilePerf ? 0.88 : 1;
      const rmFactor = (reducedMotion ? 0.55 : 1) * countScale * mobileScale;
      const widthScale = soft ? 0.76 : 1;
      const alphaScale = soft ? 0.76 : 1;
      const strobeCopies = options.strobeCopies;
      const strobeSize = soft ? [9, 14] : null;
      const strobeLife = soft ? [1.1, 1.9] : null;

      addFlash(x, y, spec.glowKey, intensity, soft ? { opacity: 0.1 * intensity } : undefined);
      addSmoke(x, y, spec.smoke, intensity, soft ? 0.32 : undefined);

      onExplosionRef.current?.({
        xRatio: clamp(x / Math.max(1, width), 0, 1),
        intensity,
        type,
        palette: spec.tint,
      });
      emitFlashTint(spec.tint);

      if (type === 'magentaRibbon' || type === 'coralRibbon') {
        const count = Math.max(soft ? 8 : 14, Math.round(randInt(24, 34) * rmFactor));
        const angleBase = rand(0, Math.PI * 2);
        for (let i = 0; i < count; i++) {
          const angle = angleBase + (i / count) * Math.PI * 2 + rand(-0.08, 0.08);
          const speed = rand(360, 560) * burstScale * intensity;
          pushParticle(
            x, y, Math.cos(angle) * speed, Math.sin(angle) * speed - 35 * burstScale,
            165 * burstScale, 0.968, rand(soft ? 1.35 : 1.65, soft ? 1.9 : 2.35),
            rand(3.1, 4.7) * burstScale * widthScale, alphaScale,
            soft ? randInt(8, 11) : randInt(11, 16), spec,
            Math.random() < (soft ? 0.16 : 0.34), rand(22, 34) * burstScale * widthScale
          );
        }
        return;
      }

      if (type === 'chrysanthemumShift') {
        const count = Math.max(soft ? 14 : 26, Math.round(randInt(54, 74) * rmFactor));
        for (let i = 0; i < count; i++) {
          const ring = i % 3 === 0 ? 0.68 : i % 3 === 1 ? 0.88 : 1.04;
          const angle = (i / count) * Math.PI * 2 + rand(-0.06, 0.06);
          const speed = ring * rand(320, 440) * burstScale * intensity;
          pushParticle(
            x, y, Math.cos(angle) * speed, Math.sin(angle) * speed,
            118 * burstScale, 0.963, rand(soft ? 0.95 : 1.15, soft ? 1.35 : 1.55),
            rand(2.2, 3.4) * burstScale * widthScale, alphaScale,
            soft ? randInt(6, 9) : randInt(8, 12), spec,
            Math.random() < (soft ? 0.08 : 0.16), rand(16, 26) * burstScale * widthScale,
            rand(0.46, 0.66), spec.strobeColors, strobeCopies, null, strobeLife, strobeSize
          );
        }
        return;
      }

      if (type === 'goldBrocade') {
        const count = Math.max(soft ? 12 : 24, Math.round(randInt(46, 64) * rmFactor));
        for (let i = 0; i < count; i++) {
          const angle = (i / count) * Math.PI * 2 + rand(-0.1, 0.1);
          const speed = rand(230, 470) * burstScale * intensity;
          pushParticle(
            x, y, Math.cos(angle) * speed, Math.sin(angle) * speed - 20 * burstScale,
            185 * burstScale, 0.966, rand(soft ? 1.45 : 1.9, soft ? 2.1 : 2.75),
            rand(2.4, 3.7) * burstScale * widthScale, alphaScale,
            soft ? randInt(8, 11) : randInt(10, 15), spec,
            Math.random() < (soft ? 0.1 : 0.22), rand(18, 28) * burstScale * widthScale
          );
        }
        return;
      }

      if (type === 'fanBouquet') {
        const fans = reducedMotion || soft ? 2 : randInt(2, 3);
        const perFan = Math.max(soft ? 7 : 11, Math.round(randInt(18, 24) * rmFactor));
        const lean = x < width * 0.5 ? 0.34 : -0.34;
        for (let f = 0; f < fans; f++) {
          const centerAngle = -Math.PI / 2 + lean + (f - (fans - 1) / 2) * 0.34;
          const halfSpread = rand(0.24, 0.34);
          for (let i = 0; i < perFan; i++) {
            const frac = perFan > 1 ? i / (perFan - 1) : 0.5;
            const angle = centerAngle - halfSpread + frac * halfSpread * 2 + rand(-0.04, 0.04);
            const speed = rand(430, 660) * burstScale * intensity;
            pushParticle(
              x, y, Math.cos(angle) * speed, Math.sin(angle) * speed,
              215 * burstScale, 0.967, rand(soft ? 1.05 : 1.3, soft ? 1.55 : 1.9),
              rand(2.2, 3.4) * burstScale * widthScale, alphaScale,
              soft ? randInt(7, 10) : randInt(9, 13), spec,
              Math.random() < (soft ? 0.1 : 0.2), rand(16, 26) * burstScale * widthScale
            );
          }
        }
        return;
      }

      if (type === 'crimsonMine') {
        const count = Math.max(soft ? 12 : 20, Math.round(randInt(42, 58) * rmFactor));
        for (let i = 0; i < count; i++) {
          const angle = rand(0, Math.PI * 2);
          const speed = rand(240, 470) * burstScale * intensity;
          pushParticle(
            x, y, Math.cos(angle) * speed, Math.sin(angle) * speed,
            145 * burstScale, 0.958, rand(soft ? 0.9 : 1.05, soft ? 1.35 : 1.55),
            rand(2.5, 4.0) * burstScale * widthScale, alphaScale,
            soft ? randInt(5, 8) : randInt(7, 11), spec,
            Math.random() < (soft ? 0.1 : 0.2), rand(18, 28) * burstScale * widthScale
          );
        }
        const pops = reducedMotion || soft ? 2 : randInt(3, 5);
        const strobesPerPop = soft ? 3 : 5;
        for (let i = 0; i < pops; i++) {
          const ang = rand(0, Math.PI * 2);
          const dist = rand(55, 130) * burstScale * intensity;
          schedule(
            fxTimers,
            () => {
              if (hidden) return;
              const px = x + Math.cos(ang) * dist;
              const py = y + Math.sin(ang) * dist;
              for (let j = 0; j < strobesPerPop; j++) {
                const a2 = rand(0, Math.PI * 2);
                const sp = rand(60, 140) * burstScale;
                pushStrobe(
                  px, py, Math.cos(a2) * sp, Math.sin(a2) * sp,
                  55 * burstScale, 0.94, rand(0.45, 0.85),
                  rand(24, 38), rand(0, Math.PI * 2),
                  rand(soft ? 8 : 11, soft ? 13 : 18) * burstScale,
                  j % 2 === 0 ? 'white' : 'coral'
                );
              }
            },
            rand(260, 560)
          );
        }
        return;
      }

      const count = Math.max(soft ? 10 : 18, Math.round(randInt(32, 46) * rmFactor));
      for (let i = 0; i < count; i++) {
        const angle = (i / count) * Math.PI * 2 + rand(-0.08, 0.08);
        const speed = rand(210, 340) * burstScale * intensity;
        pushParticle(
          x, y, Math.cos(angle) * speed, Math.sin(angle) * speed,
          82 * burstScale, 0.962, rand(soft ? 1.15 : 1.4, soft ? 1.7 : 2.1),
          rand(2.0, 3.0) * burstScale * widthScale, alphaScale,
          soft ? randInt(5, 8) : randInt(7, 11), spec,
          Math.random() < (soft ? 0.08 : 0.16), rand(16, 24) * burstScale * widthScale,
          0.55, spec.strobeColors, strobeCopies, null, strobeLife, strobeSize
        );
      }
    }

    function launchRocket(targetX, targetY, type, intensity = 1.0, options = {}) {
      if (rockets.length >= MAX_ROCKETS && !options.hero) {
        spawnBurst(targetX, targetY, type, intensity, options.burstOptions);
        return;
      }
      const startX = options.startX != null
        ? options.startX
        : clamp(targetX + rand(-width * 0.08, width * 0.08), width * 0.05, width * 0.95);
      const startY = options.startY != null ? options.startY : height + 16;
      rockets.push({
        startX, startY, targetX, targetY, x: startX, y: startY,
        curve: options.curve != null ? options.curve : rand(-45, 45) * burstScale,
        duration: options.duration != null ? options.duration : rand(0.46, 0.72),
        age: 0, type, intensity,
        hero: Boolean(options.hero),
        maxTrail: options.hero ? 16 : 9,
        burstOptions: options.burstOptions,
        trail: [{ x: startX, y: startY }],
      });
    }

    function pickWingTarget(side) {
      const isLeft = side === 'left';
      if (isPortrait) {
        return {
          x: isLeft ? rand(width * 0.2, width * 0.36) : rand(width * 0.64, width * 0.8),
          y: rand(height * 0.15, height * 0.44),
        };
      }
      return {
        x: isLeft ? rand(width * 0.11, width * 0.31) : rand(width * 0.69, width * 0.89),
        y: rand(height * 0.18, height * 0.54),
      };
    }

    function getFuseBurn(isCritical) {
      const remainingSec = targetMsRef.current
        ? Math.max(0, (targetMsRef.current - Date.now()) / 1000)
        : isCritical ? 5 : 20;
      return clamp(1 - remainingSec / 30, 0, 1);
    }

    function spawnFinaleBarrage() {
      for (let i = 0; i < cornerConfigs.length; i++) {
        const c = cornerConfigs[i];
        launchRocket(c.targetX, c.targetY, c.burstType, rand(1.05, 1.25), {
          startX: c.x,
          startY: c.y,
          curve: rand(-20, 20) * rocketScale,
          duration: rand(0.44, 0.56),
          hero: false,
          maxTrail: 12,
          burstOptions: { countScale: isNarrow ? 0.74 : width < 768 ? 0.8 : 0.88 },
        });
      }
      launchRocket(width * 0.5, isPortrait ? height * 0.38 : height * 0.34, 'chrysanthemumShift', 1.65, {
        startX: width * 0.5,
        startY: height + 16,
        curve: 0,
        duration: 0.58,
        hero: true,
      });
      schedule(
        modeTimers,
        () => {
          if ((modeRef.current !== 'finale' && modeRef.current !== 'celebration') || hidden) return;
          launchRocket(width * 0.28, height * 0.38, 'magentaRibbon', rand(1.08, 1.24), {
            curve: rand(-20, 20) * rocketScale,
            duration: rand(0.52, 0.66),
            hero: false,
            burstOptions: isMobilePerf ? { countScale: 0.82 } : undefined,
          });
          launchRocket(width * 0.72, height * 0.38, 'coralRibbon', rand(1.08, 1.24), {
            curve: rand(-20, 20) * rocketScale,
            duration: rand(0.52, 0.66),
            hero: false,
            burstOptions: isMobilePerf ? { countScale: 0.82 } : undefined,
          });
        },
        480
      );
    }

    function spawnCelebrationWave() {
      if (modeRef.current !== 'celebration') return;
      if (!hidden) {
        const waveSize = reducedMotion ? 1 : isMobilePerf ? randInt(2, 3) : randInt(3, 4);
        if (!reducedMotion) {
          spawnConfettiBurst(rand(width * 0.1, width * 0.9), -12, isMobilePerf ? 5 : 10, {
            baseAngle: Math.PI / 2,
            spread: 1.05,
            minSpeed: 30,
            maxSpeed: 100,
          });
        }
        for (let i = 0; i < waveSize; i++) {
          schedule(
            modeTimers,
            () => {
              if (modeRef.current !== 'celebration' || hidden) return;
              const roll = Math.random();
              if (roll < 0.1) {
                launchRocket(
                  rand(width * 0.38, width * 0.62),
                  rand(height * 0.36, height * 0.64),
                  'violetHalo',
                  rand(0.68, 0.84),
                  { burstOptions: { countScale: 0.68, soft: true, strobeCopies: 1 } }
                );
                return;
              }
              if (roll < 0.28) {
                const isLeft = Math.random() < 0.5;
                launchRocket(
                  isLeft ? rand(width * 0.08, width * 0.26) : rand(width * 0.74, width * 0.92),
                  rand(height * 0.66, height * 0.86),
                  Math.random() < 0.5 ? 'crimsonMine' : 'fanBouquet',
                  rand(0.88, 1.12)
                );
                return;
              }
              const isLeft = roll < 0.64;
              const { x, y } = pickWingTarget(isLeft ? 'left' : 'right');
              const leftTypes = ['magentaRibbon', 'magentaRibbon', 'violetHalo', 'chrysanthemumShift'];
              const rightTypes = ['coralRibbon', 'coralRibbon', 'goldBrocade', 'crimsonMine', 'fanBouquet'];
              const list = isLeft ? leftTypes : rightTypes;
              launchRocket(x, y, list[randInt(0, list.length - 1)], rand(0.88, 1.25));
            },
            i * (isMobilePerf ? rand(180, 290) : rand(160, 320))
          );
        }
      }
      schedule(
        modeTimers,
        spawnCelebrationWave,
        reducedMotion ? rand(1700, 2500) : isMobilePerf ? rand(1050, 1450) : rand(750, 1180)
      );
    }

    function startCelebration(fromFinale = false) {
      const startDelay = fromFinale
        ? (isMobilePerf ? 1500 : 1350)
        : (isMobilePerf ? 380 : 220);
      schedule(
        modeTimers,
        () => {
          if (modeRef.current !== 'celebration' || hidden) return;
          const opening = [
            { delay: 0, x: isPortrait ? width * 0.26 : width * 0.22, y: height * (isPortrait ? 0.3 : 0.34), type: 'magentaRibbon', intensity: 1.25 },
            { delay: 160, x: isPortrait ? width * 0.74 : width * 0.78, y: height * (isPortrait ? 0.3 : 0.34), type: 'coralRibbon', intensity: 1.25 },
            { delay: 440, x: isPortrait ? width * 0.22 : width * 0.14, y: height * (isPortrait ? 0.66 : 0.7), type: 'fanBouquet', intensity: 1.12 },
            { delay: 620, x: isPortrait ? width * 0.78 : width * 0.86, y: height * (isPortrait ? 0.66 : 0.7), type: 'fanBouquet', intensity: 1.12 },
            { delay: 940, x: width * (isPortrait ? 0.3 : 0.26), y: height * (isPortrait ? 0.22 : 0.24), type: 'chrysanthemumShift', intensity: 1.3 },
            { delay: 1280, x: width * (isPortrait ? 0.7 : 0.74), y: height * (isPortrait ? 0.24 : 0.26), type: 'goldBrocade', intensity: 1.34 },
            { delay: 1640, x: width * (isPortrait ? 0.26 : 0.19), y: height * 0.44, type: 'crimsonMine', intensity: 1.06 },
            { delay: 1780, x: width * (isPortrait ? 0.74 : 0.81), y: height * 0.44, type: 'crimsonMine', intensity: 1.06 },
          ];
          const items = reducedMotion ? opening.slice(0, 4) : opening;
          for (const b of items) {
            if (b.delay === 0) {
              spawnBurst(b.x, b.y, b.type, b.intensity, isMobilePerf ? { countScale: 0.86 } : undefined);
            } else {
              schedule(
                modeTimers,
                () => {
                  if (modeRef.current !== 'celebration' || hidden) return;
                  spawnBurst(b.x, b.y, b.type, b.intensity, isMobilePerf ? { countScale: 0.86 } : undefined);
                },
                b.delay
              );
            }
          }
          spawnConfettiCannons(isMobilePerf ? 36 : 75);
          schedule(modeTimers, spawnCelebrationWave, reducedMotion ? 1900 : 2100);
        },
        startDelay
      );
    }

    function applyMode(nextMode) {
      const prevMode = modeRef.current;
      modeRef.current = nextMode;
      clearTimerSet(modeTimers);
      if (nextMode === 'ambient') {
        clearTimerSet(fxTimers);
        while (particles.length > 0) particlePool.push(particles.pop());
        rockets.length = 0;
        strobes.length = 0;
        smokes.length = 0;
        flashes.length = 0;
        fuseSparks.length = 0;
        confetti.length = 0;
      } else if (nextMode === 'fuse' || nextMode === 'fuse-critical') {
        confetti.length = 0;
      } else if (nextMode === 'finale') {
        fuseSparks.length = 0;
        spawnFinaleBarrage();
      } else if (nextMode === 'celebration') {
        if (prevMode === 'fuse' || prevMode === 'fuse-critical') {
          fuseSparks.length = 0;
        }
        startCelebration(prevMode === 'finale');
      }
    }

    function triggerSalvo() {
      const sequence = [
        { type: 'magentaRibbon', side: 'left', yMin: 0.22, yMax: 0.44 },
        { type: 'coralRibbon', side: 'right', yMin: 0.22, yMax: 0.44 },
        { type: 'chrysanthemumShift', side: 'left', yMin: 0.18, yMax: 0.38 },
        { type: 'goldBrocade', side: 'right', yMin: 0.18, yMax: 0.38 },
        { type: 'crimsonMine', side: 'left', yMin: 0.34, yMax: 0.56 },
        { type: 'violetHalo', side: 'right', yMin: 0.26, yMax: 0.48 },
        { type: 'fanBouquet', side: 'left', yMin: 0.58, yMax: 0.72 },
        { type: 'fanBouquet', side: 'right', yMin: 0.58, yMax: 0.72 },
      ];
      sequence.forEach((shot, i) => {
        schedule(
          fxTimers,
          () => {
            if (hidden) return;
            const x = shot.side === 'left'
              ? (isPortrait ? rand(width * 0.2, width * 0.38) : rand(width * 0.12, width * 0.34))
              : (isPortrait ? rand(width * 0.62, width * 0.8) : rand(width * 0.66, width * 0.88));
            const y = rand(height * shot.yMin, height * shot.yMax);
            spawnBurst(x, y, shot.type, isMobilePerf ? rand(1.12, 1.38) : rand(1.2, 1.48), isMobilePerf ? { countScale: 0.86 } : undefined);
          },
          i * (isMobilePerf ? 200 : 130)
        );
      });
      spawnConfettiCannons(isMobilePerf ? 34 : 68);
    }

    applyModeRef.current = applyMode;
    triggerSalvoRef.current = triggerSalvo;

    function handlePointerDown(e) {
      if (modeRef.current !== 'celebration') return;
      if (!(e.target instanceof Element)) return;
      if (e.target.closest(INTERACTIVE_SELECTOR)) return;
      const pool = ['magentaRibbon', 'coralRibbon', 'chrysanthemumShift', 'goldBrocade', 'crimsonMine'];
      spawnBurst(e.clientX, e.clientY, pool[randInt(0, pool.length - 1)], rand(0.95, 1.18));
      spawnConfettiBurst(e.clientX, e.clientY, isMobilePerf ? 12 : 20, { minSpeed: 60, maxSpeed: 220 });
    }

    function handleVisibility() {
      hidden = document.hidden;
      if (!hidden) lastTime = performance.now();
    }

    function handleMotionChange(e) {
      reducedMotion = e.matches;
    }

    function update(dt) {
      if (hidden) return;

      for (let i = rockets.length - 1; i >= 0; i--) {
        const r = rockets[i];
        r.age += dt;
        const t = clamp(r.age / r.duration, 0, 1);
        const inv = 1 - t;
        const eased = 1 - inv * inv * inv;
        const prevX = r.x;
        const prevY = r.y;
        r.x = r.startX + (r.targetX - r.startX) * eased + Math.sin(t * Math.PI) * r.curve;
        r.y = r.startY + (r.targetY - r.startY) * eased;
        r.trail.push({ x: prevX, y: prevY });
        if (r.trail.length > r.maxTrail) r.trail.shift();
        if (t >= 1) {
          if (r.hero) {
            spawnGrandFinaleBurst(r.targetX, r.targetY);
            onHeroBurstRef.current?.();
          } else {
            spawnBurst(r.targetX, r.targetY, r.type, r.intensity, r.burstOptions);
          }
          const last = rockets.pop();
          if (i < rockets.length) rockets[i] = last;
        }
      }

      const dt60 = dt * 60;
      // Precompute per-frame drag multipliers
      const dragStrobe = Math.pow(0.94, dt60);
      const dragConfetti = Math.pow(0.978, dt60);
      const dragFuse = Math.pow(0.96, dt60);
      // Precompute common particle drag values
      const d0958 = Math.pow(0.958, dt60);
      const d0962 = Math.pow(0.962, dt60);
      const d0963 = Math.pow(0.963, dt60);
      const d0966 = Math.pow(0.966, dt60);
      const d0967 = Math.pow(0.967, dt60);
      const d0968 = Math.pow(0.968, dt60);

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.age += dt;
        let drag;
        switch (p.drag) {
          case 0.958: drag = d0958; break;
          case 0.962: drag = d0962; break;
          case 0.963: drag = d0963; break;
          case 0.966: drag = d0966; break;
          case 0.967: drag = d0967; break;
          case 0.968: drag = d0968; break;
          default: drag = Math.pow(p.drag, dt60);
        }
        p.vx *= drag;
        p.vy = p.vy * drag + p.gravity * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        pushRingPoint(p, p.x, p.y);

        if (p.shiftAt && !p.shifted && p.age >= p.shiftAt && p.strobeColors) {
          p.shifted = true;
          const sc = p.strobeColors[randInt(0, p.strobeColors.length - 1)];
          const copies = p.strobeCopies != null ? (reducedMotion ? 1 : p.strobeCopies) : (reducedMotion ? 1 : 2);
          const spread = p.strobeSpread || { vx: 48, vyMin: -42, vyMax: 32 };
          const lifeRange = p.strobeLife || [1.6, 2.8];
          const sizeRange = p.strobeSize || [13, 21];
          for (let k = 0; k < copies; k++) {
            pushStrobe(
              p.x, p.y,
              p.vx * 0.28 + rand(-spread.vx, spread.vx) * burstScale,
              p.vy * 0.28 + rand(spread.vyMin, spread.vyMax) * burstScale,
              34 * burstScale, 0.94, rand(lifeRange[0], lifeRange[1]),
              rand(9, 18), rand(0, Math.PI * 2),
              rand(sizeRange[0], sizeRange[1]) * burstScale, sc.glowKey
            );
          }
        }

        if (p.age >= p.life) {
          const last = particles.pop();
          if (i < particles.length) particles[i] = last;
          particlePool.push(p);
        }
      }

      for (let i = strobes.length - 1; i >= 0; i--) {
        const s = strobes[i];
        s.age += dt;
        s.vx *= dragStrobe;
        s.vy = s.vy * dragStrobe + s.gravity * dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        if (s.age >= s.life) {
          const last = strobes.pop();
          if (i < strobes.length) strobes[i] = last;
        }
      }

      for (let i = smokes.length - 1; i >= 0; i--) {
        const sm = smokes[i];
        sm.age += dt;
        sm.x += sm.vx * dt;
        sm.y += sm.vy * dt;
        sm.size += sm.grow * dt;
        if (sm.age >= sm.life) {
          const last = smokes.pop();
          if (i < smokes.length) smokes[i] = last;
        }
      }

      for (let i = flashes.length - 1; i >= 0; i--) {
        const f = flashes[i];
        f.age += dt;
        f.radius += (f.maxRadius - f.radius) * Math.min(1, dt * 3.5);
        if (f.age >= f.life) {
          const last = flashes.pop();
          if (i < flashes.length) flashes[i] = last;
        }
      }

      for (let i = confetti.length - 1; i >= 0; i--) {
        const c = confetti[i];
        c.age += dt;
        c.vx *= dragConfetti;
        c.vy = c.vy * dragConfetti + c.gravity * dt;
        c.x += (c.vx + Math.sin(c.age * c.swayFreq + c.phase) * c.swayAmp) * dt;
        c.y += c.vy * dt;
        c.angle += c.spin * dt;
        if (c.age >= c.life || c.y > height + 30) {
          const last = confetti.pop();
          if (i < confetti.length) confetti[i] = last;
        }
      }

      if (modeRef.current === 'fuse' || modeRef.current === 'fuse-critical') {
        const isCritical = modeRef.current === 'fuse-critical';
        const nowMs = Date.now();
        updateCornerPoses(getFuseBurn(isCritical));

        const spawnRate = isCritical ? (reducedMotion ? 10 : 28) : (reducedMotion ? 6 : 14);
        const maxSparksPerCorner = Math.floor(maxFuseSparks / 4);
        sparkCounts[0] = 0; sparkCounts[1] = 0; sparkCounts[2] = 0; sparkCounts[3] = 0;
        for (let i = 0; i < fuseSparks.length; i++) {
          sparkCounts[fuseSparks[i].cornerIdx]++;
        }

        for (let ci = 0; ci < 4; ci++) {
          const c = cornerConfigs[ci];
          const pose = cornerPoses[ci];
          const rate = spawnRate * dt;
          const count = Math.floor(rate) + (Math.random() < rate % 1 ? 1 : 0);
          for (let s = 0; s < count && sparkCounts[ci] < maxSparksPerCorner; s++) {
            const sparkAngle = pose.angle + Math.PI + rand(-1.15, 1.15);
            const speed = rand(isCritical ? 65 : 45, isCritical ? 185 : 130) * rocketScale;
            const life = rand(isCritical ? 0.12 : 0.16, isCritical ? 0.28 : 0.36);
            const colorCss = Math.random() < 0.6 ? cornerGlowCss[c.glowKey] : cornerMixCss[c.glowKey];
            const vx = Math.cos(sparkAngle) * speed;
            const vy = Math.sin(sparkAngle) * speed - 10 * rocketScale;
            const grav = (isCritical ? 150 : 120) * rocketScale;
            const sz = rand(1.5, 3) * rocketScale;

            if (fuseSparks.length < maxFuseSparks) {
              fuseSparks.push({
                cornerIdx: ci, x: pose.tipX, y: pose.tipY, prevX: pose.tipX, prevY: pose.tipY,
                vx, vy, gravity: grav, drag: 0.96, age: 0, life, glowKey: c.glowKey, size: sz, colorCss,
              });
            } else {
              const sp = fuseSparks[fsOverwrite % maxFuseSparks];
              fsOverwrite++;
              sp.cornerIdx = ci; sp.x = pose.tipX; sp.y = pose.tipY; sp.prevX = pose.tipX; sp.prevY = pose.tipY;
              sp.vx = vx; sp.vy = vy; sp.gravity = grav; sp.drag = 0.96; sp.age = 0; sp.life = life;
              sp.glowKey = c.glowKey; sp.size = sz; sp.colorCss = colorCss;
            }
            sparkCounts[ci]++;
          }

          const smokeInterval = isCritical ? 750 : 1250;
          if (nowMs - lastSmokeByCorner[ci] > smokeInterval && smokes.length < maxSmokes) {
            lastSmokeByCorner[ci] = nowMs;
            smokes.push({
              x: pose.tipX, y: pose.tipY,
              vx: rand(-8, 8) * rocketScale, vy: rand(-18, -8) * rocketScale,
              size: rand(65, 110) * rocketScale, grow: rand(20, 35) * rocketScale,
              maxAlpha: rand(0.18, 0.28), life: rand(1.6, 2.4), age: 0, smokeKey: c.smokeKey,
            });
          }
        }

        for (let i = fuseSparks.length - 1; i >= 0; i--) {
          const sp = fuseSparks[i];
          sp.age += dt;
          sp.vx *= dragFuse;
          sp.vy = sp.vy * dragFuse + sp.gravity * dt;
          sp.prevX = sp.x;
          sp.prevY = sp.y;
          sp.x += sp.vx * dt;
          sp.y += sp.vy * dt;
          if (sp.age >= sp.life) {
            const last = fuseSparks.pop();
            if (i < fuseSparks.length) fuseSparks[i] = last;
          }
        }
      }
    }

    function draw(now) {
      const elapsed = now - lastTime;
      if (framePacingMs > 0 && elapsed < framePacingMs) {
        rafId = requestAnimationFrame(draw);
        return;
      }

      const idleAmbient =
        modeRef.current === 'ambient' &&
        rockets.length === 0 &&
        particles.length === 0 &&
        strobes.length === 0 &&
        smokes.length === 0 &&
        flashes.length === 0 &&
        fuseSparks.length === 0 &&
        confetti.length === 0;

      if (!hidden && !idleAmbient && elapsed > 0 && elapsed < 120) {
        emaFrameMs = emaFrameMs * 0.9 + elapsed * 0.1;
        if (currentTier !== 'potato' && emaFrameMs > 28) {
          slowFrames++;
          if (slowFrames >= 55) {
            applyTier(currentTier === 'high' ? 'balanced' : 'potato', true);
            emaFrameMs = 16.67;
            slowFrames = 0;
          }
        } else {
          slowFrames = 0;
        }
      }

      const dt = Math.min(elapsed / 1000, DT_CLAMP);
      lastTime = now;

      cornerPosesValid = false;
      update(dt);

      if (!idleAmbient || needsClear) {
        ctx.clearRect(0, 0, width, height);
        needsClear = !idleAmbient;
      } else {
        rafId = requestAnimationFrame(draw);
        return;
      }

      const lowTier = isMobilePerf || currentTier === 'potato';

      // Layer A: Asap atmosferik
      ctx.globalCompositeOperation = 'source-over';
      for (let i = 0; i < smokes.length; i++) {
        const sm = smokes[i];
        const uv = smokeUVs[sm.smokeKey];
        if (!uv) continue;
        const t = sm.age / sm.life;
        const idx = clamp(Math.round(t * 255), 0, 255);
        const fade = t < 0.16 ? t / 0.16 : FADE_POW_140[idx];
        ctx.globalAlpha = fade * sm.maxAlpha;
        ctx.drawImage(spriteAtlas, uv.x, uv.y, uv.w, uv.h, sm.x - sm.size / 2, sm.y - sm.size / 2, sm.size, sm.size);
      }

      // Layer B: Kilatan langit
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < flashes.length; i++) {
        const f = flashes[i];
        const t = clamp(f.age / f.life, 0, 1);
        const inv = 1 - t;
        const alpha = f.opacity * inv * inv;
        if (alpha <= 0.005) continue;
        const uv = flashUVs[f.flashKey] || flashUVs.gold;
        ctx.globalAlpha = alpha;
        ctx.drawImage(spriteAtlas, uv.x, uv.y, uv.w, uv.h, f.x - f.radius, f.y - f.radius, f.radius * 2, f.radius * 2);
      }

      // Layer C: Roket meluncur
      ctx.lineCap = 'round';
      const goldUV = glowUVs.gold;
      for (let i = 0; i < rockets.length; i++) {
        const r = rockets[i];
        if (r.trail.length >= 2) {
          ctx.globalAlpha = r.hero ? 0.9 : 0.72;
          ctx.lineWidth = (r.hero ? 4.0 : 2.2) * Math.max(burstScale, 0.48);
          ctx.strokeStyle = 'rgba(255, 214, 138, 0.85)';
          strokePolyline(ctx, r.trail, 0);
        }
        const sw = (r.hero ? 36 : 24) * Math.max(burstScale, 0.48);
        ctx.globalAlpha = r.hero ? 0.98 : 0.9;
        ctx.drawImage(spriteAtlas, goldUV.x, goldUV.y, goldUV.w, goldUV.h, r.x - sw / 2, r.y - sw / 2, sw, sw);
      }

      // Layer C1: 4 roket sudut saat mode fuse / fuse-critical
      if (modeRef.current === 'fuse' || modeRef.current === 'fuse-critical') {
        const isCritical = modeRef.current === 'fuse-critical';
        if (!cornerPosesValid) updateCornerPoses(getFuseBurn(isCritical));

        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = 1;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        for (let ci = 0; ci < 4; ci++) {
          const c = cornerConfigs[ci];
          const pose = cornerPoses[ci];
          const colors = cornerColors[c.glowKey] || cornerColors.gold;
          const hw = 5.5 * rocketScale;
          const bodyLen = pose.noseBaseLocalX - pose.tailLocalX;

          ctx.save();
          ctx.translate(c.x, c.y);
          ctx.rotate(pose.angle);

          ctx.beginPath();
          ctx.moveTo(pose.tailLocalX, 0);
          ctx.quadraticCurveTo(pose.cpLX, pose.cpLY, pose.endLX, pose.endLY);
          ctx.strokeStyle = 'rgba(28, 18, 38, 0.85)';
          ctx.lineWidth = 2.6 * rocketScale;
          ctx.stroke();

          ctx.beginPath();
          ctx.moveTo(pose.tailLocalX, 0);
          ctx.quadraticCurveTo(pose.cpLX, pose.cpLY, pose.endLX, pose.endLY);
          ctx.strokeStyle = 'rgba(255, 240, 190, 0.9)';
          ctx.lineWidth = 1.5 * rocketScale;
          ctx.stroke();

          ctx.fillStyle = colors.fin;
          ctx.beginPath();
          ctx.moveTo(pose.tailLocalX + 1.5 * rocketScale, -hw);
          ctx.lineTo(pose.tailLocalX - 6 * rocketScale, -(hw + 5.2 * rocketScale));
          ctx.lineTo(pose.tailLocalX + 8.5 * rocketScale, -hw);
          ctx.closePath();
          ctx.fill();

          ctx.beginPath();
          ctx.moveTo(pose.tailLocalX + 1.5 * rocketScale, hw);
          ctx.lineTo(pose.tailLocalX - 6 * rocketScale, hw + 5.2 * rocketScale);
          ctx.lineTo(pose.tailLocalX + 8.5 * rocketScale, hw);
          ctx.closePath();
          ctx.fill();

          ctx.fillStyle = cornerBodyGrad;
          ctx.fillRect(pose.tailLocalX, -hw, bodyLen, hw * 2);

          ctx.fillStyle = colors.band;
          ctx.fillRect(pose.tailLocalX + 7.5 * rocketScale, -hw, 4 * rocketScale, hw * 2);
          ctx.fillStyle = 'rgba(255, 232, 178, 0.85)';
          ctx.fillRect(pose.tailLocalX + 18.5 * rocketScale, -hw, 3.2 * rocketScale, hw * 2);

          ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
          ctx.lineWidth = 0.8 * rocketScale;
          ctx.strokeRect(pose.tailLocalX, -hw, bodyLen, hw * 2);

          ctx.beginPath();
          ctx.moveTo(pose.noseBaseLocalX, -(hw + 1.8 * rocketScale));
          ctx.lineTo(pose.noseTipLocalX, 0);
          ctx.lineTo(pose.noseBaseLocalX, hw + 1.8 * rocketScale);
          ctx.closePath();
          ctx.fillStyle = colors.nose;
          ctx.fill();

          ctx.beginPath();
          ctx.moveTo(pose.noseBaseLocalX, -(hw + 1.8 * rocketScale));
          ctx.lineTo(pose.noseTipLocalX, 0);
          ctx.lineTo(pose.noseBaseLocalX, 0);
          ctx.closePath();
          ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
          ctx.fill();

          ctx.restore();
        }

        ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < fuseSparks.length; i++) {
          const sp = fuseSparks[i];
          const t = clamp(sp.age / sp.life, 0, 1);
          const alpha = (1 - t) * 0.8;
          if (alpha <= 0.01) continue;
          ctx.globalAlpha = alpha;
          ctx.lineWidth = sp.size;
          ctx.strokeStyle = sp.colorCss;
          ctx.beginPath();
          ctx.moveTo(sp.prevX, sp.prevY);
          ctx.lineTo(sp.x, sp.y);
          ctx.stroke();
          const uv = glowUVs[sp.glowKey] || glowUVs.white;
          const sw2 = sp.size * 4;
          ctx.globalAlpha = alpha * 0.6;
          ctx.drawImage(spriteAtlas, uv.x, uv.y, uv.w, uv.h, sp.x - sw2 / 2, sp.y - sw2 / 2, sw2, sw2);
        }

        for (let ci = 0; ci < 4; ci++) {
          const c = cornerConfigs[ci];
          const pose = cornerPoses[ci];
          const uv = glowUVs[c.glowKey] || glowUVs.white;
          const haloSize = ((isNarrow ? 30 : 40) + (isCritical ? (isNarrow ? 14 : 20) : 0)) * rocketScale;
          const pulse = 0.7 + 0.3 * Math.sin(now * 0.01 + ci);
          ctx.globalAlpha = 0.5 * pulse;
          ctx.drawImage(spriteAtlas, uv.x, uv.y, uv.w, uv.h, pose.tipX - haloSize / 2, pose.tipY - haloSize / 2, haloSize, haloSize);
          ctx.globalAlpha = 0.35 * pulse;
          ctx.drawImage(spriteAtlas, goldUV.x, goldUV.y, goldUV.w, goldUV.h, pose.tipX - haloSize * 0.6, pose.tipY - haloSize * 0.6, haloSize * 1.2, haloSize * 1.2);
          if (isCritical) {
            const glintPulse = 0.5 + 0.5 * Math.sin(now * 0.02);
            const gsSize = (12 + 6 * glintPulse) * rocketScale;
            ctx.globalAlpha = 0.9 * glintPulse;
            ctx.drawImage(spriteAtlas, glintUV.x, glintUV.y, glintUV.w, glintUV.h, pose.tipX - gsSize / 2, pose.tipY - gsSize / 2, gsSize, gsSize);
          }
        }
        ctx.globalAlpha = 1;
      }

      // Layer D: Ekor partikel (true batching, satu beginPath/stroke per bucket)
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'butt';
      ctx.lineJoin = 'bevel';

      for (let b = 0; b < STROKE_BUCKET_COUNT; b++) {
        strokeBucketItems[b].length = 0;
        strokeBucketOffs[b].length = 0;
      }

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        const t = clamp(p.age / p.life, 0, 1);
        const idx = clamp(Math.round(t * 255), 0, 255);
        const alpha = FADE_POW_135[idx] * p.alphaScale;
        p._alpha = alpha <= 0.02 ? 0 : alpha;
        p._t = t;
        if (p._alpha === 0 || p.hCount < 2) continue;

        const baseSlot = p.archIdx * 3;
        if (!lowTier) {
          const tailA = p._alpha * 0.48;
          if (tailA >= 0.08) {
            const b = (baseSlot + 0) * ALPHA_BUCKET_COUNT + toAlphaBucket(tailA);
            strokeBucketItems[b].push(p);
            strokeBucketOffs[b].push(0);
          }
          const midOff = Math.floor((p.hCount - 1) * 0.42);
          if (p.hCount - midOff >= 2) {
            const midA = p._alpha * 0.78;
            if (midA >= 0.08) {
              const b = (baseSlot + 1) * ALPHA_BUCKET_COUNT + toAlphaBucket(midA);
              strokeBucketItems[b].push(p);
              strokeBucketOffs[b].push(midOff);
            }
          }
        } else {
          const midA = p._alpha * 0.65;
          if (midA >= 0.08) {
            const b = (baseSlot + 1) * ALPHA_BUCKET_COUNT + toAlphaBucket(midA);
            strokeBucketItems[b].push(p);
            strokeBucketOffs[b].push(0);
          }
        }

        const tipOff = Math.max(0, p.hCount - 3);
        if (p.hCount - tipOff >= 2) {
          const tipA = p._alpha * 0.96;
          if (tipA >= 0.08) {
            const b = (baseSlot + 2) * ALPHA_BUCKET_COUNT + toAlphaBucket(tipA);
            strokeBucketItems[b].push(p);
            strokeBucketOffs[b].push(tipOff);
          }
        }
      }

      const roleWidths = lowTier
        ? [1.3 * burstScale, 2.25 * burstScale, 3.2 * burstScale]
        : [1.15 * burstScale, 2.15 * burstScale, 3.15 * burstScale];

      for (let slot = 0; slot < STROKE_SLOT_COUNT; slot++) {
        ctx.strokeStyle = STROKE_COLORS[slot];
        ctx.lineWidth = roleWidths[slot % 3];
        for (let a = 0; a < ALPHA_BUCKET_COUNT; a++) {
          const b = slot * ALPHA_BUCKET_COUNT + a;
          const list = strokeBucketItems[b];
          const count = list.length;
          if (count === 0) continue;
          const offs = strokeBucketOffs[b];
          ctx.globalAlpha = ALPHA_LEVELS[a];
          ctx.beginPath();
          for (let j = 0; j < count; j++) {
            const p = list[j];
            const startOffset = offs[j];
            const len = p.historyLen;
            const base = p.hHead - p.hCount + len;
            let idx = (base + startOffset) % len;
            ctx.moveTo(p.hx[idx], p.hy[idx]);
            for (let k = startOffset + 1; k < p.hCount; k++) {
              idx = (base + k) % len;
              ctx.lineTo(p.hx[idx], p.hy[idx]);
            }
          }
          ctx.stroke();
        }
      }

      // Pass D2: Glow sprites
      let lastAlpha = -1;
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        const a = p._alpha * 0.86;
        if (a > 0.1) {
          const q = Math.round(a * 10) * 0.1;
          if (q !== lastAlpha) { ctx.globalAlpha = q; lastAlpha = q; }
          const uv = glowUVs[p.glowKey] || glowUVs.white;
          const sw = p.headWidth * (lowTier ? 5.2 : 6.0);
          ctx.drawImage(spriteAtlas, uv.x, uv.y, uv.w, uv.h, p.x - sw / 2, p.y - sw / 2, sw, sw);
        }
      }

      // Pass D3: Glint sprites
      let glintCount = 0;
      const glintLimit = lowTier ? MAX_MOBILE_GLINTS : MAX_DESKTOP_GLINTS;
      lastAlpha = -1;
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        if (p._alpha > 0 && p.hasGlint && p._t > 0.06 && p._t < 0.78) {
          if (glintCount >= glintLimit) break;
          glintCount++;
          const pulse = 0.6 + 0.4 * Math.sin(p.age * 11 + p.glintSize);
          const gs = p.glintSize * p._alpha * pulse;
          const a = p._alpha * 0.95;
          const q = Math.round(a * 10) * 0.1;
          if (q !== lastAlpha) { ctx.globalAlpha = q; lastAlpha = q; }
          ctx.drawImage(spriteAtlas, glintUV.x, glintUV.y, glintUV.w, glintUV.h, p.x - gs / 2, p.y - gs / 2, gs, gs);
        }
      }

      // Layer E: Strobes
      const strobeCutoff = lowTier ? 0.12 : 0.08;
      lastAlpha = -1;
      for (let i = 0; i < strobes.length; i++) {
        const s = strobes[i];
        const t = clamp(s.age / s.life, 0, 1);
        const idx = clamp(Math.round(t * 255), 0, 255);
        const fade = FADE_POW_125[idx];
        const sn = Math.sin(s.age * s.freq + s.phase);
        const twinkle = sn > 0 ? 0.2 + 0.8 * sn * sn : 0.2;
        const a = fade * twinkle;
        if (a <= strobeCutoff) continue;
        const q = Math.round(a * 10) * 0.1;
        if (q !== lastAlpha) { ctx.globalAlpha = q; lastAlpha = q; }
        const uv = glowUVs[s.glowKey] || glowUVs.white;
        const sw = s.size * (0.75 + 0.35 * twinkle);
        ctx.drawImage(spriteAtlas, uv.x, uv.y, uv.w, uv.h, s.x - sw / 2, s.y - sw / 2, sw, sw);
      }

      // Layer F: Confetti (tanpa double-sway, transformScale konsisten)
      ctx.globalCompositeOperation = 'source-over';
      if (lowTier) {
        for (let ci = 0; ci < CONFETTI_COLORS.length; ci++) confettiSolidBuckets[ci].length = 0;
        confettiFadeList.length = 0;

        for (let i = 0; i < confetti.length; i++) {
          const c = confetti[i];
          const t = c.age / c.life;
          if (t < 0.75 && c.kind !== 'glitter') {
            confettiSolidBuckets[c.colorIdx].push(c);
          } else {
            confettiFadeList.push(c);
          }
        }

        ctx.globalAlpha = 0.92;
        for (let ci = 0; ci < CONFETTI_COLORS.length; ci++) {
          const list = confettiSolidBuckets[ci];
          if (list.length === 0) continue;
          ctx.fillStyle = CONFETTI_COLORS[ci];
          for (let j = 0; j < list.length; j++) {
            const c = list[j];
            const fw = Math.max(1.2, c.w * Math.abs(Math.cos(c.age * c.flipFreq + c.phase)));
            ctx.fillRect(c.x - fw / 2, c.y - c.h / 2, fw, c.h);
          }
        }

        for (let j = 0; j < confettiFadeList.length; j++) {
          const c = confettiFadeList[j];
          const t = c.age / c.life;
          const fade = t < 0.75 ? 1 : Math.max(0, (1 - t) / 0.25);
          if (fade <= 0.02) continue;
          ctx.fillStyle = CONFETTI_COLORS[c.colorIdx];
          if (c.kind === 'glitter') {
            ctx.globalAlpha = fade * (0.35 + 0.65 * Math.abs(Math.sin(c.age * 11 + c.phase)));
            ctx.fillRect(c.x - c.w / 2, c.y - c.h / 2, c.w, c.h);
          } else {
            ctx.globalAlpha = fade * 0.92;
            const fw = Math.max(1.2, c.w * Math.abs(Math.cos(c.age * c.flipFreq + c.phase)));
            ctx.fillRect(c.x - fw / 2, c.y - c.h / 2, fw, c.h);
          }
        }
      } else {
        // Clear buckets
        for (let ci = 0; ci < CONFETTI_COLORS.length; ci++) confettiSolidBuckets[ci].length = 0;
        confettiFadeList.length = 0;

        // Partition
        for (let i = 0; i < confetti.length; i++) {
          const c = confetti[i];
          const t = c.age / c.life;
          if (t < 0.75 && c.kind !== 'glitter') {
            confettiSolidBuckets[c.colorIdx].push(c);
          } else {
            confettiFadeList.push(c);
          }
        }

        // Solid non-glitter: batched rotated quads per color
        ctx.globalAlpha = 0.92;
        for (let ci = 0; ci < CONFETTI_COLORS.length; ci++) {
          const list = confettiSolidBuckets[ci];
          if (list.length === 0) continue;
          ctx.fillStyle = CONFETTI_COLORS[ci];
          ctx.beginPath();
          for (let j = 0; j < list.length; j++) {
            const c = list[j];
            const fw = Math.max(1.2, c.w * Math.abs(Math.cos(c.age * c.flipFreq + c.phase)));
            const cos = Math.cos(c.angle);
            const sin = Math.sin(c.angle);
            const ux = (fw * 0.5) * cos;
            const uy = (fw * 0.5) * sin;
            const vx = -(c.h * 0.5) * sin;
            const vy = (c.h * 0.5) * cos;
            ctx.moveTo(c.x - ux - vx, c.y - uy - vy);
            ctx.lineTo(c.x + ux - vx, c.y + uy - vy);
            ctx.lineTo(c.x + ux + vx, c.y + uy + vy);
            ctx.lineTo(c.x - ux + vx, c.y - uy + vy);
            ctx.closePath();
          }
          ctx.fill();
        }

        // Fading & glitter: individual draws with alpha quantization
        let lastAlpha = -1;
        for (let j = 0; j < confettiFadeList.length; j++) {
          const c = confettiFadeList[j];
          const t = c.age / c.life;
          const fade = t < 0.75 ? 1 : Math.max(0, (1 - t) / 0.25);
          if (fade <= 0.02) continue;
          ctx.fillStyle = CONFETTI_COLORS[c.colorIdx];
          if (c.kind === 'glitter') {
            const a = fade * (0.35 + 0.65 * Math.abs(Math.sin(c.age * 11 + c.phase)));
            const q = Math.round(a * 10) * 0.1;
            if (q !== lastAlpha) { ctx.globalAlpha = q; lastAlpha = q; }
            ctx.fillRect(c.x - c.w / 2, c.y - c.h / 2, c.w, c.h);
          } else {
            const a = fade * 0.92;
            const q = Math.round(a * 10) * 0.1;
            if (q !== lastAlpha) { ctx.globalAlpha = q; lastAlpha = q; }
            const fw = Math.max(1.2, c.w * Math.abs(Math.cos(c.age * c.flipFreq + c.phase)));
            const cos = Math.cos(c.angle);
            const sin = Math.sin(c.angle);
            const ux = (fw * 0.5) * cos;
            const uy = (fw * 0.5) * sin;
            const vx = -(c.h * 0.5) * sin;
            const vy = (c.h * 0.5) * cos;
            ctx.beginPath();
            ctx.moveTo(c.x - ux - vx, c.y - uy - vy);
            ctx.lineTo(c.x + ux - vx, c.y + uy - vy);
            ctx.lineTo(c.x + ux + vx, c.y + uy + vy);
            ctx.lineTo(c.x - ux + vx, c.y - uy + vy);
            ctx.closePath();
            ctx.fill();
          }
        }
      }

      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;

      rafId = requestAnimationFrame(draw);
    }

    resize();
    applyMode(modeRef.current);
    rafId = requestAnimationFrame(draw);

    let fullscreenResizeTimer = null;
    const handleResize = () => resize(false);
    const handleFullscreenChange = () => {
      resize(true);
      if (fullscreenResizeTimer) clearTimeout(fullscreenResizeTimer);
      // Android Chrome dapat melaporkan tinggi pra-fullscreen pada tick sinkron fullscreenchange.
      fullscreenResizeTimer = setTimeout(() => {
        fullscreenResizeTimer = null;
        resize(true);
      }, 180);
    };

    window.addEventListener('resize', handleResize);
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    document.addEventListener('webkitfullscreenchange', handleFullscreenChange);
    window.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('visibilitychange', handleVisibility);
    mq.addEventListener('change', handleMotionChange);

    return () => {
      cancelAnimationFrame(rafId);
      clearTimerSet(modeTimers);
      clearTimerSet(fxTimers);
      if (fullscreenResizeTimer) clearTimeout(fullscreenResizeTimer);
      window.removeEventListener('resize', handleResize);
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      document.removeEventListener('webkitfullscreenchange', handleFullscreenChange);
      window.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('visibilitychange', handleVisibility);
      mq.removeEventListener('change', handleMotionChange);
      applyModeRef.current = null;
      triggerSalvoRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (mode !== modeRef.current) {
      applyModeRef.current?.(mode);
    }
  }, [mode]);

  useEffect(() => {
    if (salvoSignal === lastSalvoRef.current) return;
    lastSalvoRef.current = salvoSignal;
    if (salvoSignal > 0) {
      triggerSalvoRef.current?.();
    }
  }, [salvoSignal]);

  return (
    <canvas
      ref={canvasRef}
      style={{
        position: 'fixed',
        inset: 0,
        width: '100%',
        height: '100%',
        zIndex: 1,
        pointerEvents: 'none',
      }}
      aria-hidden="true"
    />
  );
}

export default FireworksCanvas;