


import { getTierConfig } from './perfTier.js';
import {
  ARCHETYPES,
  ARCHETYPE_LIST,
  CONFETTI_COLORS,
  GLOW_INDEX,
  FLASH_INDEX,
  SMOKE_INDEX,
  STROBE_GLOW_SETS,
  MICRO_BURST_COUNT,
} from './fireworksAtlas.js';

export const MAX_PARTICLES = 2600;
export const MAX_STROBES = 1300;
export const MAX_SMOKES = 26;
export const MAX_FLASHES = 16;
export const MAX_CONFETTI = 560;
export const MAX_ROCKETS = 18;
export const MAX_FUSE_SPARKS = 260;
export const MAX_HISTORY_LEN = 16;
export const MAX_ROCKET_TRAIL = 16;
export const TRAIL_SAMPLE_INTERVAL = 1 / 60;
export const FLASH_THROTTLE_MS = 900;



const DRAG_VALUES = [0.958, 0.962, 0.963, 0.966, 0.967, 0.968];
const DRAG_FALLBACK_IDX = DRAG_VALUES.length;

export const CONFETTI_KIND_RECT = 0;
export const CONFETTI_KIND_RIBBON = 1;
export const CONFETTI_KIND_GLITTER = 2;

const POINTER_BURST_POOL = [
  'magentaRibbon',
  'coralRibbon',
  'chrysanthemumShift',
  'goldBrocade',
  'crimsonMine',
];

const LEFT_WAVE_TYPES = [
  'magentaRibbon',
  'magentaRibbon',
  'violetHalo',
  'chrysanthemumShift',
];

const RIGHT_WAVE_TYPES = [
  'coralRibbon',
  'coralRibbon',
  'goldBrocade',
  'crimsonMine',
  'fanBouquet',
];

function rand(min, max) {
  return min + Math.random() * (max - min);
}

function randInt(min, max) {
  return Math.floor(rand(min, max + 1));
}

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}


function dragIndexFor(drag) {
  for (let k = 0; k < DRAG_VALUES.length; k++) {
    if (Math.abs(drag - DRAG_VALUES[k]) < 0.0005) return k;
  }
  return DRAG_FALLBACK_IDX;
}

