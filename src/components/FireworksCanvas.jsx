import { useEffect, useRef } from 'react';

const DT_CLAMP = 0.05;
const DPR_MAX = 2;
const MAX_ROCKETS = 18;
const MAX_FLASHES = 24;
const FLASH_THROTTLE_MS = 350;
const INTERACTIVE_SELECTOR =
  'button, a, input, textarea, select, [role="dialog"], .info-modal-overlay, .navbar, .navbar-drawer, .navbar-drawer-panel';

const ARCHETYPES = {
  magentaRibbon: {
    tint: 'violet',
    head: [255, 224, 253],
    mid: [232, 62, 214],
    tail: [109, 40, 217],
    smoke: 'violet',
    glowKey: 'magenta',
  },
  coralRibbon: {
    tint: 'coral',
    head: [255, 240, 204],
    mid: [255, 148, 86],
    tail: [188, 52, 128],
    smoke: 'rose',
    glowKey: 'coral',
  },
  chrysanthemumShift: {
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
    tint: 'gold',
    head: [255, 249, 228],
    mid: [245, 180, 84],
    tail: [168, 88, 18],
    smoke: 'amber',
    glowKey: 'gold',
  },
  fanBouquet: {
    tint: 'gold',
    head: [255, 255, 245],
    mid: [255, 210, 125],
    tail: [217, 122, 34],
    smoke: 'amber',
    glowKey: 'gold',
  },
  crimsonMine: {
    tint: 'coral',
    head: [255, 228, 220],
    mid: [255, 92, 118],
    tail: [204, 48, 156],
    smoke: 'rose',
    glowKey: 'crimson',
  },
  violetHalo: {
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

function createGlowSprite(rgb) {
  const size = 64;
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

function createFlashSprite(rgb) {
  const size = 128;
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const c = size / 2;
  const ctx = off.getContext('2d');
  const grad = ctx.createRadialGradient(c, c, 0, c, c, c);
  grad.addColorStop(0, rgba(rgb, 1));
  grad.addColorStop(0.45, rgba(rgb, 0.35));
  grad.addColorStop(1, rgba(rgb, 0));
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return off;
}

function createGlintSprite() {
  const size = 64;
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const c = size / 2;
  const ctx = off.getContext('2d');

  const halo = ctx.createRadialGradient(c, c, 0, c, c, 15);
  halo.addColorStop(0, 'rgba(255,255,255,0.95)');
  halo.addColorStop(0.35, 'rgba(225,220,255,0.45)');
  halo.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, size, size);

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(c, 2);
  ctx.quadraticCurveTo(c + 2.2, c - 2.2, size - 2, c);
  ctx.quadraticCurveTo(c + 2.2, c + 2.2, c, size - 2);
  ctx.quadraticCurveTo(c - 2.2, c + 2.2, 2, c);
  ctx.quadraticCurveTo(c - 2.2, c - 2.2, c, 2);
  ctx.closePath();
  ctx.fill();

  return off;
}

function createSmokeSprite(rgb) {
  const size = 160;
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const c = size / 2;
  const ctx = off.getContext('2d');
  for (let i = 0; i < 4; i++) {
    const ox = (Math.random() - 0.5) * 34;
    const oy = (Math.random() - 0.5) * 30;
    const rad = rand(44, 66);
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

function strokeRing(ctx, p, startOffset) {
  if (p.hCount - startOffset < 2) return;
  const len = p.historyLen;
  const base = p.hHead - p.hCount + len;
  let idx = (base + startOffset) % len;
  ctx.beginPath();
  ctx.moveTo(p.hx[idx], p.hy[idx]);
  for (let i = startOffset + 1; i < p.hCount; i++) {
    idx = (base + i) % len;
    ctx.lineTo(p.hx[idx], p.hy[idx]);
  }
  ctx.stroke();
}

function FireworksCanvas({
  mode = 'ambient',
  salvoSignal = 0,
  targetMs = null,
  onExplosion,
  onFlashTint,
  onHeroBurst,
}) {
  const canvasRef = useRef(null);
  const modeRef = useRef(mode);
  const targetMsRef = useRef(targetMs);
  const onExplosionRef = useRef(onExplosion);
  const onFlashTintRef = useRef(onFlashTint);
  const onHeroBurstRef = useRef(onHeroBurst);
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
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = window.innerWidth || 1280;
    let height = window.innerHeight || 720;
    let scale = 1;
    let rafId = 0;
    let lastTime = performance.now();
    let hidden = document.hidden;
    let reducedMotion = false;
    let maxParticles = 1200;
    let maxStrobes = 900;
    let maxSmokes = 28;

    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    reducedMotion = mq.matches;

    const particles = [];
    const strobes = [];
    const smokes = [];
    const flashes = [];
    const rockets = [];
    const fuseSparks = [];
    const lastSmokeByCorner = {};
    const modeTimers = new Set();
    const fxTimers = new Set();

    let maxFuseSparks = 240;

    const glowSprites = {};
    for (const [key, rgb] of Object.entries(GLOW_PALETTE)) {
      glowSprites[key] = createGlowSprite(rgb);
    }
    const flashSprites = {};
    for (const key of FLASH_KEYS) {
      flashSprites[key] = createFlashSprite(GLOW_PALETTE[key]);
    }
    const glintSprite = createGlintSprite();
    const smokeSprites = {};
    for (const [key, rgb] of Object.entries(SMOKE_PALETTE)) {
      smokeSprites[key] = createSmokeSprite(rgb);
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

    function resize() {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, DPR_MAX);
      width = rect.width || window.innerWidth || 1280;
      height = rect.height || window.innerHeight || 720;
      scale = clamp(Math.min(width, height) / 860, 0.58, 1.32);
      const isCompact = width < 768;
      maxParticles = isCompact ? 800 : 1200;
      maxStrobes = isCompact ? 600 : 900;
      maxSmokes = isCompact ? 18 : 28;
      maxFuseSparks = isCompact ? 140 : 240;

      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function emitFlashTint(tint) {
      if (modeRef.current !== 'celebration' || !onFlashTintRef.current) return;
      const now = performance.now();
      if (now - lastTintAtRef.current < FLASH_THROTTLE_MS) return;
      lastTintAtRef.current = now;
      onFlashTintRef.current(tint);
    }

    function addSmoke(x, y, smokeKey, intensity, maxAlphaOverride) {
      if (smokes.length >= maxSmokes) smokes.shift();
      smokes.push({
        x,
        y,
        vx: rand(-10, 10) * scale,
        vy: rand(-22, -10) * scale,
        size: rand(170, 260) * scale * intensity,
        grow: rand(30, 52) * scale,
        maxAlpha:
          maxAlphaOverride != null
            ? reducedMotion
              ? maxAlphaOverride * 0.62
              : maxAlphaOverride
            : reducedMotion
              ? 0.36
              : 0.62,
        life: rand(2.6, 4.3),
        age: 0,
        smokeKey,
      });
    }

    function addFlash(x, y, flashKey, intensity, options = {}) {
      const baseOpacity = options.opacity != null ? options.opacity : 0.17 * intensity;
      if (flashes.length >= MAX_FLASHES) flashes.shift();
      flashes.push({
        x,
        y,
        flashKey,
        radius: rand(options.minRadius ?? 150, options.maxStartRadius ?? 260) * scale * intensity,
        maxRadius: rand(options.minEndRadius ?? 290, options.maxEndRadius ?? 440) * scale * intensity,
        opacity: clamp(baseOpacity, 0.06, 0.3),
        life: options.life ?? rand(0.42, 0.68),
        age: 0,
      });
    }

    function pushParticle(p) {
      if (particles.length >= maxParticles) particles.shift();
      p.hx = new Float32Array(p.historyLen);
      p.hy = new Float32Array(p.historyLen);
      p.hHead = 0;
      p.hCount = 0;
      pushRingPoint(p, p.x, p.y);
      particles.push(p);
    }

    function pushStrobe(s) {
      if (strobes.length >= maxStrobes) strobes.shift();
      strobes.push(s);
    }

    function spawnGrandFinaleBurst(x, y) {
      const rmFactor = reducedMotion ? 0.56 : 1;
      const outerSpec = ARCHETYPES.chrysanthemumShift;
      const magentaSpec = ARCHETYPES.magentaRibbon;
      const coralSpec = ARCHETYPES.coralRibbon;

      addFlash(x, y, 'gold', 1.45, {
        opacity: 0.28,
        minRadius: 210,
        maxStartRadius: 260,
        minEndRadius: 430,
        maxEndRadius: 520,
        life: 0.9,
      });
      addSmoke(x, y, 'amber', 1.45, 0.42);

      onExplosionRef.current?.({
        xRatio: clamp(x / Math.max(1, width), 0, 1),
        intensity: 1.35,
        type: 'chrysanthemumShift',
        palette: 'gold',
      });
      emitFlashTint('gold');

      const outerIntensity = 1.65;
      const outerCount = Math.max(46, Math.round(randInt(94, 114) * rmFactor));
      for (let i = 0; i < outerCount; i++) {
        const ring = i % 3 === 0 ? 0.72 : i % 3 === 1 ? 0.92 : 1.08;
        const angle = (i / outerCount) * Math.PI * 2 + rand(-0.05, 0.05);
        const speed = ring * rand(320, 440) * scale * outerIntensity;
        pushParticle({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          gravity: 112 * scale,
          drag: 0.962,
          life: rand(1.3, 1.75),
          age: 0,
          headWidth: rand(2.5, 3.8) * scale,
          historyLen: randInt(11, 15),
          head: outerSpec.head,
          mid: outerSpec.mid,
          tail: outerSpec.tail,
          glowKey: outerSpec.glowKey,
          hasGlint: Math.random() < 0.22,
          glintSize: rand(19, 30) * scale,
          shiftAt: rand(0.46, 0.72),
          shifted: false,
          strobeColors: outerSpec.strobeColors,
          strobeCopies: 3,
          strobeSpread: { vx: 78, vyMin: -66, vyMax: 46 },
          strobeLife: [2.2, 3.6],
          strobeSize: [15, 25],
        });
      }

      const ribbonCount = Math.max(10, Math.round(randInt(14, 18) * rmFactor));
      const baseAngle = rand(0, Math.PI * 2);
      const layers = [
        { spec: magentaSpec, offset: 0 },
        { spec: coralSpec, offset: Math.PI / ribbonCount },
      ];
      for (const layer of layers) {
        const layerIntensity = rand(1.15, 1.35);
        for (let i = 0; i < ribbonCount; i++) {
          const angle = baseAngle + layer.offset + (i / ribbonCount) * Math.PI * 2 + rand(-0.07, 0.07);
          const speed = rand(340, 520) * scale * layerIntensity;
          pushParticle({
            x,
            y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed - 30 * scale,
            gravity: 160 * scale,
            drag: 0.967,
            life: rand(1.55, 2.2),
            age: 0,
            headWidth: rand(2.6, 3.9) * scale,
            historyLen: randInt(10, 14),
            head: layer.spec.head,
            mid: layer.spec.mid,
            tail: layer.spec.tail,
            glowKey: layer.spec.glowKey,
            hasGlint: Math.random() < 0.28,
            glintSize: rand(20, 30) * scale,
            shiftAt: null,
          });
        }
      }
    }

    function spawnBurst(x, y, type = 'chrysanthemumShift', intensity = 1.0, options = {}) {
      const spec = ARCHETYPES[type] || ARCHETYPES.chrysanthemumShift;
      const countScale = options.countScale ?? 1;
      const soft = Boolean(options.soft);
      const rmFactor = (reducedMotion ? 0.55 : 1) * countScale;
      const widthScale = soft ? 0.76 : 1;
      const alphaScale = soft ? 0.76 : 1;
      const strobeCopies = options.strobeCopies;
      const strobeSize = soft ? [9, 14] : null;
      const strobeLife = soft ? [1.1, 1.9] : null;

      addFlash(x, y, spec.glowKey, intensity, soft ? { opacity: 0.1 * intensity } : undefined);
      addSmoke(x, y, spec.smoke, intensity, soft ? 0.34 : undefined);

      onExplosionRef.current?.({
        xRatio: clamp(x / Math.max(1, width), 0, 1),
        intensity,
        type,
        palette: spec.tint,
      });
      emitFlashTint(spec.tint);

      if (type === 'magentaRibbon' || type === 'coralRibbon') {
        const count = Math.max(soft ? 7 : 12, Math.round(randInt(24, 34) * rmFactor));
        const angleBase = rand(0, Math.PI * 2);
        for (let i = 0; i < count; i++) {
          const angle = angleBase + (i / count) * Math.PI * 2 + rand(-0.08, 0.08);
          const speed = rand(360, 560) * scale * intensity;
          pushParticle({
            x,
            y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed - 35 * scale,
            gravity: 165 * scale,
            drag: 0.968,
            life: rand(soft ? 1.35 : 1.65, soft ? 1.9 : 2.35),
            age: 0,
            headWidth: rand(3.1, 4.7) * scale * widthScale,
            alphaScale,
            historyLen: soft ? randInt(8, 11) : randInt(11, 16),
            head: spec.head,
            mid: spec.mid,
            tail: spec.tail,
            glowKey: spec.glowKey,
            hasGlint: Math.random() < (soft ? 0.16 : 0.34),
            glintSize: rand(22, 34) * scale * widthScale,
            shiftAt: null,
          });
        }
        return;
      }

      if (type === 'chrysanthemumShift') {
        const count = Math.max(soft ? 12 : 24, Math.round(randInt(58, 78) * rmFactor));
        for (let i = 0; i < count; i++) {
          const ring = i % 3 === 0 ? 0.68 : i % 3 === 1 ? 0.88 : 1.04;
          const angle = (i / count) * Math.PI * 2 + rand(-0.06, 0.06);
          const speed = ring * rand(320, 440) * scale * intensity;
          const shiftAt = rand(0.46, 0.66);
          pushParticle({
            x,
            y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            gravity: 118 * scale,
            drag: 0.963,
            life: rand(soft ? 0.95 : 1.15, soft ? 1.35 : 1.55),
            age: 0,
            headWidth: rand(2.2, 3.4) * scale * widthScale,
            alphaScale,
            historyLen: soft ? randInt(6, 9) : randInt(8, 12),
            head: spec.head,
            mid: spec.mid,
            tail: spec.tail,
            glowKey: spec.glowKey,
            hasGlint: Math.random() < (soft ? 0.08 : 0.16),
            glintSize: rand(16, 26) * scale * widthScale,
            shiftAt,
            shifted: false,
            strobeColors: spec.strobeColors,
            strobeCopies,
            strobeSize,
            strobeLife,
          });
        }
        return;
      }

      if (type === 'goldBrocade') {
        const count = Math.max(soft ? 10 : 24, Math.round(randInt(48, 68) * rmFactor));
        for (let i = 0; i < count; i++) {
          const angle = (i / count) * Math.PI * 2 + rand(-0.1, 0.1);
          const speed = rand(230, 470) * scale * intensity;
          pushParticle({
            x,
            y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed - 20 * scale,
            gravity: 185 * scale,
            drag: 0.966,
            life: rand(soft ? 1.45 : 1.9, soft ? 2.1 : 2.75),
            age: 0,
            headWidth: rand(2.4, 3.7) * scale * widthScale,
            alphaScale,
            historyLen: soft ? randInt(8, 11) : randInt(10, 15),
            head: spec.head,
            mid: spec.mid,
            tail: spec.tail,
            glowKey: spec.glowKey,
            hasGlint: Math.random() < (soft ? 0.1 : 0.22),
            glintSize: rand(18, 28) * scale * widthScale,
            shiftAt: null,
          });
        }
        return;
      }

      if (type === 'fanBouquet') {
        const fans = reducedMotion || soft ? 2 : randInt(2, 3);
        const perFan = Math.max(soft ? 6 : 10, Math.round(randInt(18, 24) * rmFactor));
        const lean = x < width * 0.5 ? 0.34 : -0.34;
        for (let f = 0; f < fans; f++) {
          const centerAngle = -Math.PI / 2 + lean + (f - (fans - 1) / 2) * 0.34;
          const halfSpread = rand(0.24, 0.34);
          for (let i = 0; i < perFan; i++) {
            const frac = perFan > 1 ? i / (perFan - 1) : 0.5;
            const angle = centerAngle - halfSpread + frac * halfSpread * 2 + rand(-0.04, 0.04);
            const speed = rand(430, 660) * scale * intensity;
            pushParticle({
              x,
              y,
              vx: Math.cos(angle) * speed,
              vy: Math.sin(angle) * speed,
              gravity: 215 * scale,
              drag: 0.967,
              life: rand(soft ? 1.05 : 1.3, soft ? 1.55 : 1.9),
              age: 0,
              headWidth: rand(2.2, 3.4) * scale * widthScale,
              alphaScale,
              historyLen: soft ? randInt(7, 10) : randInt(9, 13),
              head: spec.head,
              mid: spec.mid,
              tail: spec.tail,
              glowKey: spec.glowKey,
              hasGlint: Math.random() < (soft ? 0.1 : 0.2),
              glintSize: rand(16, 26) * scale * widthScale,
              shiftAt: null,
            });
          }
        }
        return;
      }

      if (type === 'crimsonMine') {
        const count = Math.max(soft ? 10 : 20, Math.round(randInt(42, 60) * rmFactor));
        for (let i = 0; i < count; i++) {
          const angle = rand(0, Math.PI * 2);
          const speed = rand(240, 470) * scale * intensity;
          pushParticle({
            x,
            y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            gravity: 145 * scale,
            drag: 0.958,
            life: rand(soft ? 0.9 : 1.05, soft ? 1.35 : 1.55),
            age: 0,
            headWidth: rand(2.5, 4.0) * scale * widthScale,
            alphaScale,
            historyLen: soft ? randInt(5, 8) : randInt(7, 11),
            head: spec.head,
            mid: spec.mid,
            tail: spec.tail,
            glowKey: spec.glowKey,
            hasGlint: Math.random() < (soft ? 0.1 : 0.2),
            glintSize: rand(18, 28) * scale * widthScale,
            shiftAt: null,
          });
        }
        const pops = reducedMotion || soft ? 2 : randInt(4, 6);
        const strobesPerPop = soft ? 3 : 6;
        for (let i = 0; i < pops; i++) {
          const ang = rand(0, Math.PI * 2);
          const dist = rand(55, 130) * scale * intensity;
          schedule(
            fxTimers,
            () => {
              if (hidden) return;
              const px = x + Math.cos(ang) * dist;
              const py = y + Math.sin(ang) * dist;
              for (let j = 0; j < strobesPerPop; j++) {
                const a2 = rand(0, Math.PI * 2);
                const sp = rand(60, 140) * scale;
                pushStrobe({
                  x: px,
                  y: py,
                  vx: Math.cos(a2) * sp,
                  vy: Math.sin(a2) * sp,
                  gravity: 55 * scale,
                  drag: 0.94,
                  life: rand(0.45, 0.85),
                  age: 0,
                  freq: rand(24, 38),
                  phase: rand(0, Math.PI * 2),
                  size: rand(soft ? 8 : 11, soft ? 13 : 18) * scale,
                  glowKey: j % 2 === 0 ? 'white' : 'coral',
                });
              }
            },
            rand(260, 560)
          );
        }
        return;
      }

      const count = Math.max(soft ? 9 : 18, Math.round(randInt(32, 46) * rmFactor));
      for (let i = 0; i < count; i++) {
        const angle = (i / count) * Math.PI * 2 + rand(-0.08, 0.08);
        const speed = rand(210, 340) * scale * intensity;
        pushParticle({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          gravity: 82 * scale,
          drag: 0.962,
          life: rand(soft ? 1.15 : 1.4, soft ? 1.7 : 2.1),
          age: 0,
          headWidth: rand(2.0, 3.0) * scale * widthScale,
          alphaScale,
          historyLen: soft ? randInt(5, 8) : randInt(7, 11),
          head: spec.head,
          mid: spec.mid,
          tail: spec.tail,
          glowKey: spec.glowKey,
          hasGlint: Math.random() < (soft ? 0.08 : 0.16),
          glintSize: rand(16, 24) * scale * widthScale,
          shiftAt: 0.55,
          shifted: false,
          strobeColors: spec.strobeColors,
          strobeCopies,
          strobeSize,
          strobeLife,
        });
      }
    }

    function launchRocket(targetX, targetY, type, intensity = 1.0, options = {}) {
      if (rockets.length >= MAX_ROCKETS && !options.hero) {
        spawnBurst(targetX, targetY, type, intensity, options.burstOptions);
        return;
      }
      const startX =
        options.startX != null
          ? options.startX
          : clamp(targetX + rand(-width * 0.08, width * 0.08), width * 0.05, width * 0.95);
      const startY = options.startY != null ? options.startY : height + 16;
      rockets.push({
        startX,
        startY,
        targetX,
        targetY,
        x: startX,
        y: startY,
        curve: options.curve != null ? options.curve : rand(-45, 45) * scale,
        duration: options.duration != null ? options.duration : rand(0.46, 0.72),
        age: 0,
        type,
        intensity,
        hero: Boolean(options.hero),
        maxTrail: options.hero ? 16 : 9,
        burstOptions: options.burstOptions,
        trail: [{ x: startX, y: startY }],
      });
    }

    function pickWingTarget(side) {
      const isLeft = side === 'left';
      const x = isLeft ? rand(width * 0.11, width * 0.31) : rand(width * 0.69, width * 0.89);
      const y = rand(height * 0.18, height * 0.54);
      return { x, y };
    }

    function getCornerConfigs(width, height) {
      const topY = clamp(height * 0.145, 86, 128);
      const isNarrow = width < 540;
      const bottomY = height - (isNarrow ? clamp(height * 0.18, 128, 165) : clamp(height * 0.125, 86, 124));
      const sideX = clamp(width * 0.085, 42, 112);
      return [
        {
          key: 'topLeft',
          x: sideX,
          y: topY,
          glowKey: 'magenta',
          smokeKey: 'violet',
          burstType: 'magentaRibbon',
          targetX: width * 0.24,
          targetY: height * 0.28,
        },
        {
          key: 'topRight',
          x: width - sideX,
          y: topY,
          glowKey: 'coral',
          smokeKey: 'rose',
          burstType: 'coralRibbon',
          targetX: width * 0.76,
          targetY: height * 0.28,
        },
        {
          key: 'bottomLeft',
          x: sideX,
          y: bottomY,
          glowKey: 'violet',
          smokeKey: 'violet',
          burstType: 'violetHalo',
          targetX: width * 0.22,
          targetY: height * 0.52,
        },
        {
          key: 'bottomRight',
          x: width - sideX,
          y: bottomY,
          glowKey: 'gold',
          smokeKey: 'amber',
          burstType: 'goldBrocade',
          targetX: width * 0.78,
          targetY: height * 0.52,
        },
      ];
    }

    function getCornerPose(c, width, height, scale, burn) {
      const angle = Math.atan2(height * 0.5 - c.y, width * 0.5 - c.x);
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      const tailLocalX = -16 * scale;
      const noseBaseLocalX = 14 * scale;
      const noseTipLocalX = 27 * scale;
      const fuseLen = (32 - burn * 27) * scale;
      const bendSign = c.key === 'topLeft' || c.key === 'bottomRight' ? 1 : -1;
      const cpLX = tailLocalX - fuseLen * 0.5;
      const cpLY = bendSign * fuseLen * 0.36;
      const endLX = tailLocalX - fuseLen;
      const endLY = bendSign * fuseLen * 0.1;
      const tipX = c.x + endLX * cos - endLY * sin;
      const tipY = c.y + endLX * sin + endLY * cos;
      return { angle, tailLocalX, noseBaseLocalX, noseTipLocalX, cpLX, cpLY, endLX, endLY, tipX, tipY };
    }

    function spawnFinaleBarrage() {
      const corners = getCornerConfigs(width, height);
      corners.forEach((c) => {
        launchRocket(c.targetX, c.targetY, c.burstType, rand(1.05, 1.25), {
          startX: c.x,
          startY: c.y,
          curve: rand(-20, 20) * scale,
          duration: rand(0.48, 0.66),
          hero: false,
          maxTrail: 12,
          burstOptions: { countScale: width < 768 ? 0.78 : 0.88 },
        });
      });
      launchRocket(width * 0.5, height * 0.34, 'chrysanthemumShift', 1.65, {
        startX: width * 0.5,
        startY: height + 16,
        curve: 0,
        duration: 0.55,
        hero: true,
      });
    }

    function spawnCelebrationWave() {
      if (modeRef.current !== 'celebration') return;
      if (!hidden) {
        const waveSize = reducedMotion ? 1 : randInt(2, 3);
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
                  { burstOptions: { countScale: 0.65, soft: true, strobeCopies: 1 } }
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
              const type = list[randInt(0, list.length - 1)];
              launchRocket(x, y, type, rand(0.88, 1.25));
            },
            i * rand(160, 320)
          );
        }
      }
      schedule(modeTimers, spawnCelebrationWave, reducedMotion ? rand(1700, 2500) : rand(850, 1450));
    }

    function startCelebration() {
      schedule(
        modeTimers,
        () => {
          if (modeRef.current !== 'celebration' || hidden) return;
          const opening = [
            { delay: 0, x: width * 0.22, y: height * 0.34, type: 'magentaRibbon', intensity: 1.28 },
            { delay: 0, x: width * 0.78, y: height * 0.34, type: 'coralRibbon', intensity: 1.28 },
            { delay: 320, x: width * 0.14, y: height * 0.7, type: 'fanBouquet', intensity: 1.12 },
            { delay: 420, x: width * 0.86, y: height * 0.7, type: 'fanBouquet', intensity: 1.12 },
            { delay: 780, x: width * 0.26, y: height * 0.24, type: 'chrysanthemumShift', intensity: 1.34 },
            { delay: 1140, x: width * 0.74, y: height * 0.26, type: 'goldBrocade', intensity: 1.38 },
            { delay: 1520, x: width * 0.19, y: height * 0.44, type: 'crimsonMine', intensity: 1.06 },
          ];
          const items = reducedMotion ? opening.slice(0, 4) : opening;
          for (const b of items) {
            if (b.delay === 0) {
              spawnBurst(b.x, b.y, b.type, b.intensity);
            } else {
              schedule(
                modeTimers,
                () => {
                  if (modeRef.current !== 'celebration' || hidden) return;
                  spawnBurst(b.x, b.y, b.type, b.intensity);
                },
                b.delay
              );
            }
          }
          schedule(modeTimers, spawnCelebrationWave, reducedMotion ? 1900 : 1850);
        },
        550
      );
    }

    function applyMode(nextMode) {
      const prevMode = modeRef.current;
      modeRef.current = nextMode;
      clearTimerSet(modeTimers);
      if (nextMode === 'ambient') {
        clearTimerSet(fxTimers);
        rockets.length = 0;
        particles.length = 0;
        strobes.length = 0;
        smokes.length = 0;
        flashes.length = 0;
        fuseSparks.length = 0;
      } else if (nextMode === 'fuse' || nextMode === 'fuse-critical') {
        
      } else if (nextMode === 'finale') {
        fuseSparks.length = 0;
        spawnFinaleBarrage();
      } else if (nextMode === 'celebration') {
        if (prevMode === 'fuse' || prevMode === 'fuse-critical') {
          fuseSparks.length = 0;
        }
        startCelebration();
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
      const shots = reducedMotion ? sequence.slice(0, 5) : sequence;
      shots.forEach((shot, i) => {
        schedule(
          fxTimers,
          () => {
            if (hidden) return;
            const x =
              shot.side === 'left'
                ? rand(width * 0.12, width * 0.34)
                : rand(width * 0.66, width * 0.88);
            const y = rand(height * shot.yMin, height * shot.yMax);
            spawnBurst(x, y, shot.type, rand(1.12, 1.42));
          },
          i * 140
        );
      });
    }

    applyModeRef.current = applyMode;
    triggerSalvoRef.current = triggerSalvo;

    function handlePointerDown(e) {
      if (modeRef.current !== 'celebration') return;
      if (!(e.target instanceof Element)) return;
      if (e.target.closest(INTERACTIVE_SELECTOR)) return;
      const pool = ['magentaRibbon', 'coralRibbon', 'chrysanthemumShift', 'goldBrocade', 'crimsonMine'];
      const type = pool[randInt(0, pool.length - 1)];
      spawnBurst(e.clientX, e.clientY, type, rand(0.95, 1.18));
    }

    function handleVisibility() {
      hidden = document.hidden;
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
        const eased = 1 - Math.pow(1 - t, 2.2);
        const prevX = r.x;
        const prevY = r.y;
        r.x = r.startX + (r.targetX - r.startX) * eased + Math.sin(t * Math.PI) * r.curve;
        r.y = r.startY + (r.targetY - r.startY) * eased;
        r.trail.push({ x: prevX, y: prevY });
        if (r.trail.length > (r.maxTrail || 9)) r.trail.shift();
        if (t >= 1) {
          if (r.hero) {
            spawnGrandFinaleBurst(r.targetX, r.targetY);
            onHeroBurstRef.current?.();
          } else {
            spawnBurst(r.targetX, r.targetY, r.type, r.intensity, r.burstOptions);
          }
          rockets.splice(i, 1);
        }
      }

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.age += dt;
        const drag = Math.pow(p.drag, dt * 60);
        p.vx *= drag;
        p.vy = p.vy * drag + p.gravity * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        pushRingPoint(p, p.x, p.y);

        if (p.shiftAt && !p.shifted && p.age >= p.shiftAt && p.strobeColors) {
          p.shifted = true;
          const sc = p.strobeColors[randInt(0, p.strobeColors.length - 1)];
          const copies =
            p.strobeCopies != null
              ? reducedMotion
                ? 1
                : p.strobeCopies
              : reducedMotion
                ? 1
                : 2;
          const spread = p.strobeSpread || { vx: 48, vyMin: -42, vyMax: 32 };
          const lifeRange = p.strobeLife || [1.6, 2.8];
          const sizeRange = p.strobeSize || [13, 21];
          for (let k = 0; k < copies; k++) {
            pushStrobe({
              x: p.x,
              y: p.y,
              vx: p.vx * 0.28 + rand(-spread.vx, spread.vx) * scale,
              vy: p.vy * 0.28 + rand(spread.vyMin, spread.vyMax) * scale,
              gravity: 34 * scale,
              drag: 0.94,
              life: rand(lifeRange[0], lifeRange[1]),
              age: 0,
              freq: rand(9, 18),
              phase: rand(0, Math.PI * 2),
              size: rand(sizeRange[0], sizeRange[1]) * scale,
              glowKey: sc.glowKey,
            });
          }
        }

        if (p.age >= p.life) {
          particles.splice(i, 1);
        }
      }

      for (let i = strobes.length - 1; i >= 0; i--) {
        const s = strobes[i];
        s.age += dt;
        const drag = Math.pow(s.drag, dt * 60);
        s.vx *= drag;
        s.vy = s.vy * drag + s.gravity * dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        if (s.age >= s.life) strobes.splice(i, 1);
      }

      for (let i = smokes.length - 1; i >= 0; i--) {
        const sm = smokes[i];
        sm.age += dt;
        sm.x += sm.vx * dt;
        sm.y += sm.vy * dt;
        sm.size += sm.grow * dt;
        if (sm.age >= sm.life) smokes.splice(i, 1);
      }

      for (let i = flashes.length - 1; i >= 0; i--) {
        const f = flashes[i];
        f.age += dt;
        f.radius += (f.maxRadius - f.radius) * Math.min(1, dt * 3.5);
        if (f.age >= f.life) flashes.splice(i, 1);
      }

      
      if (modeRef.current === 'fuse' || modeRef.current === 'fuse-critical') {
        const isCritical = modeRef.current === 'fuse-critical';
        const nowMs = Date.now();

        const remainingSec = targetMsRef.current
          ? Math.max(0, (targetMsRef.current - Date.now()) / 1000)
          : isCritical
            ? 5
            : 20;
        const burn = clamp(1 - remainingSec / 30, 0, 1);

        const corners = getCornerConfigs(width, height);
        const spawnRate = isCritical
          ? reducedMotion
            ? 10
            : 30
          : reducedMotion
            ? 6
            : 14;
        const maxSparksPerCorner = Math.floor(maxFuseSparks / 4);
        const sparkCounts = {};

        for (const c of corners) {
          const pose = getCornerPose(c, width, height, scale, burn);
          sparkCounts[c.key] = 0;

          const rate = spawnRate * dt;
          const count = Math.floor(rate) + (Math.random() < rate % 1 ? 1 : 0);
          for (let s = 0; s < count && sparkCounts[c.key] < maxSparksPerCorner; s++) {
            const sparkAngle = pose.angle + Math.PI + rand(-1.15, 1.15);
            const speed = rand(
              isCritical ? 65 : 45,
              isCritical ? 185 : 130
            ) * scale;
            const life = rand(isCritical ? 0.12 : 0.16, isCritical ? 0.28 : 0.36);
            const cornerRgb = GLOW_PALETTE[c.glowKey] || GLOW_PALETTE.gold;
            const mixRgb = [
              (cornerRgb[0] + 255) / 2,
              (cornerRgb[1] + 240) / 2,
              (cornerRgb[2] + 190) / 2,
            ];
            const useCorner = Math.random() < 0.6;
            fuseSparks.push({
              cornerKey: c.key,
              x: pose.tipX,
              y: pose.tipY,
              prevX: pose.tipX,
              prevY: pose.tipY,
              vx: Math.cos(sparkAngle) * speed,
              vy: Math.sin(sparkAngle) * speed - 10 * scale,
              gravity: (isCritical ? 150 : 120) * scale,
              drag: 0.96,
              age: 0,
              life,
              glowKey: c.glowKey,
              size: rand(1.5, 3) * scale,
              rgb: useCorner ? cornerRgb : mixRgb,
            });
            sparkCounts[c.key]++;
          }

          
          const smokeInterval = isCritical ? 700 : 1200;
          if (nowMs - (lastSmokeByCorner[c.key] || 0) > smokeInterval && smokes.length < maxSmokes) {
            lastSmokeByCorner[c.key] = nowMs;
            smokes.push({
              x: pose.tipX,
              y: pose.tipY,
              vx: rand(-8, 8) * scale,
              vy: rand(-18, -8) * scale,
              size: rand(65, 110) * scale,
              grow: rand(20, 35) * scale,
              maxAlpha: rand(0.18, 0.28),
              life: rand(1.6, 2.4),
              age: 0,
              smokeKey: c.smokeKey,
            });
          }
        }

        
        for (let i = fuseSparks.length - 1; i >= 0; i--) {
          const sp = fuseSparks[i];
          sp.age += dt;
          const drag = Math.pow(sp.drag, dt * 60);
          sp.vx *= drag;
          sp.vy = sp.vy * drag + sp.gravity * dt;
          sp.prevX = sp.x;
          sp.prevY = sp.y;
          sp.x += sp.vx * dt;
          sp.y += sp.vy * dt;
          if (sp.age >= sp.life) fuseSparks.splice(i, 1);
        }
      }
    }

    function draw(now) {
      const dt = Math.min((now - lastTime) / 1000, DT_CLAMP);
      lastTime = now;

      update(dt);

      ctx.clearRect(0, 0, width, height);

      
      ctx.globalCompositeOperation = 'source-over';
      for (const sm of smokes) {
        const sprite = smokeSprites[sm.smokeKey];
        if (!sprite) continue;
        const t = sm.age / sm.life;
        const fade = t < 0.16 ? t / 0.16 : Math.pow(Math.max(0, 1 - (t - 0.16) / 0.84), 1.4);
        ctx.globalAlpha = fade * sm.maxAlpha;
        ctx.drawImage(sprite, sm.x - sm.size / 2, sm.y - sm.size / 2, sm.size, sm.size);
      }

      
      ctx.globalCompositeOperation = 'lighter';
      for (const f of flashes) {
        const t = clamp(f.age / f.life, 0, 1);
        const alpha = f.opacity * (1 - t) * (1 - t);
        if (alpha <= 0.004) continue;
        const flashSprite = flashSprites[f.flashKey] || flashSprites.gold;
        ctx.globalAlpha = alpha;
        ctx.drawImage(flashSprite, f.x - f.radius, f.y - f.radius, f.radius * 2, f.radius * 2);
      }

      
      ctx.lineCap = 'round';
      for (const r of rockets) {
        if (r.trail.length >= 2) {
          ctx.globalAlpha = r.hero ? 0.9 : 0.72;
          ctx.lineWidth = (r.hero ? 4.0 : 2.2) * scale;
          ctx.strokeStyle = 'rgba(255, 214, 138, 0.85)';
          strokePolyline(ctx, r.trail, 0);
        }
        const g = glowSprites.gold;
        const sw = (r.hero ? 36 : 24) * scale;
        ctx.globalAlpha = r.hero ? 0.98 : 0.9;
        ctx.drawImage(g, r.x - sw / 2, r.y - sw / 2, sw, sw);
      }

      
      if (modeRef.current === 'fuse' || modeRef.current === 'fuse-critical') {
        const isCritical = modeRef.current === 'fuse-critical';
        const remainingSec = targetMsRef.current
          ? Math.max(0, (targetMsRef.current - Date.now()) / 1000)
          : isCritical
            ? 5
            : 20;
        const burn = clamp(1 - remainingSec / 30, 0, 1);
        const corners = getCornerConfigs(width, height);

        
        for (const c of corners) {
          const pose = getCornerPose(c, width, height, scale, burn);
          const cornerRgb = GLOW_PALETTE[c.glowKey] || GLOW_PALETTE.gold;
          const hw = 5.5 * scale;

          ctx.save();
          ctx.translate(c.x, c.y);
          ctx.rotate(pose.angle);

          
          ctx.beginPath();
          ctx.moveTo(pose.tailLocalX - hw, -2 * scale);
          ctx.lineTo(pose.noseTipLocalX - hw, -2 * scale);
          ctx.lineTo(pose.noseTipLocalX + hw, 2 * scale);
          ctx.lineTo(pose.tailLocalX + hw, 2 * scale);
          ctx.closePath();
          ctx.fillStyle = 'rgba(40, 30, 60, 0.85)';
          ctx.fill();

          
          ctx.beginPath();
          ctx.moveTo(pose.noseBaseLocalX - hw, -3 * scale);
          ctx.lineTo(pose.noseTipLocalX, 0);
          ctx.lineTo(pose.noseBaseLocalX + hw, 3 * scale);
          ctx.closePath();
          ctx.fillStyle = `rgba(${cornerRgb[0]},${cornerRgb[1]},${cornerRgb[2]},0.9)`;
          ctx.fill();

          
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(12 * scale, 0);
          ctx.strokeStyle = `rgba(${cornerRgb[0]},${cornerRgb[1]},${cornerRgb[2]},0.5)`;
          ctx.lineWidth = 2 * scale;
          ctx.stroke();

          
          ctx.beginPath();
          ctx.moveTo(pose.tailLocalX, 0);
          ctx.quadraticCurveTo(pose.cpLX, pose.cpLY, pose.endLX, pose.endLY);
          ctx.strokeStyle = 'rgba(255, 240, 190, 0.7)';
          ctx.lineWidth = 1.5 * scale;
          ctx.stroke();

          ctx.restore();
        }

        
        ctx.globalCompositeOperation = 'lighter';
        for (const sp of fuseSparks) {
          const t = clamp(sp.age / sp.life, 0, 1);
          const alpha = (1 - t) * 0.8;
          if (alpha <= 0.01) continue;
          ctx.globalAlpha = alpha;
          ctx.lineWidth = sp.size;
          ctx.strokeStyle = `rgba(${sp.rgb[0]},${sp.rgb[1]},${sp.rgb[2]},1)`;
          ctx.beginPath();
          ctx.moveTo(sp.prevX, sp.prevY);
          ctx.lineTo(sp.x, sp.y);
          ctx.stroke();
          const gs = glowSprites[sp.glowKey] || glowSprites.white;
          const sw2 = sp.size * 4;
          ctx.globalAlpha = alpha * 0.6;
          ctx.drawImage(gs, sp.x - sw2 / 2, sp.y - sw2 / 2, sw2, sw2);
        }

        
        for (const c of corners) {
          const pose = getCornerPose(c, width, height, scale, burn);
          const haloG = glowSprites[c.glowKey] || glowSprites.white;
          const haloSize = (40 + (isCritical ? 20 : 0)) * scale;
          const pulse = 0.7 + 0.3 * Math.sin(now * 0.01 + c.key.length);
          ctx.globalAlpha = 0.5 * pulse;
          ctx.drawImage(
            haloG,
            pose.tipX - haloSize / 2,
            pose.tipY - haloSize / 2,
            haloSize,
            haloSize
          );
          const goldG = glowSprites.gold;
          ctx.globalAlpha = 0.35 * pulse;
          ctx.drawImage(
            goldG,
            pose.tipX - haloSize * 0.6,
            pose.tipY - haloSize * 0.6,
            haloSize * 1.2,
            haloSize * 1.2
          );

          
          if (isCritical) {
            const glintPulse = 0.5 + 0.5 * Math.sin(now * 0.02);
            const gsSize = (12 + 6 * glintPulse) * scale;
            ctx.globalAlpha = 0.9 * glintPulse;
            ctx.drawImage(
              glintSprite,
              pose.tipX - gsSize / 2,
              pose.tipY - gsSize / 2,
              gsSize,
              gsSize
            );
          }
        }

        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = 1;
      }

      
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (const p of particles) {
        const t = clamp(p.age / p.life, 0, 1);
        const alpha = Math.pow(1 - t, 1.35) * (p.alphaScale ?? 1);
        if (alpha <= 0.01) continue;

        if (p.hCount >= 2) {
          ctx.globalAlpha = alpha * 0.45;
          ctx.lineWidth = p.headWidth * 0.42;
          ctx.strokeStyle = rgba(p.tail, 1);
          strokeRing(ctx, p, 0);

          const midOffset = Math.floor((p.hCount - 1) * 0.42);
          ctx.globalAlpha = alpha * 0.78;
          ctx.lineWidth = p.headWidth * 0.74;
          ctx.strokeStyle = rgba(p.mid, 1);
          strokeRing(ctx, p, midOffset);

          const tipOffset = Math.max(0, p.hCount - 3);
          ctx.globalAlpha = alpha * 0.96;
          ctx.lineWidth = p.headWidth;
          ctx.strokeStyle = rgba(p.head, 1);
          strokeRing(ctx, p, tipOffset);
        }

        const g = glowSprites[p.glowKey] || glowSprites.white;
        const sw = p.headWidth * 6.4;
        ctx.globalAlpha = alpha * 0.88;
        ctx.drawImage(g, p.x - sw / 2, p.y - sw / 2, sw, sw);

        if (p.hasGlint && t > 0.06 && t < 0.78) {
          const pulse = 0.6 + 0.4 * Math.sin(p.age * 11 + p.glintSize);
          const gs = p.glintSize * alpha * pulse;
          ctx.globalAlpha = alpha * 0.95;
          ctx.drawImage(glintSprite, p.x - gs / 2, p.y - gs / 2, gs, gs);
        }
      }

      
      for (const s of strobes) {
        const t = clamp(s.age / s.life, 0, 1);
        const fade = Math.pow(1 - t, 1.25);
        const twinkle = 0.2 + 0.8 * Math.pow(Math.max(0, Math.sin(s.age * s.freq + s.phase)), 2);
        const a = fade * twinkle;
        if (a <= 0.02) continue;
        const g = glowSprites[s.glowKey] || glowSprites.white;
        const sw = s.size * (0.75 + 0.35 * twinkle);
        ctx.globalAlpha = a * 0.9;
        ctx.drawImage(g, s.x - sw / 2, s.y - sw / 2, sw, sw);
      }

      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;

      rafId = requestAnimationFrame(draw);
    }

    resize();
    applyMode(modeRef.current);
    rafId = requestAnimationFrame(draw);

    window.addEventListener('resize', resize);
    window.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('visibilitychange', handleVisibility);
    mq.addEventListener('change', handleMotionChange);

    return () => {
      cancelAnimationFrame(rafId);
      clearTimerSet(modeTimers);
      clearTimerSet(fxTimers);
      window.removeEventListener('resize', resize);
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