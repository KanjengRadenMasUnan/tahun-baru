


export const TIER_ORDER = ['ultraLow', 'low', 'balanced', 'high', 'ultra'];

export const TIER_CONFIG = {
  ultraLow: {
    resScale: 0.85,
    maxParticles: 80,
    maxStrobes: 0,
    maxSmokes: 0,
    maxFlashes: 3,
    maxConfetti: 20,
    maxFuseSparks: 20,
    maxGlints: 8,
    maxMicroBursts: 12,
    spawnScale: 0.30,
    glowMult: 4.2,
    waveMinMs: 1900,
    waveMaxMs: 2500,
    waveMinShots: 1,
    waveMaxShots: 1,
    capTo60OnHighHzMobile: true,
  },
  low: {
    resScale: 0.85,
    maxParticles: 150,
    maxStrobes: 30,
    maxSmokes: 2,
    maxFlashes: 3,
    maxConfetti: 40,
    maxFuseSparks: 40,
    maxGlints: 16,
    maxMicroBursts: 20,
    spawnScale: 0.40,
    glowMult: 4.5,
    waveMinMs: 1450,
    waveMaxMs: 1950,
    waveMinShots: 1,
    waveMaxShots: 2,
    capTo60OnHighHzMobile: true,
  },
  balanced: {
    resScale: 1.0,
    maxParticles: 500,
    maxStrobes: 250,
    maxSmokes: 8,
    maxFlashes: 8,
    maxConfetti: 160,
    maxFuseSparks: 100,
    maxGlints: 28,
    maxMicroBursts: 28,
    spawnScale: 0.65,
    glowMult: 4.8,
    waveMinMs: 1000,
    waveMaxMs: 1400,
    waveMinShots: 2,
    waveMaxShots: 3,
    capTo60OnHighHzMobile: true,
  },
  high: {
    resScale: 1.0,
    maxParticles: 1350,
    maxStrobes: 800,
    maxSmokes: 20,
    maxFlashes: 14,
    maxConfetti: 380,
    maxFuseSparks: 220,
    maxGlints: 64,
    maxMicroBursts: 0,
    spawnScale: 1.0,
    glowMult: 5.8,
    waveMinMs: 750,
    waveMaxMs: 1150,
    waveMinShots: 3,
    waveMaxShots: 4,
    capTo60OnHighHzMobile: false,
  },
  ultra: {
    resScale: 1.0,
    maxParticles: 1800,
    maxStrobes: 1050,
    maxSmokes: 24,
    maxFlashes: 16,
    maxConfetti: 480,
    maxFuseSparks: 260,
    maxGlints: 80,
    maxMicroBursts: 0,
    spawnScale: 1.15,
    glowMult: 6.2,
    waveMinMs: 650,
    waveMaxMs: 1000,
    waveMinShots: 3,
    waveMaxShots: 4,
    capTo60OnHighHzMobile: false,
  },
};

