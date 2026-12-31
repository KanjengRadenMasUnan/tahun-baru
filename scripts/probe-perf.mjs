// Probe performa headless & deterministik untuk engine kembang api.
// Jalankan: node scripts/probe-perf.mjs
// Tidak butuh DOM/WebGL. Sengaja TIDAK dipakai oleh harness/verify.py.

import { createFireworksEngine } from '../src/utils/fireworksEngine.js';
import {
  ATLAS_SIZE,
  GLOW_UV_LIST,
  GLINT_UV,
  FLASH_UV_LIST,
  SMOKE_UV_LIST,
  MICRO_BURST_UV_LIST,
} from '../src/utils/fireworksAtlas.js';
import { TIER_ORDER, TIER_CONFIG, WEBGL_TIER_CONFIG } from '../src/utils/perfTier.js';

const SIM_SECONDS = 30;
const DT = 1 / 60;
const VIEW_W = 360;
const VIEW_H = 800;

const checks = [];
function check(name, ok, detail = '') {
  checks.push({ name, ok: Boolean(ok), detail });
  const tag = ok ? 'PASS' : 'FAIL';
  console.log(`  [${tag}] ${name}${detail ? ` — ${detail}` : ''}`);
}

// --- Virtual scheduler supaya simulasi tidak bergantung wall-clock ---
function createVirtualTimers() {
  let seq = 1;
  const queue = new Map();
  let nowMs = 0;
  return {
    schedule(fn, ms) {
      const id = seq++;
      queue.set(id, { due: nowMs + Math.max(0, ms || 0), fn });
      return id;
    },
    cancel(id) {
      queue.delete(id);
    },
    setNow(ms) {
      nowMs = ms;
    },
    get nowMs() {
      return nowMs;
    },
    flush() {
      for (;;) {
        let nextId = -1;
        let nextDue = Infinity;
        for (const [id, task] of queue) {
          if (task.due < nextDue) {
            nextDue = task.due;
            nextId = id;
          }
        }
        if (nextId === -1 || nextDue > nowMs) return;
        const task = queue.get(nextId);
        queue.delete(nextId);
        task.fn();
      }
    },
  };
}

function simulate({ tier, backend, seconds = SIM_SECONDS, salvoEverySec = 12 }) {
  const timers = createVirtualTimers();
  const engine = createFireworksEngine({
    nowMs: () => timers.nowMs,
    schedule: (fn, ms) => timers.schedule(fn, ms),
    clearTimer: (id) => timers.cancel(id),
  });
  engine.resize(VIEW_W, VIEW_H, {
    isNarrow: true,
    isPortrait: true,
    isShort: false,
    isMobilePerf: true,
  });
  engine.applyTierConfig(tier, backend);
  engine.applyMode('celebration');

  const peak = {
    particles: 0, strobes: 0, smokes: 0, flashes: 0,
    confetti: 0, rockets: 0, fuseSparks: 0, microBursts: 0, quads: 0,
  };
  const workSamples = [];
  const frames = Math.round(seconds / DT);

  for (let f = 0; f < frames; f++) {
    const nowMs = f * DT * 1000;
    timers.setNow(nowMs);
    if (salvoEverySec > 0 && f > 0 && f % Math.round(salvoEverySec / DT) === 0) {
      engine.triggerSalvo();
    }
    timers.flush();

    const t0 = performance.now();
    engine.update(DT, nowMs);
    workSamples.push(performance.now() - t0);

    const stats = engine.getStats();
    let trailSegments = 0;
    for (let i = 0; i < engine.pCount; i++) {
      const len = engine.pHistLen[i];
      if (len > 1) trailSegments += len - 1;
    }
    let rocketSegments = 0;
    for (let i = 0; i < engine.rCount; i++) {
      const c = engine.rTrailCount[i];
      if (c > 1) rocketSegments += c - 1;
    }
    const quadCount =
      trailSegments + rocketSegments + engine.fsCount + // fuse spark streaks (lines)
      engine.rCount + engine.pCount +
      engine.sCount + engine.mbCount +
      stats.flashes + stats.smokes + stats.confetti;

    for (const key of Object.keys(peak)) {
      if (key === 'quads') {
        if (quadCount > peak.quads) peak.quads = quadCount;
        continue;
      }
      const v = stats[key] || 0;
      if (v > peak[key]) peak[key] = v;
    }
  }

  workSamples.sort((a, b) => a - b);
  const avg = workSamples.reduce((a, b) => a + b, 0) / workSamples.length;
  const p95 = workSamples[Math.floor(workSamples.length * 0.95)] || 0;
  engine.destroy();

  const cfg = backend === 'webgl' ? WEBGL_TIER_CONFIG[tier] : TIER_CONFIG[tier];
  return { tier, backend, peak, avgWorkMs: avg, p95WorkMs: p95, caps: cfg };
}