export function createFireworksEngine(options = {}) {
  const clockNow = typeof options.nowMs === 'function' ? options.nowMs : () => Date.now();
  const scheduleTimer = typeof options.schedule === 'function'
    ? options.schedule
    : (fn, ms) => setTimeout(fn, ms);
  const cancelTimer = typeof options.clearTimer === 'function'
    ? options.clearTimer
    : (id) => clearTimeout(id);

  let callbacks = {
    onExplosion: options.onExplosion || null,
    onFlashTint: options.onFlashTint || null,
    onHeroBurst: options.onHeroBurst || null,
  };

  
  const px = new Float32Array(MAX_PARTICLES);
  const py = new Float32Array(MAX_PARTICLES);
  const pvx = new Float32Array(MAX_PARTICLES);
  const pvy = new Float32Array(MAX_PARTICLES);
  const pGrav = new Float32Array(MAX_PARTICLES);
  const pDrag = new Float32Array(MAX_PARTICLES);
  const pDragIdx = new Uint8Array(MAX_PARTICLES);
  
  const frameDrags = new Float64Array(DRAG_VALUES.length);
  
  let reliefLevel = 0;
  const pLife = new Float32Array(MAX_PARTICLES);
  const pAge = new Float32Array(MAX_PARTICLES);
  const pHeadW = new Float32Array(MAX_PARTICLES);
  const pAlphaScale = new Float32Array(MAX_PARTICLES);
  const pGlintSize = new Float32Array(MAX_PARTICLES);
  const pShiftAt = new Float32Array(MAX_PARTICLES);
  const pStrobeVx = new Float32Array(MAX_PARTICLES);
  const pStrobeVyMin = new Float32Array(MAX_PARTICLES);
  const pStrobeVyMax = new Float32Array(MAX_PARTICLES);
  const pStrobeLifeMin = new Float32Array(MAX_PARTICLES);
  const pStrobeLifeMax = new Float32Array(MAX_PARTICLES);
  const pStrobeSizeMin = new Float32Array(MAX_PARTICLES);
  const pStrobeSizeMax = new Float32Array(MAX_PARTICLES);
  const pTrailAcc = new Float32Array(MAX_PARTICLES);
  const pAlpha = new Float32Array(MAX_PARTICLES);
  const pT = new Float32Array(MAX_PARTICLES);

  const pHistRow = new Uint16Array(MAX_PARTICLES);
  for (let i = 0; i < MAX_PARTICLES; i++) pHistRow[i] = i;
  const hx = new Float32Array(MAX_PARTICLES * MAX_HISTORY_LEN);
  const hy = new Float32Array(MAX_PARTICLES * MAX_HISTORY_LEN);

  const pHistLen = new Uint8Array(MAX_PARTICLES);
  const pHHead = new Uint8Array(MAX_PARTICLES);
  const pHCount = new Uint8Array(MAX_PARTICLES);
  const pArchIdx = new Uint8Array(MAX_PARTICLES);
  const pGlowIdx = new Uint8Array(MAX_PARTICLES);
  const pHasGlint = new Uint8Array(MAX_PARTICLES);
  const pShifted = new Uint8Array(MAX_PARTICLES);
  const pStrobeCopies = new Uint8Array(MAX_PARTICLES);
  const pStrobeSet = new Uint8Array(MAX_PARTICLES);

  
  const sx = new Float32Array(MAX_STROBES);
  const sy = new Float32Array(MAX_STROBES);
  const svx = new Float32Array(MAX_STROBES);
  const svy = new Float32Array(MAX_STROBES);
  const sGrav = new Float32Array(MAX_STROBES);
  const sLife = new Float32Array(MAX_STROBES);
  const sAge = new Float32Array(MAX_STROBES);
  const sFreq = new Float32Array(MAX_STROBES);
  const sPhase = new Float32Array(MAX_STROBES);
  const sSize = new Float32Array(MAX_STROBES);
  const sGlowIdx = new Uint8Array(MAX_STROBES);

  
  const smx = new Float32Array(MAX_SMOKES);
  const smy = new Float32Array(MAX_SMOKES);
  const smvx = new Float32Array(MAX_SMOKES);
  const smvy = new Float32Array(MAX_SMOKES);
  const smSize = new Float32Array(MAX_SMOKES);
  const smGrow = new Float32Array(MAX_SMOKES);
  const smMaxAlpha = new Float32Array(MAX_SMOKES);
  const smLife = new Float32Array(MAX_SMOKES);
  const smAge = new Float32Array(MAX_SMOKES);
  const smKeyIdx = new Uint8Array(MAX_SMOKES);

  
  const fx = new Float32Array(MAX_FLASHES);
  const fy = new Float32Array(MAX_FLASHES);
  const fRadius = new Float32Array(MAX_FLASHES);
  const fMaxRadius = new Float32Array(MAX_FLASHES);
  const fOpacity = new Float32Array(MAX_FLASHES);
  const fLife = new Float32Array(MAX_FLASHES);
  const fAge = new Float32Array(MAX_FLASHES);
  const fKeyIdx = new Uint8Array(MAX_FLASHES);

  
  const cx = new Float32Array(MAX_CONFETTI);
  const cy = new Float32Array(MAX_CONFETTI);
  const cvx = new Float32Array(MAX_CONFETTI);
  const cvy = new Float32Array(MAX_CONFETTI);
  const cGrav = new Float32Array(MAX_CONFETTI);
  const cAngle = new Float32Array(MAX_CONFETTI);
  const cSpin = new Float32Array(MAX_CONFETTI);
  const cSwayFreq = new Float32Array(MAX_CONFETTI);
  const cSwayAmp = new Float32Array(MAX_CONFETTI);
  const cFlipFreq = new Float32Array(MAX_CONFETTI);
  const cPhase = new Float32Array(MAX_CONFETTI);
  const cLife = new Float32Array(MAX_CONFETTI);
  const cAge = new Float32Array(MAX_CONFETTI);
  const cw = new Float32Array(MAX_CONFETTI);
  const ch = new Float32Array(MAX_CONFETTI);
  const cKind = new Uint8Array(MAX_CONFETTI);
  const cColorIdx = new Uint8Array(MAX_CONFETTI);

  
  const rStartX = new Float32Array(MAX_ROCKETS);
  const rStartY = new Float32Array(MAX_ROCKETS);
  const rTargetX = new Float32Array(MAX_ROCKETS);
  const rTargetY = new Float32Array(MAX_ROCKETS);
  const rx = new Float32Array(MAX_ROCKETS);
  const ry = new Float32Array(MAX_ROCKETS);
  const rCurve = new Float32Array(MAX_ROCKETS);
  const rDuration = new Float32Array(MAX_ROCKETS);
  const rAge = new Float32Array(MAX_ROCKETS);
  const rIntensity = new Float32Array(MAX_ROCKETS);
  const rTrailAcc = new Float32Array(MAX_ROCKETS);
  const rBurstCountScale = new Float32Array(MAX_ROCKETS);

  const rTypeIdx = new Uint8Array(MAX_ROCKETS);
  const rHero = new Uint8Array(MAX_ROCKETS);
  const rMaxTrail = new Uint8Array(MAX_ROCKETS);
  const rTrailHead = new Uint8Array(MAX_ROCKETS);
  const rTrailCount = new Uint8Array(MAX_ROCKETS);
  const rTrailRow = new Uint8Array(MAX_ROCKETS);
  for (let i = 0; i < MAX_ROCKETS; i++) rTrailRow[i] = i;
  const rTrailX = new Float32Array(MAX_ROCKETS * MAX_ROCKET_TRAIL);
  const rTrailY = new Float32Array(MAX_ROCKETS * MAX_ROCKET_TRAIL);
  const rBurstSoft = new Uint8Array(MAX_ROCKETS);
  const rBurstStrobeCopies = new Uint8Array(MAX_ROCKETS); 

  
  const fsx = new Float32Array(MAX_FUSE_SPARKS);
  const fsy = new Float32Array(MAX_FUSE_SPARKS);
  const fsPrevX = new Float32Array(MAX_FUSE_SPARKS);
  const fsPrevY = new Float32Array(MAX_FUSE_SPARKS);
  const fsvx = new Float32Array(MAX_FUSE_SPARKS);
  const fsvy = new Float32Array(MAX_FUSE_SPARKS);
  const fsGrav = new Float32Array(MAX_FUSE_SPARKS);
  const fsAge = new Float32Array(MAX_FUSE_SPARKS);
  const fsLife = new Float32Array(MAX_FUSE_SPARKS);
  const fsSize = new Float32Array(MAX_FUSE_SPARKS);
  const fsCornerIdx = new Uint8Array(MAX_FUSE_SPARKS);
  const fsGlowIdx = new Uint8Array(MAX_FUSE_SPARKS);
  const fsIsMix = new Uint8Array(MAX_FUSE_SPARKS);

  
  const MAX_MICRO_BURSTS = 48;
  const mbx = new Float32Array(MAX_MICRO_BURSTS);
  const mby = new Float32Array(MAX_MICRO_BURSTS);
  const mbvx = new Float32Array(MAX_MICRO_BURSTS);
  const mbvy = new Float32Array(MAX_MICRO_BURSTS);
  const mbGrav = new Float32Array(MAX_MICRO_BURSTS);
  const mbDrag = new Float32Array(MAX_MICRO_BURSTS);
  const mbLife = new Float32Array(MAX_MICRO_BURSTS);
  const mbAge = new Float32Array(MAX_MICRO_BURSTS);
  const mbSize = new Float32Array(MAX_MICRO_BURSTS);
  const mbAlpha = new Float32Array(MAX_MICRO_BURSTS);
  const mbBaseAlpha = new Float32Array(MAX_MICRO_BURSTS);
  const mbUVIdx = new Uint8Array(MAX_MICRO_BURSTS);

  
  let pCount = 0;
  let sCount = 0;
  let smCount = 0;
  let fCount = 0;
  let cCount = 0;
  let rCount = 0;
  let fsCount = 0;
  let mbCount = 0;

  let pOverwrite = 0;
  let sOverwrite = 0;
  let smOverwrite = 0;
  let fOverwrite = 0;
  let cOverwrite = 0;
  let fsOverwrite = 0;
  let mbOverwrite = 0;

  
  let width = 1280;
  let height = 720;
  let isNarrow = false;
  let isPortrait = false;
  let isShort = false;
  let isMobilePerf = false;
  let rocketScale = 1;
  let burstScale = 1;

  let mode = 'ambient';
  let targetMs = null;
  let reducedMotion = false;
  let hidden = false;
  let destroyed = false;

  let currentTier = 'high';
  let currentBackend = 'canvas2d';
  let maxParticles = 1350;
  let maxStrobes = 800;
  let maxSmokes = 20;
  let maxFlashes = 14;
  let maxConfetti = 380;
  let maxFuseSparks = 220;
  let maxGlints = 64;
  let maxMicroBursts = 0;
  let spawnScale = 1.0;
  let glowMult = 5.8;
  let waveMinMs = 750;
  let waveMaxMs = 1150;
  let waveMinShots = 3;
  let waveMaxShots = 4;

  let lastTintAt = -FLASH_THROTTLE_MS;
  const lastSmokeByCorner = [0, 0, 0, 0];
  const sparkCounts = [0, 0, 0, 0];
  const modeTimers = new Set();
  const fxTimers = new Set();
  const explosionEvent = { xRatio: 0.5, intensity: 1, type: '', palette: '' };
  const statsOut = {
    particles: 0,
    strobes: 0,
    smokes: 0,
    flashes: 0,
    confetti: 0,
    rockets: 0,
    fuseSparks: 0,
    microBursts: 0,
  };

  let cornerConfigs = [
    { idx: 0, key: 'topLeft', x: 100, y: 100, glowKey: 'magenta', glowIdx: GLOW_INDEX.magenta, smokeKey: 'violet', smokeIdx: SMOKE_INDEX.violet, burstType: 'magentaRibbon', targetX: 300, targetY: 200 },
    { idx: 1, key: 'topRight', x: 1180, y: 100, glowKey: 'coral', glowIdx: GLOW_INDEX.coral, smokeKey: 'rose', smokeIdx: SMOKE_INDEX.rose, burstType: 'coralRibbon', targetX: 980, targetY: 200 },
    { idx: 2, key: 'bottomLeft', x: 100, y: 620, glowKey: 'violet', glowIdx: GLOW_INDEX.violet, smokeKey: 'violet', smokeIdx: SMOKE_INDEX.violet, burstType: 'violetHalo', targetX: 280, targetY: 380 },
    { idx: 3, key: 'bottomRight', x: 1180, y: 620, glowKey: 'gold', glowIdx: GLOW_INDEX.gold, smokeKey: 'amber', smokeIdx: SMOKE_INDEX.amber, burstType: 'goldBrocade', targetX: 1000, targetY: 380 },
  ];

  const cornerPoses = [
    { angle: 0, tailLocalX: 0, noseBaseLocalX: 0, noseTipLocalX: 0, cpLX: 0, cpLY: 0, endLX: 0, endLY: 0, tipX: 0, tipY: 0 },
    { angle: 0, tailLocalX: 0, noseBaseLocalX: 0, noseTipLocalX: 0, cpLX: 0, cpLY: 0, endLX: 0, endLY: 0, tipX: 0, tipY: 0 },
    { angle: 0, tailLocalX: 0, noseBaseLocalX: 0, noseTipLocalX: 0, cpLX: 0, cpLY: 0, endLX: 0, endLY: 0, tipX: 0, tipY: 0 },
    { angle: 0, tailLocalX: 0, noseBaseLocalX: 0, noseTipLocalX: 0, cpLX: 0, cpLY: 0, endLX: 0, endLY: 0, tipX: 0, tipY: 0 },
  ];
  let cornerPosesValid = false;

  function isLowTier() {
    return currentTier === 'ultraLow' || currentTier === 'low';
  }

  function isSimplifiedTier() {
    return isLowTier() || (isMobilePerf && currentTier === 'balanced');
  }

  function schedule(timerSet, fn, ms) {
    if (destroyed) return null;
    const id = scheduleTimer(() => {
      timerSet.delete(id);
      if (!destroyed) fn();
    }, ms);
    timerSet.add(id);
    return id;
  }

  function clearTimerSet(timerSet) {
    timerSet.forEach((id) => cancelTimer(id));
    timerSet.clear();
  }

  function recomputeCornerConfigs() {
    let topY;
    let bottomY;
    let sideX;
    if (isPortrait) {
      topY = clamp(height * 0.16, 108, 152);
      bottomY = height - clamp(height * 0.175, 122, 162);
      sideX = clamp(width * 0.135, 48, 74);
    } else if (isShort) {
      topY = clamp(height * 0.19, 76, 98);
      bottomY = height - clamp(height * 0.23, 86, 108);
      sideX = clamp(width * 0.085, 48, 96);
    } else {
      topY = clamp(height * 0.145, 86, 128);
      bottomY = height - clamp(height * 0.125, 86, 124);
      sideX = clamp(width * 0.085, 42, 112);
    }

    const tlX = isPortrait ? width * 0.29 : width * 0.24;
    const trX = isPortrait ? width * 0.71 : width * 0.76;
    const topTargetY = isPortrait ? height * 0.24 : height * 0.28;
    const bottomTargetY = isPortrait ? height * 0.64 : height * 0.52;
    const blX = isPortrait ? width * 0.29 : width * 0.22;
    const brX = isPortrait ? width * 0.71 : width * 0.78;

    cornerConfigs[0].x = sideX; cornerConfigs[0].y = topY;
    cornerConfigs[0].targetX = tlX; cornerConfigs[0].targetY = topTargetY;

    cornerConfigs[1].x = width - sideX; cornerConfigs[1].y = topY;
    cornerConfigs[1].targetX = trX; cornerConfigs[1].targetY = topTargetY;

    cornerConfigs[2].x = sideX; cornerConfigs[2].y = bottomY;
    cornerConfigs[2].targetX = blX; cornerConfigs[2].targetY = bottomTargetY;

    cornerConfigs[3].x = width - sideX; cornerConfigs[3].y = bottomY;
    cornerConfigs[3].targetX = brX; cornerConfigs[3].targetY = bottomTargetY;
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

  function getFuseBurn(isCritical, nowMs = clockNow()) {
    const remainingSec = targetMs
      ? Math.max(0, (targetMs - nowMs) / 1000)
      : isCritical ? 5 : 20;
    return clamp(1 - remainingSec / 30, 0, 1);
  }

  function trimPoolsToCaps() {
    if (pCount > maxParticles) pCount = maxParticles;
    if (sCount > maxStrobes) sCount = maxStrobes;
    if (smCount > maxSmokes) smCount = maxSmokes;
    if (fCount > maxFlashes) fCount = maxFlashes;
    if (cCount > maxConfetti) cCount = maxConfetti;
    if (fsCount > maxFuseSparks) fsCount = maxFuseSparks;
    if (mbCount > maxMicroBursts) mbCount = maxMicroBursts;
    pOverwrite = 0;
    sOverwrite = 0;
    smOverwrite = 0;
    fOverwrite = 0;
    cOverwrite = 0;
    fsOverwrite = 0;
    mbOverwrite = 0;
  }

  function applyTierConfig(tier, backend = currentBackend) {
    currentTier = tier;
    currentBackend = backend;
    const cfg = getTierConfig(tier, backend);
    maxParticles = Math.min(cfg.maxParticles, MAX_PARTICLES);
    maxStrobes = Math.min(cfg.maxStrobes, MAX_STROBES);
    maxSmokes = Math.min(cfg.maxSmokes, MAX_SMOKES);
    maxFlashes = Math.min(cfg.maxFlashes, MAX_FLASHES);
    maxConfetti = Math.min(cfg.maxConfetti, MAX_CONFETTI);
    maxFuseSparks = Math.min(cfg.maxFuseSparks, MAX_FUSE_SPARKS);
    maxGlints = cfg.maxGlints;
    maxMicroBursts = cfg.maxMicroBursts ?? 0;
    spawnScale = cfg.spawnScale;
    glowMult = cfg.glowMult;
    waveMinMs = cfg.waveMinMs;
    waveMaxMs = cfg.waveMaxMs;
    waveMinShots = cfg.waveMinShots;
    waveMaxShots = cfg.waveMaxShots;
    trimPoolsToCaps();
    return cfg;
  }

  function resize(w, h, flags = {}) {
    width = w > 0 ? w : 1280;
    height = h > 0 ? h : 720;
    isNarrow = flags.isNarrow != null ? Boolean(flags.isNarrow) : width < 540;
    isPortrait = flags.isPortrait != null ? Boolean(flags.isPortrait) : height > width * 1.1;
    isShort = flags.isShort != null ? Boolean(flags.isShort) : height < 520;
    isMobilePerf = flags.isMobilePerf != null
      ? Boolean(flags.isMobilePerf)
      : (isNarrow || isShort);

    const baseScale = clamp(Math.min(width, height) / 860, 0.58, 1.32);
    rocketScale = isPortrait
      ? clamp(width / 740, 0.48, 0.72)
      : isShort
        ? clamp(height / 640, 0.5, 0.78)
        : baseScale;
    burstScale = isPortrait
      ? clamp(width / 860, 0.42, 0.60)
      : isShort
        ? clamp(height / 760, 0.44, 0.72)
        : baseScale;

    recomputeCornerConfigs();
    cornerPosesValid = false;
  }

  function emitFlashTint(tint) {
    if (isMobilePerf || mode !== 'celebration' || !callbacks.onFlashTint) return;
    const now = clockNow();
    if (now - lastTintAt < FLASH_THROTTLE_MS) return;
    lastTintAt = now;
    callbacks.onFlashTint(tint);
  }

  function emitExplosion(x, intensity, type, palette) {
    if (!callbacks.onExplosion) return;
    explosionEvent.xRatio = clamp(x / Math.max(1, width), 0, 1);
    explosionEvent.intensity = intensity;
    explosionEvent.type = type;
    explosionEvent.palette = palette;
    callbacks.onExplosion(explosionEvent);
  }

  function pushParticleRingPoint(i, x, y) {
    const len = pHistLen[i];
    const head = pHHead[i];
    const offset = pHistRow[i] * MAX_HISTORY_LEN + head;
    hx[offset] = x;
    hy[offset] = y;
    pHHead[i] = head + 1 >= len ? 0 : head + 1;
    if (pHCount[i] < len) pHCount[i]++;
  }

  function pushRocketTrailPoint(i, x, y) {
    const len = rMaxTrail[i];
    const head = rTrailHead[i];
    const offset = rTrailRow[i] * MAX_ROCKET_TRAIL + head;
    rTrailX[offset] = x;
    rTrailY[offset] = y;
    rTrailHead[i] = head + 1 >= len ? 0 : head + 1;
    if (rTrailCount[i] < len) rTrailCount[i]++;
  }

  function addSmoke(x, y, smokeIdx, intensity, maxAlphaOverride) {
    if (maxSmokes <= 0 || reliefLevel >= 1) return;
    const mobileScale = isMobilePerf || isLowTier() ? 0.65 : 1;
    const alphaScale = isMobilePerf || isLowTier() ? 0.75 : 1;
    const size = clamp(rand(130, 195) * burstScale * intensity * mobileScale, 70, 260);
    const grow = rand(18, 30) * burstScale * mobileScale;
    const maxAlpha = (maxAlphaOverride != null
      ? (reducedMotion ? maxAlphaOverride * 0.62 : maxAlphaOverride)
      : (reducedMotion ? 0.36 : 0.58)) * alphaScale;
    const vx = rand(-10, 10) * burstScale;
    const vy = rand(-22, -10) * burstScale;
    const life = rand(2.2, 3.5);

    let idx;
    if (smCount < maxSmokes) {
      idx = smCount++;
    } else {
      idx = smOverwrite % maxSmokes;
      smOverwrite++;
    }
    smx[idx] = x; smy[idx] = y;
    smvx[idx] = vx; smvy[idx] = vy;
    smSize[idx] = size; smGrow[idx] = grow;
    smMaxAlpha[idx] = maxAlpha; smLife[idx] = life;
    smAge[idx] = 0; smKeyIdx[idx] = smokeIdx;
  }

  function addFlash(x, y, flashIdx, intensity, options = null) {
    if (maxFlashes <= 0) return;
    const baseOpacity = options && options.opacity != null ? options.opacity : 0.16 * intensity;
    const lowOrMobile = isMobilePerf || isLowTier();
    const lowTierCap = isLowTier();
    const mobileScale = lowOrMobile ? 0.68 : 1;
    const opacity = clamp(isMobilePerf ? baseOpacity * 1.1 : baseOpacity, 0.06, 0.28);
    const minRad = options && options.minRadius != null ? options.minRadius : 120;
    const maxStart = options && options.maxStartRadius != null ? options.maxStartRadius : 185;
    const minEnd = options && options.minEndRadius != null ? options.minEndRadius : 210;
    const maxEnd = options && options.maxEndRadius != null ? options.maxEndRadius : 300;
    
    const viewportCap = 0.35 * Math.min(width, height);
    const radius = Math.min(lowTierCap ? Math.min(200, viewportCap) : 260, rand(minRad, maxStart) * burstScale * intensity * mobileScale);
    const maxRadius = Math.min(
      lowTierCap ? Math.min(240, viewportCap) : lowOrMobile ? 300 : 400,
      rand(minEnd, maxEnd) * burstScale * intensity * mobileScale
    );
    const life = options && options.life != null ? options.life : rand(0.38, 0.62);

    let idx;
    if (fCount < maxFlashes) {
      idx = fCount++;
    } else {
      idx = fOverwrite % maxFlashes;
      fOverwrite++;
    }
    fx[idx] = x; fy[idx] = y;
    fKeyIdx[idx] = flashIdx;
    fRadius[idx] = radius; fMaxRadius[idx] = maxRadius;
    fOpacity[idx] = opacity; fLife[idx] = life;
    fAge[idx] = 0;
  }

  function addMicroBurst(x, y, vx, vy, intensity, options = null) {
    if (maxMicroBursts <= 0) return;
    const uvIdx = options && options.uvIdx != null ? options.uvIdx : Math.floor(Math.random() * MICRO_BURST_COUNT);
    const life = options && options.life != null ? options.life : rand(0.8, 1.4);
    const size = rand(45, 75) * burstScale * intensity;
    const alpha = clamp(0.7 + intensity * 0.2, 0.6, 0.95);
    const gravity = 90 * burstScale;
    const drag = 0.985;

    let idx;
    if (mbCount < maxMicroBursts) {
      idx = mbCount++;
    } else {
      idx = mbOverwrite % maxMicroBursts;
      mbOverwrite++;
    }
    mbx[idx] = x; mby[idx] = y;
    mbvx[idx] = vx; mbvy[idx] = vy;
    mbGrav[idx] = gravity; mbDrag[idx] = drag;
    mbLife[idx] = life; mbAge[idx] = 0;
    mbSize[idx] = size; mbAlpha[idx] = alpha; mbBaseAlpha[idx] = alpha;
    mbUVIdx[idx] = uvIdx;
  }

  function pushParticle(
    x, y, vx, vy, gravity, drag, life, headWidth, alphaScale,
    historyLen, spec, hasGlint, glintSize,
    shiftAt = 0, strobeSet = 0, strobeCopies = 255,
    strobeVx = 48, strobeVyMin = -42, strobeVyMax = 32,
    strobeLifeMin = 1.6, strobeLifeMax = 2.8,
    strobeSizeMin = 13, strobeSizeMax = 21
  ) {
    if (maxParticles <= 0) return;
    let i;
    if (pCount < maxParticles) {
      i = pCount++;
    } else {
      i = pOverwrite % maxParticles;
      pOverwrite++;
    }
    const useShort = isMobilePerf || isLowTier();
    px[i] = x; py[i] = y;
    pvx[i] = vx; pvy[i] = vy;
    pGrav[i] = gravity; pDrag[i] = drag;
    pDragIdx[i] = dragIndexFor(drag);
    pLife[i] = useShort ? life * 0.85 : life;
    pAge[i] = 0;
    pHeadW[i] = headWidth;
    pAlphaScale[i] = alphaScale;
    pHistLen[i] = Math.min(
      useShort ? Math.min(historyLen, 7) : historyLen,
      MAX_HISTORY_LEN,
      reliefLevel >= 1 ? 5 : MAX_HISTORY_LEN
    );
    pArchIdx[i] = spec.idx;
    pGlowIdx[i] = spec.glowIdx;
    pHasGlint[i] = hasGlint ? 1 : 0;
    pGlintSize[i] = glintSize;
    pShiftAt[i] = shiftAt || 0;
    pShifted[i] = 0;
    pStrobeSet[i] = strobeSet || 0;
    pStrobeCopies[i] = strobeCopies == null ? 255 : strobeCopies;
    pStrobeVx[i] = strobeVx;
    pStrobeVyMin[i] = strobeVyMin;
    pStrobeVyMax[i] = strobeVyMax;
    pStrobeLifeMin[i] = strobeLifeMin;
    pStrobeLifeMax[i] = strobeLifeMax;
    pStrobeSizeMin[i] = strobeSizeMin;
    pStrobeSizeMax[i] = strobeSizeMax;
    pHHead[i] = 0;
    pHCount[i] = 0;
    pAlpha[i] = 1;
    pT[i] = 0;
    pTrailAcc[i] = 0;
    pushParticleRingPoint(i, x, y);
  }

  function pushStrobe(x, y, vx, vy, gravity, life, freq, phase, size, glowIdx) {
    if (maxStrobes <= 0) return;
    const scaledSize = isMobilePerf || isLowTier() ? size * 0.84 : size;
    let i;
    if (sCount < maxStrobes) {
      i = sCount++;
    } else {
      i = sOverwrite % maxStrobes;
      sOverwrite++;
    }
    sx[i] = x; sy[i] = y;
    svx[i] = vx; svy[i] = vy;
    sGrav[i] = gravity;
    sLife[i] = life; sAge[i] = 0;
    sFreq[i] = freq; sPhase[i] = phase;
    sSize[i] = scaledSize; sGlowIdx[i] = glowIdx;
  }

  function pushConfetti(
    x, y, vx, vy, gravity, angle, spin,
    swayFreq, swayAmp, flipFreq, phase, life, kind, w, h, colorIdx
  ) {
    if (maxConfetti <= 0) return;
    let i;
    if (cCount < maxConfetti) {
      i = cCount++;
    } else {
      i = cOverwrite % maxConfetti;
      cOverwrite++;
    }
    cx[i] = x; cy[i] = y;
    cvx[i] = vx; cvy[i] = vy;
    cGrav[i] = gravity;
    cAngle[i] = angle; cSpin[i] = spin;
    cSwayFreq[i] = swayFreq; cSwayAmp[i] = swayAmp;
    cFlipFreq[i] = flipFreq; cPhase[i] = phase;
    cLife[i] = life; cAge[i] = 0;
    cKind[i] = kind; cw[i] = w; ch[i] = h;
    cColorIdx[i] = colorIdx;
  }

  function spawnConfettiBurst(x, y, count, options = null) {
    if (maxConfetti <= 0 || count <= 0) return;
    const spread = options && options.spread != null ? options.spread : Math.PI * 2;
    const baseAngle = options && options.baseAngle != null ? options.baseAngle : -Math.PI / 2;
    const minSpeed = options && options.minSpeed != null ? options.minSpeed : 120;
    const maxSpeed = options && options.maxSpeed != null ? options.maxSpeed : 420;
    const sizeScale = isMobilePerf ? 0.85 : 1;
    const total = Math.max(1, Math.round(count * (reducedMotion ? 0.4 : 1)));
    const gScale = Math.max(burstScale, 0.55);

    for (let i = 0; i < total; i++) {
      const roll = Math.random();
      let kind;
      let w;
      let h;
      if (roll < 0.55) {
        kind = CONFETTI_KIND_RECT;
        w = rand(5, 9);
        h = rand(3, 5);
      } else if (roll < 0.77) {
        kind = CONFETTI_KIND_RIBBON;
        w = rand(2.5, 3.8);
        h = rand(11, 16);
      } else {
        kind = CONFETTI_KIND_GLITTER;
        w = rand(2.5, 4);
        h = rand(2.5, 4);
      }
      const isGlitter = kind === CONFETTI_KIND_GLITTER;
      const angle = baseAngle + rand(-spread * 0.5, spread * 0.5);
      const speed = rand(minSpeed, maxSpeed);
      pushConfetti(
        x, y,
        Math.cos(angle) * speed,
        Math.sin(angle) * speed,
        isGlitter ? rand(60, 95) * gScale : rand(115, 165) * gScale,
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
    if (maxConfetti <= 0) return;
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
    const ultraLow = currentTier === 'ultraLow';
    const rmFactor = (reducedMotion ? 0.56 : 1) * spawnScale;
    const finaleStrobeCopies = maxStrobes <= 0
      ? 0
      : currentTier === 'low'
        ? 1
        : currentTier === 'balanced' || isMobilePerf
          ? 2
          : 3;
    const outerSpec = ARCHETYPES.chrysanthemumShift;
    const magentaSpec = ARCHETYPES.magentaRibbon;
    const coralSpec = ARCHETYPES.coralRibbon;

    addFlash(x, y, FLASH_INDEX.gold, 1.35, {
      opacity: 0.25,
      minRadius: 190,
      maxStartRadius: 240,
      minEndRadius: 380,
      maxEndRadius: 460,
      life: 0.82,
    });
    addSmoke(x, y, SMOKE_INDEX.amber, 1.35, 0.4);

    emitExplosion(x, 1.35, 'chrysanthemumShift', 'gold');
    emitFlashTint('gold');

    const outerIntensity = 1.65;
    const outerCount = Math.max(ultraLow ? 18 : 32, Math.round(randInt(88, 108) * rmFactor));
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
        rand(0.46, 0.72), outerSpec.strobeSet,
        finaleStrobeCopies,
        78, -66, 46,
        2.0, 3.2, 15, 24
      );
    }

    const ribbonCount = Math.max(ultraLow ? 6 : 10, Math.round(randInt(14, 18) * rmFactor));
    const baseAngle = rand(0, Math.PI * 2);
    const layerSpecs = [magentaSpec, coralSpec];
    for (let li = 0; li < 2; li++) {
      const layerSpec = layerSpecs[li];
      const offset = li === 0 ? 0 : Math.PI / ribbonCount;
      const layerIntensity = rand(1.15, 1.35);
      for (let i = 0; i < ribbonCount; i++) {
        const angle = baseAngle + offset + (i / ribbonCount) * Math.PI * 2 + rand(-0.07, 0.07);
        const speed = rand(340, 520) * burstScale * layerIntensity;
        pushParticle(
          x, y,
          Math.cos(angle) * speed,
          Math.sin(angle) * speed - 30 * burstScale,
          160 * burstScale, 0.967, rand(1.55, 2.2),
          rand(2.6, 3.9) * burstScale, 1, randInt(10, 14),
          layerSpec, Math.random() < 0.28, rand(20, 30) * burstScale
        );
      }
    }

    if (maxConfetti > 0) {
      spawnConfettiBurst(x, y, Math.round((isMobilePerf ? 56 : 110) * spawnScale), {
        minSpeed: 90,
        maxSpeed: 380,
      });
    }
  }

  function spawnBurst(x, y, type = 'chrysanthemumShift', intensity = 1.0, options = null) {
    const spec = ARCHETYPES[type] || ARCHETYPES.chrysanthemumShift;
    const countScale = options && options.countScale != null ? options.countScale : 1;
    const soft = Boolean(options && options.soft);
    const ultraLow = currentTier === 'ultraLow';
    const isLowTier = currentTier === 'ultraLow' || currentTier === 'low';
    const rmFactor = (reducedMotion ? 0.55 : 1) * countScale * spawnScale;
    const widthScale = soft ? 0.76 : 1;
    const alphaScale = soft ? 0.76 : 1;
    const strobeCopies = options && options.strobeCopies != null ? options.strobeCopies : 255;
    const strobeLifeMin = soft ? 1.1 : 1.6;
    const strobeLifeMax = soft ? 1.9 : 2.8;
    const strobeSizeMin = soft ? 9 : 13;
    const strobeSizeMax = soft ? 14 : 21;

    addFlash(x, y, spec.flashIdx, intensity, soft ? { opacity: 0.1 * intensity } : null);
    addSmoke(x, y, spec.smokeIdx, intensity, soft ? 0.32 : null);

    emitExplosion(x, intensity, spec.name, spec.tint);
    emitFlashTint(spec.tint);

    
    
    const useMicroBursts = isLowTier && maxMicroBursts > 0 && (type === 'chrysanthemumShift' || type === 'goldBrocade' || type === 'fanBouquet');
    let microBurstCount = 0;
    if (useMicroBursts) {
      microBurstCount = ultraLow ? 4 : 6; 
    }

    if (type === 'magentaRibbon' || type === 'coralRibbon') {
      const count = Math.max(soft ? 8 : ultraLow ? 10 : 14, Math.round(randInt(24, 34) * rmFactor));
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
      const count = Math.max(soft ? 14 : ultraLow ? 18 : 26, Math.round(randInt(54, 74) * rmFactor));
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
          rand(0.46, 0.66), spec.strobeSet, strobeCopies,
          48, -42, 32, strobeLifeMin, strobeLifeMax, strobeSizeMin, strobeSizeMax
        );
      }
      
      if (useMicroBursts) {
        for (let i = 0; i < microBurstCount; i++) {
          const angle = (i / microBurstCount) * Math.PI * 2 + rand(-0.15, 0.15);
          const speed = rand(180, 320) * burstScale * intensity;
          addMicroBurst(x, y, Math.cos(angle) * speed, Math.sin(angle) * speed, intensity, { spec, uvIdx: i % MICRO_BURST_COUNT });
        }
      }
      return;
    }

    if (type === 'goldBrocade') {
      const count = Math.max(soft ? 12 : ultraLow ? 12 : 24, Math.round(randInt(46, 64) * rmFactor));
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
      
      if (useMicroBursts) {
        for (let i = 0; i < microBurstCount; i++) {
          const angle = (i / microBurstCount) * Math.PI * 2 + rand(-0.15, 0.15);
          const speed = rand(160, 280) * burstScale * intensity;
          addMicroBurst(x, y, Math.cos(angle) * speed, Math.sin(angle) * speed - 15 * burstScale, intensity, { spec, uvIdx: i % MICRO_BURST_COUNT });
        }
      }
      return;
    }

    if (type === 'fanBouquet') {
      const fans = reducedMotion || soft ? 2 : randInt(2, 3);
      const perFan = Math.max(soft ? 7 : ultraLow ? 7 : 11, Math.round(randInt(18, 24) * rmFactor));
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
      
      if (useMicroBursts) {
        for (let i = 0; i < microBurstCount; i++) {
          const angle = -Math.PI / 2 + lean + rand(-0.2, 0.2);
          const speed = rand(200, 350) * burstScale * intensity;
          addMicroBurst(x, y, Math.cos(angle) * speed, Math.sin(angle) * speed, intensity, { spec, uvIdx: i % MICRO_BURST_COUNT });
        }
      }
      return;
    }

    if (type === 'crimsonMine') {
      const count = Math.max(soft ? 12 : ultraLow ? 12 : 20, Math.round(randInt(42, 58) * rmFactor));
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
      if (maxStrobes > 0) {
        const pops = reducedMotion || soft ? 2 : randInt(3, 5);
        const strobesPerPop = soft ? 3 : 5;
        for (let i = 0; i < pops; i++) {
          const ang = rand(0, Math.PI * 2);
          const dist = rand(55, 130) * burstScale * intensity;
          schedule(
            fxTimers,
            () => {
              if (hidden || maxStrobes <= 0) return;
              const popX = x + Math.cos(ang) * dist;
              const popY = y + Math.sin(ang) * dist;
              for (let j = 0; j < strobesPerPop; j++) {
                const a2 = rand(0, Math.PI * 2);
                const sp = rand(60, 140) * burstScale;
                pushStrobe(
                  popX, popY, Math.cos(a2) * sp, Math.sin(a2) * sp,
                  55 * burstScale, rand(0.45, 0.85),
                  rand(24, 38), rand(0, Math.PI * 2),
                  rand(soft ? 8 : 11, soft ? 13 : 18) * burstScale,
                  j % 2 === 0 ? GLOW_INDEX.white : GLOW_INDEX.coral
                );
              }
            },
            rand(260, 560)
          );
        }
      }
      return;
    }

    
    const count = Math.max(soft ? 10 : ultraLow ? 12 : 18, Math.round(randInt(32, 46) * rmFactor));
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + rand(-0.08, 0.08);
      const speed = rand(210, 340) * burstScale * intensity;
      pushParticle(
        x, y, Math.cos(angle) * speed, Math.sin(angle) * speed,
        82 * burstScale, 0.962, rand(soft ? 1.15 : 1.4, soft ? 1.7 : 2.1),
        rand(2.0, 3.0) * burstScale * widthScale, alphaScale,
        soft ? randInt(5, 8) : randInt(7, 11), spec,
        Math.random() < (soft ? 0.08 : 0.16), rand(16, 24) * burstScale * widthScale,
        0.55, spec.strobeSet, strobeCopies,
        48, -42, 32, strobeLifeMin, strobeLifeMax, strobeSizeMin, strobeSizeMax
      );
    }
  }

  function launchRocket(targetX, targetY, type, intensity = 1.0, options = null) {
    const hero = Boolean(options && options.hero);
    const burstOpts = options && options.burstOptions ? options.burstOptions : null;
    if (rCount >= MAX_ROCKETS && !hero) {
      spawnBurst(targetX, targetY, type, intensity, burstOpts);
      return;
    }
    const idx = rCount < MAX_ROCKETS ? rCount++ : MAX_ROCKETS - 1;
    const startX = options && options.startX != null
      ? options.startX
      : clamp(targetX + rand(-width * 0.08, width * 0.08), width * 0.05, width * 0.95);
    const startY = options && options.startY != null ? options.startY : height + 16;
    const spec = ARCHETYPES[type] || ARCHETYPES.chrysanthemumShift;

    rStartX[idx] = startX;
    rStartY[idx] = startY;
    rTargetX[idx] = targetX;
    rTargetY[idx] = targetY;
    rx[idx] = startX;
    ry[idx] = startY;
    rCurve[idx] = options && options.curve != null ? options.curve : rand(-45, 45) * burstScale;
    rDuration[idx] = options && options.duration != null ? options.duration : rand(0.46, 0.72);
    rAge[idx] = 0;
    rIntensity[idx] = intensity;
    rTrailAcc[idx] = 0;
    rTypeIdx[idx] = spec.idx;
    rHero[idx] = hero ? 1 : 0;
    rMaxTrail[idx] = Math.min(
      options && options.maxTrail != null ? options.maxTrail : (hero ? 16 : 9),
      MAX_ROCKET_TRAIL
    );
    rTrailHead[idx] = 0;
    rTrailCount[idx] = 0;
    rBurstCountScale[idx] = burstOpts && burstOpts.countScale != null ? burstOpts.countScale : 1;
    rBurstSoft[idx] = burstOpts && burstOpts.soft ? 1 : 0;
    rBurstStrobeCopies[idx] = burstOpts && burstOpts.strobeCopies != null ? burstOpts.strobeCopies : 255;
    pushRocketTrailPoint(idx, startX, startY);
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

  function spawnFinaleBarrage() {
    for (let i = 0; i < 4; i++) {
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
        if ((mode !== 'finale' && mode !== 'celebration') || hidden) return;
        launchRocket(width * 0.28, height * 0.38, 'magentaRibbon', rand(1.08, 1.24), {
          curve: rand(-20, 20) * rocketScale,
          duration: rand(0.52, 0.66),
          hero: false,
          burstOptions: isMobilePerf ? { countScale: 0.82 } : null,
        });
        launchRocket(width * 0.72, height * 0.38, 'coralRibbon', rand(1.08, 1.24), {
          curve: rand(-20, 20) * rocketScale,
          duration: rand(0.52, 0.66),
          hero: false,
          burstOptions: isMobilePerf ? { countScale: 0.82 } : null,
        });
      },
      480
    );
  }

  function spawnCelebrationWave() {
    if (mode !== 'celebration') return;
    if (!hidden) {
      const waveSize = reducedMotion ? 1 : randInt(waveMinShots, waveMaxShots);
      if (!reducedMotion && maxConfetti > 0) {
        spawnConfettiBurst(rand(width * 0.1, width * 0.9), -12, Math.round(10 * spawnScale), {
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
            if (mode !== 'celebration' || hidden) return;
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
            const target = pickWingTarget(isLeft ? 'left' : 'right');
            const list = isLeft ? LEFT_WAVE_TYPES : RIGHT_WAVE_TYPES;
            launchRocket(target.x, target.y, list[randInt(0, list.length - 1)], rand(0.88, 1.25));
          },
          i * (isMobilePerf ? rand(180, 290) : rand(160, 320))
        );
      }
    }
    schedule(
      modeTimers,
      spawnCelebrationWave,
      reducedMotion ? rand(1700, 2500) : rand(waveMinMs, waveMaxMs)
    );
  }

  function startCelebration(fromFinale = false) {
    const startDelay = fromFinale
      ? (isMobilePerf ? 1500 : 1350)
      : (isMobilePerf ? 380 : 220);
    schedule(
      modeTimers,
      () => {
        if (mode !== 'celebration' || hidden) return;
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
        for (let i = 0; i < items.length; i++) {
          const b = items[i];
          if (b.delay === 0) {
            spawnBurst(b.x, b.y, b.type, b.intensity, isMobilePerf ? { countScale: 0.86 } : null);
          } else {
            schedule(
              modeTimers,
              () => {
                if (mode !== 'celebration' || hidden) return;
                spawnBurst(b.x, b.y, b.type, b.intensity, isMobilePerf ? { countScale: 0.86 } : null);
              },
              b.delay
            );
          }
        }
        if (maxConfetti > 0) spawnConfettiCannons(Math.round((isMobilePerf ? 36 : 75) * spawnScale));
        schedule(modeTimers, spawnCelebrationWave, reducedMotion ? 1900 : 2100);
      },
      startDelay
    );
  }

  function applyMode(nextMode) {
    const prevMode = mode;
    mode = nextMode;
    clearTimerSet(modeTimers);
    if (nextMode === 'ambient') {
      clearTimerSet(fxTimers);
      pCount = 0;
      rCount = 0;
      sCount = 0;
      smCount = 0;
      fCount = 0;
      fsCount = 0;
      cCount = 0;
      mbCount = 0;
      pOverwrite = 0;
      sOverwrite = 0;
      smOverwrite = 0;
      fOverwrite = 0;
      cOverwrite = 0;
      fsOverwrite = 0;
      mbOverwrite = 0;
    } else if (nextMode === 'fuse' || nextMode === 'fuse-critical') {
      clearTimerSet(fxTimers);
      cCount = 0;
      cOverwrite = 0;
    } else if (nextMode === 'finale') {
      clearTimerSet(fxTimers);
      fsCount = 0;
      fsOverwrite = 0;
      spawnFinaleBarrage();
    } else if (nextMode === 'celebration') {
      if (prevMode === 'fuse' || prevMode === 'fuse-critical') {
        fsCount = 0;
        fsOverwrite = 0;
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
    const shots = sequence;
    for (let i = 0; i < shots.length; i++) {
      const shot = shots[i];
      schedule(
        fxTimers,
        () => {
          if (hidden) return;
          const x = shot.side === 'left'
            ? (isPortrait ? rand(width * 0.2, width * 0.38) : rand(width * 0.12, width * 0.34))
            : (isPortrait ? rand(width * 0.62, width * 0.8) : rand(width * 0.66, width * 0.88));
          const y = rand(height * shot.yMin, height * shot.yMax);
          spawnBurst(
            x, y, shot.type,
            isMobilePerf ? rand(1.12, 1.38) : rand(1.2, 1.48),
            isMobilePerf ? { countScale: 0.86 } : null
          );
        },
        i * (isMobilePerf ? 200 : 130)
      );
    }
    if (maxConfetti > 0) spawnConfettiCannons(Math.round((isMobilePerf ? 36 : 75) * spawnScale));
  }

  function spawnPointerBurst(x, y) {
    if (mode !== 'celebration') return;
    const type = POINTER_BURST_POOL[randInt(0, POINTER_BURST_POOL.length - 1)];
    spawnBurst(x, y, type, rand(0.95, 1.18));
    if (maxConfetti > 0) {
      spawnConfettiBurst(x, y, Math.round(20 * spawnScale), { minSpeed: 60, maxSpeed: 220 });
    }
  }

  
  function removeParticle(i) {
    const last = pCount - 1;
    if (i < last) {
      px[i] = px[last]; py[i] = py[last];
      pvx[i] = pvx[last]; pvy[i] = pvy[last];
      pGrav[i] = pGrav[last]; pDrag[i] = pDrag[last];
      pDragIdx[i] = pDragIdx[last];
      pLife[i] = pLife[last]; pAge[i] = pAge[last];
      pHeadW[i] = pHeadW[last]; pAlphaScale[i] = pAlphaScale[last];
      pGlintSize[i] = pGlintSize[last]; pShiftAt[i] = pShiftAt[last];
      pStrobeVx[i] = pStrobeVx[last];
      pStrobeVyMin[i] = pStrobeVyMin[last];
      pStrobeVyMax[i] = pStrobeVyMax[last];
      pStrobeLifeMin[i] = pStrobeLifeMin[last];
      pStrobeLifeMax[i] = pStrobeLifeMax[last];
      pStrobeSizeMin[i] = pStrobeSizeMin[last];
      pStrobeSizeMax[i] = pStrobeSizeMax[last];
      pTrailAcc[i] = pTrailAcc[last];
      pAlpha[i] = pAlpha[last]; pT[i] = pT[last];
      pHistLen[i] = pHistLen[last];
      pHHead[i] = pHHead[last];
      pHCount[i] = pHCount[last];
      pArchIdx[i] = pArchIdx[last];
      pGlowIdx[i] = pGlowIdx[last];
      pHasGlint[i] = pHasGlint[last];
      pShifted[i] = pShifted[last];
      pStrobeCopies[i] = pStrobeCopies[last];
      pStrobeSet[i] = pStrobeSet[last];

      
      const tmpRow = pHistRow[i];
      pHistRow[i] = pHistRow[last];
      pHistRow[last] = tmpRow;
    }
    pCount = last;
  }

  function removeRocket(i) {
    const last = rCount - 1;
    if (i < last) {
      rStartX[i] = rStartX[last]; rStartY[i] = rStartY[last];
      rTargetX[i] = rTargetX[last]; rTargetY[i] = rTargetY[last];
      rx[i] = rx[last]; ry[i] = ry[last];
      rCurve[i] = rCurve[last]; rDuration[i] = rDuration[last];
      rAge[i] = rAge[last]; rIntensity[i] = rIntensity[last];
      rTrailAcc[i] = rTrailAcc[last];
      rBurstCountScale[i] = rBurstCountScale[last];
      rTypeIdx[i] = rTypeIdx[last];
      rHero[i] = rHero[last];
      rMaxTrail[i] = rMaxTrail[last];
      rTrailHead[i] = rTrailHead[last];
      rTrailCount[i] = rTrailCount[last];
      rBurstSoft[i] = rBurstSoft[last];
      rBurstStrobeCopies[i] = rBurstStrobeCopies[last];

      const tmpRow = rTrailRow[i];
      rTrailRow[i] = rTrailRow[last];
      rTrailRow[last] = tmpRow;
    }
    rCount = last;
  }

  function removeStrobe(i) {
    const last = sCount - 1;
    if (i < last) {
      sx[i] = sx[last]; sy[i] = sy[last];
      svx[i] = svx[last]; svy[i] = svy[last];
      sGrav[i] = sGrav[last]; sLife[i] = sLife[last];
      sAge[i] = sAge[last]; sFreq[i] = sFreq[last];
      sPhase[i] = sPhase[last]; sSize[i] = sSize[last];
      sGlowIdx[i] = sGlowIdx[last];
    }
    sCount = last;
  }

  function removeSmoke(i) {
    const last = smCount - 1;
    if (i < last) {
      smx[i] = smx[last]; smy[i] = smy[last];
      smvx[i] = smvx[last]; smvy[i] = smvy[last];
      smSize[i] = smSize[last]; smGrow[i] = smGrow[last];
      smMaxAlpha[i] = smMaxAlpha[last]; smLife[i] = smLife[last];
      smAge[i] = smAge[last]; smKeyIdx[i] = smKeyIdx[last];
    }
    smCount = last;
  }

  function removeFlash(i) {
    const last = fCount - 1;
    if (i < last) {
      fx[i] = fx[last]; fy[i] = fy[last];
      fRadius[i] = fRadius[last]; fMaxRadius[i] = fMaxRadius[last];
      fOpacity[i] = fOpacity[last]; fLife[i] = fLife[last];
      fAge[i] = fAge[last]; fKeyIdx[i] = fKeyIdx[last];
    }
    fCount = last;
  }

  function removeConfetti(i) {
    const last = cCount - 1;
    if (i < last) {
      cx[i] = cx[last]; cy[i] = cy[last];
      cvx[i] = cvx[last]; cvy[i] = cvy[last];
      cGrav[i] = cGrav[last]; cAngle[i] = cAngle[last];
      cSpin[i] = cSpin[last]; cSwayFreq[i] = cSwayFreq[last];
      cSwayAmp[i] = cSwayAmp[last]; cFlipFreq[i] = cFlipFreq[last];
      cPhase[i] = cPhase[last]; cLife[i] = cLife[last];
      cAge[i] = cAge[last]; cw[i] = cw[last];
      ch[i] = ch[last]; cKind[i] = cKind[last];
      cColorIdx[i] = cColorIdx[last];
    }
    cCount = last;
  }

  function removeFuseSpark(i) {
    const last = fsCount - 1;
    if (i < last) {
      fsx[i] = fsx[last]; fsy[i] = fsy[last];
      fsPrevX[i] = fsPrevX[last]; fsPrevY[i] = fsPrevY[last];
      fsvx[i] = fsvx[last]; fsvy[i] = fsvy[last];
      fsGrav[i] = fsGrav[last]; fsAge[i] = fsAge[last];
      fsLife[i] = fsLife[last]; fsSize[i] = fsSize[last];
      fsCornerIdx[i] = fsCornerIdx[last];
      fsGlowIdx[i] = fsGlowIdx[last];
      fsIsMix[i] = fsIsMix[last];
    }
    fsCount = last;
  }

  function removeMicroBurst(i) {
    const last = mbCount - 1;
    if (i < last) {
      mbx[i] = mbx[last]; mby[i] = mby[last];
      mbvx[i] = mbvx[last]; mbvy[i] = mbvy[last];
      mbGrav[i] = mbGrav[last]; mbDrag[i] = mbDrag[last];
      mbLife[i] = mbLife[last]; mbAge[i] = mbAge[last];
      mbSize[i] = mbSize[last];
      mbAlpha[i] = mbAlpha[last];
      mbBaseAlpha[i] = mbBaseAlpha[last];
      mbUVIdx[i] = mbUVIdx[last];
    }
    mbCount = last;
  }

  function update(dt, nowMs = clockNow()) {
    cornerPosesValid = false;
    if (hidden) return;

    
    for (let i = rCount - 1; i >= 0; i--) {
      rAge[i] += dt;
      const t = clamp(rAge[i] / rDuration[i], 0, 1);
      const inv = 1 - t;
      const eased = 1 - inv * inv * inv; 
      const prevX = rx[i];
      const prevY = ry[i];
      rx[i] = rStartX[i] + (rTargetX[i] - rStartX[i]) * eased + Math.sin(t * Math.PI) * rCurve[i];
      ry[i] = rStartY[i] + (rTargetY[i] - rStartY[i]) * eased;
      rTrailAcc[i] += dt;
      if (rTrailAcc[i] >= TRAIL_SAMPLE_INTERVAL) {
        pushRocketTrailPoint(i, prevX, prevY);
        rTrailAcc[i] = rTrailAcc[i] % TRAIL_SAMPLE_INTERVAL;
      }
      if (t >= 1) {
        const tx = rTargetX[i];
        const ty = rTargetY[i];
        const hero = rHero[i] === 1;
        const typeName = ARCHETYPE_LIST[rTypeIdx[i]]?.name || 'chrysanthemumShift';
        const intensity = rIntensity[i];
        const bScale = rBurstCountScale[i];
        const bSoft = rBurstSoft[i] === 1;
        const bStrobe = rBurstStrobeCopies[i];
        removeRocket(i);
        if (hero) {
          spawnGrandFinaleBurst(tx, ty);
          callbacks.onHeroBurst?.();
        } else {
          const burstOpts = (bScale !== 1 || bSoft || bStrobe !== 255)
            ? {
                countScale: bScale,
                soft: bSoft,
                strobeCopies: bStrobe === 255 ? undefined : bStrobe,
              }
            : null;
          spawnBurst(tx, ty, typeName, intensity, burstOpts);
        }
      }
    }

    
    const dt60 = dt * 60;
    const dragStrobe = Math.pow(0.94, dt60);
    const dragConfetti = Math.pow(0.978, dt60);
    const dragFuse = Math.pow(0.96, dt60);
    for (let k = 0; k < DRAG_VALUES.length; k++) {
      frameDrags[k] = Math.pow(DRAG_VALUES[k], dt60);
    }

    
    for (let i = pCount - 1; i >= 0; i--) {
      pAge[i] += dt;
      const dragIdx = pDragIdx[i];
      const drag = dragIdx < DRAG_FALLBACK_IDX ? frameDrags[dragIdx] : Math.pow(pDrag[i], dt60);

      pvx[i] *= drag;
      pvy[i] = pvy[i] * drag + pGrav[i] * dt;
      px[i] += pvx[i] * dt;
      py[i] += pvy[i] * dt;
      pTrailAcc[i] += dt;
      if (pTrailAcc[i] >= TRAIL_SAMPLE_INTERVAL) {
        pushParticleRingPoint(i, px[i], py[i]);
        pTrailAcc[i] = pTrailAcc[i] % TRAIL_SAMPLE_INTERVAL;
      }

      const shiftAt = pShiftAt[i];
      if (shiftAt > 0 && pShifted[i] === 0 && pAge[i] >= shiftAt && pStrobeSet[i] > 0) {
        pShifted[i] = 1;
        if (maxStrobes > 0) {
          const set = STROBE_GLOW_SETS[pStrobeSet[i]];
          const rawCopies = pStrobeCopies[i];
          const copies = rawCopies === 255
            ? (reducedMotion ? 1 : 2)
            : rawCopies === 0
              ? 0
              : (reducedMotion ? 1 : rawCopies);
          if (set && copies > 0) {
            const gIdx = set[randInt(0, set.length - 1)];
            const svxRange = pStrobeVx[i];
            const svyMin = pStrobeVyMin[i];
            const svyMax = pStrobeVyMax[i];
            const sLifeMin = pStrobeLifeMin[i];
            const sLifeMax = pStrobeLifeMax[i];
            const sSizeMin = pStrobeSizeMin[i];
            const sSizeMax = pStrobeSizeMax[i];
            for (let k = 0; k < copies; k++) {
              pushStrobe(
                px[i], py[i],
                pvx[i] * 0.28 + rand(-svxRange, svxRange) * burstScale,
                pvy[i] * 0.28 + rand(svyMin, svyMax) * burstScale,
                34 * burstScale, rand(sLifeMin, sLifeMax),
                rand(9, 18), rand(0, Math.PI * 2),
                rand(sSizeMin, sSizeMax) * burstScale, gIdx
              );
            }
          }
        }
      }

      if (pAge[i] >= pLife[i]) {
        removeParticle(i);
      }
    }

    
    for (let i = sCount - 1; i >= 0; i--) {
      sAge[i] += dt;
      svx[i] *= dragStrobe;
      svy[i] = svy[i] * dragStrobe + sGrav[i] * dt;
      sx[i] += svx[i] * dt;
      sy[i] += svy[i] * dt;
      if (sAge[i] >= sLife[i]) removeStrobe(i);
    }

    
    for (let i = smCount - 1; i >= 0; i--) {
      smAge[i] += dt;
      smx[i] += smvx[i] * dt;
      smy[i] += smvy[i] * dt;
      smSize[i] += smGrow[i] * dt;
      if (smAge[i] >= smLife[i]) removeSmoke(i);
    }

    
    for (let i = fCount - 1; i >= 0; i--) {
      fAge[i] += dt;
      fRadius[i] += (fMaxRadius[i] - fRadius[i]) * Math.min(1, dt * 3.5);
      if (fAge[i] >= fLife[i]) removeFlash(i);
    }

    
    for (let i = cCount - 1; i >= 0; i--) {
      cAge[i] += dt;
      cvx[i] *= dragConfetti;
      cvy[i] = cvy[i] * dragConfetti + cGrav[i] * dt;
      cx[i] += (cvx[i] + Math.sin(cAge[i] * cSwayFreq[i] + cPhase[i]) * cSwayAmp[i]) * dt;
      cy[i] += cvy[i] * dt;
      cAngle[i] += cSpin[i] * dt;
      if (cAge[i] >= cLife[i] || cy[i] > height + 30) removeConfetti(i);
    }

    
    if (mode === 'fuse' || mode === 'fuse-critical') {
      const isCritical = mode === 'fuse-critical';
      updateCornerPoses(getFuseBurn(isCritical, nowMs));

      const spawnRate = isCritical ? (reducedMotion ? 10 : 28) : (reducedMotion ? 6 : 14);
      const maxSparksPerCorner = Math.floor(maxFuseSparks / 4);
      sparkCounts[0] = 0; sparkCounts[1] = 0; sparkCounts[2] = 0; sparkCounts[3] = 0;
      for (let i = 0; i < fsCount; i++) {
        sparkCounts[fsCornerIdx[i]]++;
      }

      for (let ci = 0; ci < 4; ci++) {
        const c = cornerConfigs[ci];
        const pose = cornerPoses[ci];
        const rate = spawnRate * dt;
        const count = Math.floor(rate) + (Math.random() < rate % 1 ? 1 : 0);
        if (maxFuseSparks > 0 && maxSparksPerCorner > 0) {
          for (let s = 0; s < count && sparkCounts[ci] < maxSparksPerCorner; s++) {
            const sparkAngle = pose.angle + Math.PI + rand(-1.15, 1.15);
            const speed = rand(isCritical ? 65 : 45, isCritical ? 185 : 130) * rocketScale;
            const life = rand(isCritical ? 0.12 : 0.16, isCritical ? 0.28 : 0.36);
            const isMix = Math.random() < 0.6 ? 0 : 1;
            const vx = Math.cos(sparkAngle) * speed;
            const vy = Math.sin(sparkAngle) * speed - 10 * rocketScale;
            const grav = (isCritical ? 150 : 120) * rocketScale;
            const sz = rand(1.5, 3) * rocketScale;

            let idx;
            if (fsCount < maxFuseSparks) {
              idx = fsCount++;
            } else {
              idx = fsOverwrite % maxFuseSparks;
              fsOverwrite++;
            }
            fsCornerIdx[idx] = ci;
            fsx[idx] = pose.tipX; fsy[idx] = pose.tipY;
            fsPrevX[idx] = pose.tipX; fsPrevY[idx] = pose.tipY;
            fsvx[idx] = vx; fsvy[idx] = vy;
            fsGrav[idx] = grav;
            fsAge[idx] = 0; fsLife[idx] = life;
            fsGlowIdx[idx] = c.glowIdx;
            fsSize[idx] = sz;
            fsIsMix[idx] = isMix;
            sparkCounts[ci]++;
          }
        }

        const smokeInterval = isCritical ? 750 : 1250;
        if (maxSmokes > 0 && nowMs - lastSmokeByCorner[ci] > smokeInterval && smCount < maxSmokes) {
          lastSmokeByCorner[ci] = nowMs;
          const idx = smCount++;
          smx[idx] = pose.tipX; smy[idx] = pose.tipY;
          smvx[idx] = rand(-8, 8) * rocketScale;
          smvy[idx] = rand(-18, -8) * rocketScale;
          smSize[idx] = rand(65, 110) * rocketScale;
          smGrow[idx] = rand(20, 35) * rocketScale;
          smMaxAlpha[idx] = rand(0.18, 0.28);
          smLife[idx] = rand(1.6, 2.4);
          smAge[idx] = 0;
          smKeyIdx[idx] = c.smokeIdx;
        }
      }

      for (let i = fsCount - 1; i >= 0; i--) {
        fsAge[i] += dt;
        fsvx[i] *= dragFuse;
        fsvy[i] = fsvy[i] * dragFuse + fsGrav[i] * dt;
        fsPrevX[i] = fsx[i];
        fsPrevY[i] = fsy[i];
        fsx[i] += fsvx[i] * dt;
        fsy[i] += fsvy[i] * dt;
        if (fsAge[i] >= fsLife[i]) removeFuseSpark(i);
      }
    }

    
    for (let i = mbCount - 1; i >= 0; i--) {
      mbAge[i] += dt;
      const mbDragFrame = Math.pow(mbDrag[i], dt60);
      mbvx[i] *= mbDragFrame;
      mbvy[i] = mbvy[i] * mbDragFrame + mbGrav[i] * dt;
      mbx[i] += mbvx[i] * dt;
      mby[i] += mbvy[i] * dt;
      if (mbAge[i] >= mbLife[i]) {
        removeMicroBurst(i);
        continue;
      }
      
      const inv = 1 - mbAge[i] / mbLife[i];
      mbAlpha[i] = mbBaseAlpha[i] * inv * inv;
    }
  }

  function isIdleAmbient() {
    return (
      mode === 'ambient' &&
      rCount === 0 &&
      pCount === 0 &&
      sCount === 0 &&
      smCount === 0 &&
      fCount === 0 &&
      fsCount === 0 &&
      cCount === 0 &&
      mbCount === 0
    );
  }

  function getStats() {
    statsOut.particles = pCount;
    statsOut.strobes = sCount;
    statsOut.smokes = smCount;
    statsOut.flashes = fCount;
    statsOut.confetti = cCount;
    statsOut.rockets = rCount;
    statsOut.fuseSparks = fsCount;
    statsOut.microBursts = mbCount;
    return statsOut;
  }

  function destroy() {
    destroyed = true;
    clearTimerSet(modeTimers);
    clearTimerSet(fxTimers);
  }

  return {
    
    resize,
    applyTierConfig,
    applyMode,
    triggerSalvo,
    spawnPointerBurst,
    spawnBurst,
    update,
    updateCornerPoses,
    getFuseBurn,
    isIdleAmbient,
    isLowTier,
    isSimplifiedTier,
    getStats,
    destroy,
    setTargetMs(ms) { targetMs = ms; },
    setReducedMotion(v) { reducedMotion = Boolean(v); },
    setHidden(v) { hidden = Boolean(v); },
    
    setRelief(level) {
      reliefLevel = clamp(level | 0, 0, 2);
    },
    setCallbacks(next) { callbacks = { ...callbacks, ...next }; },

    
    get width() { return width; },
    get height() { return height; },
    get isNarrow() { return isNarrow; },
    get isPortrait() { return isPortrait; },
    get isShort() { return isShort; },
    get isMobilePerf() { return isMobilePerf; },
    get rocketScale() { return rocketScale; },
    get burstScale() { return burstScale; },
    get mode() { return mode; },
    get currentTier() { return currentTier; },
    get currentBackend() { return currentBackend; },
    get maxGlints() { return maxGlints; },
    get glowMult() { return glowMult; },
    get cornerConfigs() { return cornerConfigs; },
    get cornerPoses() { return cornerPoses; },
    get cornerPosesValid() { return cornerPosesValid; },

    get pCount() { return pCount; },
    get sCount() { return sCount; },
    get smCount() { return smCount; },
    get fCount() { return fCount; },
    get cCount() { return cCount; },
    get rCount() { return rCount; },
    get fsCount() { return fsCount; },
    get mbCount() { return mbCount; },

    
    px, py, pDrag, pHeadW, pAlphaScale, pGlintSize, pLife, pAge, pAlpha, pT,
    pHistRow, hx, hy, pHistLen, pHHead, pHCount, pArchIdx, pGlowIdx, pHasGlint,
    sx, sy, sLife, sAge, sFreq, sPhase, sSize, sGlowIdx,
    smx, smy, smSize, smMaxAlpha, smLife, smAge, smKeyIdx,
    fx, fy, fRadius, fOpacity, fLife, fAge, fKeyIdx,
    cx, cy, cAngle, cFlipFreq, cPhase, cLife, cAge, cw, ch, cKind, cColorIdx,
    rx, ry, rHero, rMaxTrail, rTrailHead, rTrailCount, rTrailRow, rTrailX, rTrailY,
    fsx, fsy, fsPrevX, fsPrevY, fsAge, fsLife, fsSize, fsGlowIdx, fsIsMix,
    mbx, mby, mbvx, mbvy, mbGrav, mbDrag, mbLife, mbAge, mbSize, mbAlpha, mbBaseAlpha, mbUVIdx,
  };
}