export const WEBGL_TIER_CONFIG = {
  ultraLow: {
    resScale: 1.0,
    dprCap: 1.0,
    maxParticles: 200,
    maxStrobes: 40,
    maxSmokes: 2,
    maxFlashes: 3,
    maxConfetti: 50,
    maxFuseSparks: 30,
    maxGlints: 12,
    maxMicroBursts: 16,
    spawnScale: 0.35,
    glowMult: 4.4,
    waveMinMs: 1450,
    waveMaxMs: 1950,
    waveMinShots: 1,
    waveMaxShots: 2,
    capTo60OnHighHzMobile: true,
  },
  low: {
    resScale: 1.0,
    dprCap: 1.25,
    maxParticles: 350,
    maxStrobes: 100,
    maxSmokes: 4,
    maxFlashes: 3,
    maxConfetti: 80,
    maxFuseSparks: 50,
    maxGlints: 20,
    maxMicroBursts: 24,
    spawnScale: 0.50,
    glowMult: 4.8,
    waveMinMs: 1150,
    waveMaxMs: 1600,
    waveMinShots: 2,
    waveMaxShots: 3,
    capTo60OnHighHzMobile: true,
  },
  balanced: {
    resScale: 1.0,
    dprCap: 1.5,
    dprCapMobile: 1.5,
    dprCapDesktop: 1.75,
    maxParticles: 800,
    maxStrobes: 350,
    maxSmokes: 10,
    maxFlashes: 10,
    maxConfetti: 200,
    maxFuseSparks: 100,
    maxGlints: 40,
    maxMicroBursts: 32,
    spawnScale: 0.75,
    glowMult: 5.0,
    waveMinMs: 900,
    waveMaxMs: 1300,
    waveMinShots: 2,
    waveMaxShots: 3,
    capTo60OnHighHzMobile: true,
  },
  high: {
    resScale: 1.0,
    dprCap: 2.0,
    maxParticles: 1800,
    maxStrobes: 900,
    maxSmokes: 20,
    maxFlashes: 14,
    maxConfetti: 420,
    maxFuseSparks: 220,
    maxGlints: 72,
    maxMicroBursts: 0,
    spawnScale: 1.05,
    glowMult: 5.8,
    waveMinMs: 720,
    waveMaxMs: 1100,
    waveMinShots: 3,
    waveMaxShots: 4,
    capTo60OnHighHzMobile: false,
  },
  ultra: {
    resScale: 1.0,
    dprCap: 2.0,
    maxParticles: 2600,
    maxStrobes: 1300,
    maxSmokes: 26,
    maxFlashes: 16,
    maxConfetti: 560,
    maxFuseSparks: 260,
    maxGlints: 96,
    maxMicroBursts: 0,
    spawnScale: 1.25,
    glowMult: 6.2,
    waveMinMs: 600,
    waveMaxMs: 950,
    waveMinShots: 3,
    waveMaxShots: 4,
    capTo60OnHighHzMobile: false,
  },
};

const SOFTWARE_GPU_PATTERNS = [
  'swiftshader',
  'llvmpipe',
  'softpipe',
  'software',
];

const LEGACY_GPU_PATTERNS = [
  ...SOFTWARE_GPU_PATTERNS,
  'mali-4',
  'mali-t',
  'powervr',
  'adreno 30',
  'adreno 40',
  'adreno 50',
  'adreno 51',
];

const STRONG_GPU_PATTERNS = [
  'radeon rx',
  'rtx',
  'gtx',
  'geforce',
  'intel(r) arc',
  'intel arc',
  'arc(',
  'apple m1',
  'apple m2',
  'apple m3',
  'apple m4',
  'metal',
];

function isFiniteNumber(value) {
  return typeof value === 'number' && Number.isFinite(value);
}

function allFiniteNumbers(values) {
  return values.every(isFiniteNumber);
}

let webglProbeCache = null;

function probeWebGLRenderer() {
  if (typeof document === 'undefined' || !document) {
    return { available: false, renderer: '' };
  }
  if (webglProbeCache) return webglProbeCache;
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 1;
    canvas.height = 1;
    const gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
    if (!gl) {
      webglProbeCache = { available: false, renderer: '' };
      return webglProbeCache;
    }

    let renderer = '';
    try {
      const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
      const rawRenderer = debugInfo ? gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) : '';
      renderer = String(rawRenderer || '').toLowerCase();
    } catch {
      renderer = '';
    } finally {
      try {
        const loseContextExt = gl.getExtension('WEBGL_lose_context');
        if (loseContextExt) loseContextExt.loseContext();
      } catch {
        
      }
    }
    webglProbeCache = { available: true, renderer };
    return webglProbeCache;
  } catch {
    webglProbeCache = { available: false, renderer: '' };
    return webglProbeCache;
  }
}

export function getTierConfig(tierKey, backend = 'canvas2d') {
  const table = backend === 'webgl' ? WEBGL_TIER_CONFIG : TIER_CONFIG;
  return table[tierKey] || table.balanced;
}

export function getTierDprCap(tierKey, backend = 'canvas2d', isMobilePerf = false) {
  if (backend !== 'webgl') {
    return isMobilePerf ? 1.0 : 2.0;
  }
  const cfg = getTierConfig(tierKey, 'webgl');
  if (isMobilePerf && isFiniteNumber(cfg.dprCapMobile)) return cfg.dprCapMobile;
  if (!isMobilePerf && isFiniteNumber(cfg.dprCapDesktop)) return cfg.dprCapDesktop;
  return isFiniteNumber(cfg.dprCap) ? cfg.dprCap : (isMobilePerf ? 1.0 : 2.0);
}