function atlasChecks() {
  console.log('\n== Atlas UV ==');
  check('ATLAS_SIZE adalah power-of-two', (ATLAS_SIZE & (ATLAS_SIZE - 1)) === 0, `${ATLAS_SIZE}x${ATLAS_SIZE}`);
  const rects = [];
  GLOW_UV_LIST.forEach((uv, i) => rects.push({ name: `glow${i}`, ...uv }));
  rects.push({ name: 'glint', ...GLINT_UV });
  FLASH_UV_LIST.forEach((uv, i) => rects.push({ name: `flash${i}`, ...uv }));
  SMOKE_UV_LIST.forEach((uv, i) => rects.push({ name: `smoke${i}`, ...uv }));
  MICRO_BURST_UV_LIST.forEach((uv, i) => rects.push({ name: `micro${i}`, ...uv }));

  let outOfBounds = null;
  for (const r of rects) {
    if (r.x < 0 || r.y < 0 || r.x + r.w > ATLAS_SIZE || r.y + r.h > ATLAS_SIZE) {
      outOfBounds = `${r.name}(${r.x},${r.y},${r.w},${r.h})`;
      break;
    }
  }
  check('semua rect UV di dalam atlas', !outOfBounds, outOfBounds || `${rects.length} rect`);

  let overlap = null;
  for (let i = 0; i < rects.length && !overlap; i++) {
    for (let j = i + 1; j < rects.length; j++) {
      const a = rects[i];
      const b = rects[j];
      const hit = a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
      if (hit) {
        overlap = `${a.name} x ${b.name}`;
        break;
      }
    }
  }
  check('nol overlap antar rect UV', !overlap, overlap || 'ok');

  const minPad = rects.reduce((acc, r) => {
    const edges = [r.x, r.y, ATLAS_SIZE - (r.x + r.w), ATLAS_SIZE - (r.y + r.h)];
    return Math.min(acc, ...edges);
  }, Infinity);
  check('padding minimum >= 4px pada atlas', minPad >= 4, `min ${minPad}px`);
}

function tierConfigChecks() {
  console.log('\n== Tier config ==');
  const missing = [];
  for (const tier of TIER_ORDER) {
    for (const [label, table] of [['canvas2d', TIER_CONFIG], ['webgl', WEBGL_TIER_CONFIG]]) {
      if (typeof table[tier].maxMicroBursts !== 'number') missing.push(`${label}.${tier}`);
    }
  }
  check('maxMicroBursts eksplisit di semua tier', missing.length === 0, missing.join(', ') || 'ok');

  for (const [label, table] of [['webgl', WEBGL_TIER_CONFIG], ['canvas2d', TIER_CONFIG]]) {
    const mults = TIER_ORDER.map((t) => table[t].glowMult);
    const monotonic = mults.every((v, i) => i === 0 || v >= mults[i - 1]);
    check(`glowMult monoton naik (${label})`, monotonic, mults.join(' <= '));
  }

  for (const [label, table] of [['webgl', WEBGL_TIER_CONFIG], ['canvas2d', TIER_CONFIG]]) {
    const scales = TIER_ORDER.map((t) => table[t].resScale);
    const monotonic = scales.every((v, i) => i === 0 || v >= scales[i - 1]);
    check(`resScale monoton naik (${label})`, monotonic, scales.join(' <= '));
  }
}

function microBurstAlphaAfter(seconds, dt) {
  const timers = createVirtualTimers();
  const engine = createFireworksEngine({
    nowMs: () => timers.nowMs,
    schedule: (fn, ms) => timers.schedule(fn, ms),
    clearTimer: (id) => timers.cancel(id),
  });
  engine.resize(VIEW_W, VIEW_H, { isNarrow: true, isPortrait: true, isShort: false, isMobilePerf: true });
  engine.applyTierConfig('ultraLow', 'webgl');
  // Mode default 'ambient' tidak menjadwalkan wave baru, jadi hanya burst ini yang hidup.
  engine.spawnBurst(VIEW_W / 2, VIEW_H / 2, 'chrysanthemumShift', 1.0);
  const spawned = engine.mbCount;
  let peak = 0;
  for (let i = 0; i < spawned; i++) {
    if (engine.mbAlpha[i] > peak) peak = engine.mbAlpha[i];
  }
  const frames = Math.round(seconds / dt);
  for (let f = 0; f < frames; f++) {
    const nowMs = (f + 1) * dt * 1000;
    timers.setNow(nowMs);
    timers.flush();
    engine.update(dt, nowMs);
  }
  let after = 0;
  let worstDiff = 0;
  let formulaOk = engine.mbCount > 0;
  for (let i = 0; i < engine.mbCount; i++) {
    if (engine.mbAlpha[i] > after) after = engine.mbAlpha[i];
    const t = engine.mbAge[i] / engine.mbLife[i];
    const expected = engine.mbBaseAlpha[i] * (1 - t) * (1 - t);
    const diff = Math.abs(engine.mbAlpha[i] - expected);
    if (diff > worstDiff) worstDiff = diff;
    if (engine.mbBaseAlpha[i] === undefined || diff > 1e-4) formulaOk = false;
  }
  const result = { spawned, base: peak, after, alive: engine.mbCount, formulaOk, worstDiff };
  engine.destroy();
  return result;
}

function microBurstLifecycleCheck() {
  console.log('\n== Micro-burst lifecycle ==');
  const a60 = microBurstAlphaAfter(0.5, 1 / 60);
  const a30 = microBurstAlphaAfter(0.5, 1 / 30);
  check('spawnBurst menambah micro-burst di ultraLow', a60.spawned > 0, `${a60.spawned} micro-burst`);
  check('micro-burst masih hidup setelah 0.5s', a60.alive > 0, `${a60.alive} tersisa`);
  check('alpha tidak kolaps dalam 0.5s', a60.after >= a60.base * 0.15, `${a60.after.toFixed(3)} / ${a60.base.toFixed(3)}`);
  check('fade micro-burst = base*(1-t)^2 pada 60fps', a60.formulaOk, `max diff ${a60.worstDiff.toExponential(2)}`);
  check('fade micro-burst = base*(1-t)^2 pada 30fps', a30.formulaOk, `max diff ${a30.worstDiff.toExponential(2)}`);

  const timers = createVirtualTimers();
  const engine = createFireworksEngine({
    nowMs: () => timers.nowMs,
    schedule: (fn, ms) => timers.schedule(fn, ms),
    clearTimer: (id) => timers.cancel(id),
  });
  engine.resize(VIEW_W, VIEW_H, { isNarrow: true, isPortrait: true, isShort: false, isMobilePerf: true });
  engine.applyTierConfig('ultraLow', 'webgl');
  engine.applyMode('celebration');
  for (let f = 0; f < 120 && engine.mbCount === 0; f++) {
    const nowMs = f * DT * 1000;
    timers.setNow(nowMs);
    timers.flush();
    engine.update(DT, nowMs);
  }
  const before = engine.mbCount;
  engine.applyMode('ambient');
  check('mbCount reset saat applyMode("ambient")', engine.mbCount === 0, `sebelum ${before} → ${engine.mbCount}`);
  engine.destroy();
}

function dragLutCheck() {
  console.log('\n== Drag LUT ==');
  const timers = createVirtualTimers();
  const engine = createFireworksEngine({
    nowMs: () => timers.nowMs,
    schedule: (fn, ms) => timers.schedule(fn, ms),
    clearTimer: (id) => timers.cancel(id),
  });
  engine.resize(VIEW_W, VIEW_H, { isNarrow: true, isPortrait: true, isShort: false, isMobilePerf: true });
  engine.applyTierConfig('ultraLow', 'webgl');
  engine.spawnBurst(VIEW_W / 2, VIEW_H / 2, 'chrysanthemumShift', 1.0);

  // Simulasi 30fps: dt60 = 2, jadi drag per frame harus pow(drag, 2)
  const dt30 = 1 / 30;
  const framePx = [];
  for (let f = 1; f <= 3; f++) {
    const nowMs = f * dt30 * 1000;
    timers.setNow(nowMs);
    timers.flush();
    engine.update(dt30, nowMs);
    framePx.push(Float64Array.from(engine.px.subarray(0, engine.pCount)));
  }
  const n = engine.pCount;
  let worst = 0;
  let tested = 0;
  for (let i = 0; i < n; i++) {
    const dx1 = framePx[1][i] - framePx[0][i];
    const dx2 = framePx[2][i] - framePx[1][i];
    if (Math.abs(dx1) < 1e-3) continue;
    tested++;
    const measured = dx2 / dx1;
    const expected = Math.pow(engine.pDrag[i], 2);
    const diff = Math.abs(measured - expected);
    if (diff > worst) worst = diff;
  }
  check('partikel teruji cukup banyak', tested >= 5, `${tested}/${n} partikel`);
  check('drag LUT = pow(drag, dt60) pada dt=1/30', tested >= 5 && worst < 1e-3, `selisih maks ${worst.toExponential(2)}`);
  engine.destroy();
}