export function shouldPreferWebGL(isMobilePerf) {
  void isMobilePerf;
  const { available, renderer } = probeWebGLRenderer();
  if (!available) return false;
  if (renderer && SOFTWARE_GPU_PATTERNS.some((pattern) => renderer.includes(pattern))) {
    return false;
  }
  return true;
}

export function getHardwareSignals(isMobilePerf) {
  const mobile = Boolean(isMobilePerf);
  let mem = mobile ? 4 : 8;
  let cores = mobile ? 4 : 8;
  let saveData = false;

  if (typeof navigator !== 'undefined' && navigator) {
    if (isFiniteNumber(navigator.deviceMemory)) mem = navigator.deviceMemory;
    if (isFiniteNumber(navigator.hardwareConcurrency)) cores = navigator.hardwareConcurrency;
    saveData = navigator.connection?.saveData === true;
  }

  let gpuClass = 'unknown';
  const { available, renderer } = probeWebGLRenderer();
  if (available && renderer) {
    if (LEGACY_GPU_PATTERNS.some((pattern) => renderer.includes(pattern))) {
      gpuClass = 'softwareOrLegacy';
    } else if (!mobile && STRONG_GPU_PATTERNS.some((pattern) => renderer.includes(pattern))) {
      gpuClass = 'strong';
    }
  }

  return { mem, cores, saveData, gpuClass };
}

function resolveGoldSourceRect(spriteAtlas, goldUV) {
  const atlasW = isFiniteNumber(spriteAtlas.width)
    ? spriteAtlas.width
    : isFiniteNumber(spriteAtlas.naturalWidth)
      ? spriteAtlas.naturalWidth
      : NaN;
  const atlasH = isFiniteNumber(spriteAtlas.height)
    ? spriteAtlas.height
    : isFiniteNumber(spriteAtlas.naturalHeight)
      ? spriteAtlas.naturalHeight
      : NaN;
  if (!isFiniteNumber(atlasW) || !isFiniteNumber(atlasH) || atlasW <= 0 || atlasH <= 0) {
    return null;
  }

  const fullRect = { sx: 0, sy: 0, sw: atlasW, sh: atlasH };
  let sx = NaN;
  let sy = NaN;
  let sw = NaN;
  let sh = NaN;

  if (Array.isArray(goldUV)) {
    if (goldUV.length >= 4 && allFiniteNumbers(goldUV.slice(0, 4))) {
      sx = goldUV[0];
      sy = goldUV[1];
      sw = goldUV[2];
      sh = goldUV[3];
    }
  } else if (goldUV && typeof goldUV === 'object') {
    const { u0, v0, u1, v1, u, v, w, h, x, y } = goldUV;
    if (allFiniteNumbers([u0, v0, u1, v1])) {
      sx = Math.min(u0, u1) * atlasW;
      sy = Math.min(v0, v1) * atlasH;
      sw = Math.abs(u1 - u0) * atlasW;
      sh = Math.abs(v1 - v0) * atlasH;
    } else if (allFiniteNumbers([u, v, w, h])) {
      if (Math.abs(u) <= 1 && Math.abs(v) <= 1 && Math.abs(w) <= 1 && Math.abs(h) <= 1) {
        sx = u * atlasW;
        sy = v * atlasH;
        sw = w * atlasW;
        sh = h * atlasH;
      } else {
        sx = u;
        sy = v;
        sw = w;
        sh = h;
      }
    } else if (allFiniteNumbers([x, y, w, h])) {
      sx = x;
      sy = y;
      sw = w;
      sh = h;
    } else if (allFiniteNumbers([goldUV.sx, goldUV.sy, goldUV.sw, goldUV.sh])) {
      sx = goldUV.sx;
      sy = goldUV.sy;
      sw = goldUV.sw;
      sh = goldUV.sh;
    }
  }

  if (!allFiniteNumbers([sx, sy, sw, sh])) return fullRect;
  sw = Math.abs(sw);
  sh = Math.abs(sh);
  if (sw <= 0 || sh <= 0) return fullRect;
  sx = Math.max(0, Math.min(sx, atlasW - 1));
  sy = Math.max(0, Math.min(sy, atlasH - 1));
  sw = Math.min(sw, atlasW - sx);
  sh = Math.min(sh, atlasH - sy);
  if (sw <= 0 || sh <= 0) return fullRect;
  return { sx, sy, sw, sh };
}

export function runMicroBenchmark(spriteAtlas, goldUV) {
  if (
    typeof document === 'undefined' ||
    !document ||
    !spriteAtlas ||
    !goldUV ||
    typeof performance === 'undefined' ||
    !performance ||
    typeof performance.now !== 'function'
  ) {
    return null;
  }

  try {
    const rect = resolveGoldSourceRect(spriteAtlas, goldUV);
    if (!rect) return null;
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    const start = performance.now();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.5;
    for (let i = 0; i < 160; i++) {
      const dx = (i * 37) % 196;
      const dy = (i * 53) % 196;
      ctx.drawImage(spriteAtlas, rect.sx, rect.sy, rect.sw, rect.sh, dx, dy, 60, 60);
    }
    
    ctx.getImageData(0, 0, 1, 1);
    const elapsed = performance.now() - start;
    return isFiniteNumber(elapsed) ? elapsed : null;
  } catch {
    return null;
  }
}

export function estimateInitialTier(isMobilePerf) {
  const mobile = Boolean(isMobilePerf);
  const { mem, cores, gpuClass } = getHardwareSignals(mobile);
  
  if (gpuClass === 'softwareOrLegacy' && mobile) return 'ultraLow';
  if (mobile && mem <= 2) return 'ultraLow';
  if (mobile && mem <= 4) return 'low';
  if (mobile || mem <= 3 || cores <= 2) return 'balanced';
  if (gpuClass === 'strong' && mem >= 8 && cores >= 6) return 'ultra';
  return 'high';
}

export function detectInitialTier(isMobilePerf, spriteAtlas, goldUV, backend = 'canvas2d') {
  const mobile = Boolean(isMobilePerf);
  const tier = estimateInitialTier(mobile);
  
  
  if (backend === 'webgl') {
    return tier;
  }
  const benchMs = runMicroBenchmark(spriteAtlas, goldUV);
  if (isFiniteNumber(benchMs)) {
    if (benchMs > 32) return 'ultraLow';
    if (benchMs > 18) {
      const index = Math.max(0, TIER_ORDER.indexOf(tier) - 1);
      return TIER_ORDER[index];
    }
    if (tier === 'high' && !mobile && benchMs < 3.5) {
      const { mem, cores } = getHardwareSignals(mobile);
      if (mem >= 8 && cores >= 6) return 'ultra';
    }
  }
  return tier;
}

export function getGovernorBudgets(detectedHz, tierKey, isMobilePerf, backend = 'canvas2d') {
  const config = getTierConfig(tierKey, backend);
  const hz = isFiniteNumber(detectedHz) ? detectedHz : 60;
  const capped = Boolean(isMobilePerf) && hz > 70 && config.capTo60OnHighHzMobile === true;

  
  const targetFps = (tierKey === 'ultraLow' || tierKey === 'low') ? 30
    : tierKey === 'balanced' ? 45 : 60;
  const targetIntervalMs = 1000 / targetFps;

  let framePacingMs;
  let effectiveIntervalMs;
  if (capped) {
    framePacingMs = 14.5;
    effectiveIntervalMs = hz >= 110 ? 16.67 : hz >= 80 ? 22.22 : 16.67;
  } else {
    framePacingMs = 0;
    effectiveIntervalMs = hz >= 110 ? 8.33 : hz >= 80 ? 11.11 : 16.67;
  }
  
    upWorkMs = Number(Math.max(2.5, upWorkMs - 0.5).toFixed(2));
  }

  return { framePacingMs, effectiveIntervalMs, downMs, upWorkMs, targetFps };
}