function reliefCheck() {
  console.log('\n== Relief termal (Phase 3) ==');
  const makeEngine = () => {
    const timers = createVirtualTimers();
    const engine = createFireworksEngine({
      nowMs: () => timers.nowMs,
      schedule: (fn, ms) => timers.schedule(fn, ms),
      clearTimer: (id) => timers.cancel(id),
    });
    engine.resize(VIEW_W, VIEW_H, { isNarrow: true, isPortrait: true, isShort: false, isMobilePerf: true });
    engine.applyTierConfig('ultraLow', 'webgl');
    return engine;
  };
  const maxHistLen = (engine) => {
    let max = 0;
    for (let i = 0; i < engine.pCount; i++) {
      if (engine.pHistLen[i] > max) max = engine.pHistLen[i];
    }
    return max;
  };

  const engine = makeEngine();
  engine.spawnBurst(VIEW_W / 2, VIEW_H / 2, 'chrysanthemumShift', 1.0);
  const smokeNormal = engine.smCount;
  const histNormal = maxHistLen(engine);
  check('tanpa relief: smoke & ekor normal', smokeNormal > 0 && histNormal > 5, `smoke ${smokeNormal}, hist ${histNormal}`);

  engine.applyMode('ambient');
  engine.setRelief(1);
  engine.spawnBurst(VIEW_W / 2, VIEW_H / 2, 'chrysanthemumShift', 1.0);
  const smokeRelief = engine.smCount;
  const histRelief = maxHistLen(engine);
  check('relief 1: smoke dimatikan', smokeRelief === 0, `smoke ${smokeRelief}`);
  check('relief 1: ekor partikel <= 5', histRelief > 0 && histRelief <= 5, `hist ${histRelief}`);

  engine.applyMode('ambient');
  engine.setRelief(0);
  engine.spawnBurst(VIEW_W / 2, VIEW_H / 2, 'chrysanthemumShift', 1.0);
  check('relief 0: smoke & ekor kembali normal', engine.smCount > 0 && maxHistLen(engine) > 5, `smoke ${engine.smCount}, hist ${maxHistLen(engine)}`);
  engine.destroy();
}

function main() {
  atlasChecks();
  tierConfigChecks();
  microBurstLifecycleCheck();
  dragLutCheck();
  reliefCheck();

  console.log('\n== Pool peaks (30s celebration + salvo tiap 12s, 360x800 mobile) ==');
  console.log(
    'tier       backend  particles strobes smokes flashes confetti fuseSpk microBurst   quads cap(mb)  workAvg  workP95'
  );
  const results = [];
  for (const backend of ['webgl', 'canvas2d']) {
    for (const tier of TIER_ORDER) {
      const r = simulate({ tier, backend });
      results.push(r);
      console.log(
        `${tier.padEnd(10)} ${backend.padEnd(8)} ` +
        `${String(r.peak.particles).padStart(9)} ${String(r.peak.strobes).padStart(7)} ` +
        `${String(r.peak.smokes).padStart(6)} ${String(r.peak.flashes).padStart(7)} ` +
        `${String(r.peak.confetti).padStart(8)} ${String(r.peak.fuseSparks).padStart(7)} ` +
        `${String(r.peak.microBursts).padStart(10)} ${String(r.peak.quads).padStart(7)} ` +
        `${String(r.caps.maxMicroBursts ?? 0).padStart(7)} ` +
        `${r.avgWorkMs.toFixed(3).padStart(8)} ${r.p95WorkMs.toFixed(3).padStart(8)}`
      );
    }
  }

  console.log('');
  let capViolations = 0;
  for (const r of results) {
    const c = r.caps;
    const over = [];
    if (r.peak.particles > c.maxParticles) over.push(`particles ${r.peak.particles}>${c.maxParticles}`);
    if (r.peak.strobes > c.maxStrobes) over.push(`strobes ${r.peak.strobes}>${c.maxStrobes}`);
    if (r.peak.smokes > c.maxSmokes) over.push(`smokes ${r.peak.smokes}>${c.maxSmokes}`);
    if (r.peak.flashes > c.maxFlashes) over.push(`flashes ${r.peak.flashes}>${c.maxFlashes}`);
    if (r.peak.confetti > c.maxConfetti) over.push(`confetti ${r.peak.confetti}>${c.maxConfetti}`);
    if (r.peak.fuseSparks > c.maxFuseSparks) over.push(`fuseSparks ${r.peak.fuseSparks}>${c.maxFuseSparks}`);
    if (r.peak.microBursts > (c.maxMicroBursts ?? 0)) over.push(`microBursts ${r.peak.microBursts}>${c.maxMicroBursts ?? 0}`);
    if (over.length) {
      capViolations++;
      check(`peak pool <= cap (${r.tier}/${r.backend})`, false, over.join(', '));
    }
  }
  check('peak pool <= cap di semua tier/backend', capViolations === 0, capViolations ? `${capViolations} pelanggaran` : 'ok');

  const failed = checks.filter((c) => !c.ok);
  console.log(`\nRESULT: ${checks.length - failed.length}/${checks.length} checks passed`);
  if (failed.length) {
    console.log('Gagal:');
    for (const f of failed) console.log(` - ${f.name}${f.detail ? ` (${f.detail})` : ''}`);
    process.exit(1);
  }
}

main();
