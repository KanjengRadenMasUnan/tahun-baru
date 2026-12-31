let audioCtx = null;
let masterGain = null;
let compressor = null;
let noiseBuffer = null;
let activeExplosions = 0;
let rumbleActiveUntil = 0;

// Pre-baked explosion buffers
let explosionBoomBuffers = null;   // Array<AudioBuffer> length 3 (combined boom+crack+tail)
let explosionCrackBuffer = null;   // AudioBuffer (kept for fanBouquet whoosh)
let firecrackerPopBuffer = null;   // AudioBuffer
let rumbleBedBuffer = null;        // AudioBuffer (single-shot 3.4s with fade-in/out)

const MIN_EV = 0.0001;
const MASTER_GAIN = 0.72;
const MAX_ACTIVE_EXPLOSIONS = 6;

function clamp(v, min, max) {
  return Math.min(Math.max(v, min), max);
}

function isMobileAudio() {
  if (typeof window === 'undefined') return false;
  return window.innerWidth < 768 || Boolean(window.matchMedia?.('(pointer: coarse)').matches);
}

function initAudio() {
  if (audioCtx) return audioCtx;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;

  audioCtx = new Ctx();

  compressor = audioCtx.createDynamicsCompressor();
  compressor.threshold.value = -14;
  compressor.knee.value = 10;
  compressor.ratio.value = 5;
  compressor.attack.value = 0.003;
  compressor.release.value = 0.22;

  masterGain = audioCtx.createGain();
  masterGain.gain.value = MASTER_GAIN;

  masterGain.connect(compressor);
  compressor.connect(audioCtx.destination);

  const sampleCount = Math.floor(audioCtx.sampleRate * 1.2);
  noiseBuffer = audioCtx.createBuffer(1, sampleCount, audioCtx.sampleRate);
  const data = noiseBuffer.getChannelData(0);
  for (let i = 0; i < sampleCount; i++) {
    data[i] = Math.random() * 2 - 1;
  }

  // Pre-bake explosion buffers using OfflineAudioContext
  bakeExplosionBuffers();

  return audioCtx;
}

async function bakeExplosionBuffers() {
  const sr = audioCtx.sampleRate;

  // Helper: render a graph to an AudioBuffer
  async function renderGraph(durationSec, buildGraph) {
    const offline = new OfflineAudioContext(1, Math.ceil(sr * durationSec), sr);
    const out = offline.createGain();
    out.connect(offline.destination);
    buildGraph(offline, out, offline.currentTime);
    return offline.startRendering();
  }

  // Build all 6 buffers in parallel: 3 combined explosions + crack + pop + rumble
  const [
    boom0,
    boom1,
    boom2,
    crackBuf,
    popBuf,
    rumbleBuf,
  ] = await Promise.all([
    // Variant 0: boomDur=0.42, totalDur=1.20
    renderGraph(1.20, (ctx, dest, now) => {
      const v = 0;
      const boomDur = 0.42 + v * 0.11;
      const crackDur = 0.07;
      const tailDur = 1.15;
      // Layer 1: deep boom (sine sweep 96->28 Hz)
      {
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        const gain = ctx.createGain();
        const jitter = 1 + (v * 0.08 - 0.04);
        const startFreq = 96 * jitter;
        osc.frequency.setValueAtTime(startFreq, now);
        osc.frequency.exponentialRampToValueAtTime(28, now + boomDur);
        gain.gain.setValueAtTime(0.62, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + boomDur);
        osc.connect(gain);
        gain.connect(dest);
        osc.start(now);
        osc.stop(now + boomDur + 0.02);
      }
      // Layer 2: crack transient (bandpass noise burst 900-2200 Hz)
      {
        const src = ctx.createBufferSource();
        src.buffer = noiseBuffer;
        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(900 + Math.random() * 1300, now);
        filter.Q.value = 1.2;
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.85, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + crackDur);
        src.connect(filter);
        filter.connect(gain);
        gain.connect(dest);
        src.start(now, Math.random() * Math.max(0, noiseBuffer.duration - 0.09), crackDur);
        src.stop(now + crackDur + 0.01);
      }
      // Layer 3: tail rumble (lowpass noise 850->130 Hz)
      {
        const src = ctx.createBufferSource();
        src.buffer = noiseBuffer;
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(850 + Math.random() * 550, now);
        filter.frequency.exponentialRampToValueAtTime(130, now + tailDur);
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.56, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + tailDur);
        src.connect(filter);
        filter.connect(gain);
        gain.connect(dest);
        src.start(now, Math.random() * Math.max(0, noiseBuffer.duration - tailDur - 0.02), tailDur);
        src.stop(now + tailDur + 0.02);
      }
      // Layer 4: subtle crackle micro-pops (2-3 per variant, baked in)
      const crackleCount = 2 + Math.floor(Math.random() * 2); // 2 or 3
      for (let c = 0; c < crackleCount; c++) {
        const delay = 0.25 + Math.random() * 0.65;
        const popDur = 0.015 + Math.random() * 0.02;
        const freq = 1600 + Math.random() * 2200;
        const src = ctx.createBufferSource();
        src.buffer = noiseBuffer;
        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = freq;
        filter.Q.value = 1.6;
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.18, now + delay);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + delay + popDur);
        src.connect(filter);
        filter.connect(gain);
        gain.connect(dest);
        src.start(now + delay, Math.random() * Math.max(0, noiseBuffer.duration - popDur - 0.02), popDur);
        src.stop(now + delay + popDur + 0.01);
      }
    }),
    // Variant 1: boomDur=0.53, totalDur=1.20
    renderGraph(1.20, (ctx, dest, now) => {
      const v = 1;
      const boomDur = 0.42 + v * 0.11;
      const crackDur = 0.07;
      const tailDur = 1.15;
      // Layer 1: deep boom (sine sweep 96->28 Hz)
      {
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        const gain = ctx.createGain();
        const jitter = 1 + (v * 0.08 - 0.04);
        const startFreq = 96 * jitter;
        osc.frequency.setValueAtTime(startFreq, now);
        osc.frequency.exponentialRampToValueAtTime(28, now + boomDur);
        gain.gain.setValueAtTime(0.62, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + boomDur);
        osc.connect(gain);
        gain.connect(dest);
        osc.start(now);
        osc.stop(now + boomDur + 0.02);
      }
      // Layer 2: crack transient (bandpass noise burst 900-2200 Hz)
      {
        const src = ctx.createBufferSource();
        src.buffer = noiseBuffer;
        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(900 + Math.random() * 1300, now);
        filter.Q.value = 1.2;
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.85, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + crackDur);
        src.connect(filter);
        filter.connect(gain);
        gain.connect(dest);
        src.start(now, Math.random() * Math.max(0, noiseBuffer.duration - 0.09), crackDur);
        src.stop(now + crackDur + 0.01);
      }
      // Layer 3: tail rumble (lowpass noise 850->130 Hz)
      {
        const src = ctx.createBufferSource();
        src.buffer = noiseBuffer;
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(850 + Math.random() * 550, now);
        filter.frequency.exponentialRampToValueAtTime(130, now + tailDur);
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.56, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + tailDur);
        src.connect(filter);
        filter.connect(gain);
        gain.connect(dest);
        src.start(now, Math.random() * Math.max(0, noiseBuffer.duration - tailDur - 0.02), tailDur);
        src.stop(now + tailDur + 0.02);
      }
      // Layer 4: subtle crackle micro-pops (2-3 per variant, baked in)
      const crackleCount = 2 + Math.floor(Math.random() * 2); // 2 or 3
      for (let c = 0; c < crackleCount; c++) {
        const delay = 0.25 + Math.random() * 0.65;
        const popDur = 0.015 + Math.random() * 0.02;
        const freq = 1600 + Math.random() * 2200;
        const src = ctx.createBufferSource();
        src.buffer = noiseBuffer;
        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = freq;
        filter.Q.value = 1.6;
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.18, now + delay);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + delay + popDur);
        src.connect(filter);
        filter.connect(gain);
        gain.connect(dest);
        src.start(now + delay, Math.random() * Math.max(0, noiseBuffer.duration - popDur - 0.02), popDur);
        src.stop(now + delay + popDur + 0.01);
      }
    }),
    // Variant 2: boomDur=0.64, totalDur=1.20
    renderGraph(1.20, (ctx, dest, now) => {
      const v = 2;
      const boomDur = 0.42 + v * 0.11;
      const crackDur = 0.07;
      const tailDur = 1.15;
      // Layer 1: deep boom (sine sweep 96->28 Hz)
      {
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        const gain = ctx.createGain();
        const jitter = 1 + (v * 0.08 - 0.04);
        const startFreq = 96 * jitter;
        osc.frequency.setValueAtTime(startFreq, now);
        osc.frequency.exponentialRampToValueAtTime(28, now + boomDur);
        gain.gain.setValueAtTime(0.62, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + boomDur);
        osc.connect(gain);
        gain.connect(dest);
        osc.start(now);
        osc.stop(now + boomDur + 0.02);
      }
      // Layer 2: crack transient (bandpass noise burst 900-2200 Hz)
      {
        const src = ctx.createBufferSource();
        src.buffer = noiseBuffer;
        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(900 + Math.random() * 1300, now);
        filter.Q.value = 1.2;
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.85, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + crackDur);
        src.connect(filter);
        filter.connect(gain);
        gain.connect(dest);
        src.start(now, Math.random() * Math.max(0, noiseBuffer.duration - 0.09), crackDur);
        src.stop(now + crackDur + 0.01);
      }
      // Layer 3: tail rumble (lowpass noise 850->130 Hz)
      {
        const src = ctx.createBufferSource();
        src.buffer = noiseBuffer;
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(850 + Math.random() * 550, now);
        filter.frequency.exponentialRampToValueAtTime(130, now + tailDur);
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.56, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + tailDur);
        src.connect(filter);
        filter.connect(gain);
        gain.connect(dest);
        src.start(now, Math.random() * Math.max(0, noiseBuffer.duration - tailDur - 0.02), tailDur);
        src.stop(now + tailDur + 0.02);
      }
      // Layer 4: subtle crackle micro-pops (2-3 per variant, baked in)
      const crackleCount = 2 + Math.floor(Math.random() * 2); // 2 or 3
      for (let c = 0; c < crackleCount; c++) {
        const delay = 0.25 + Math.random() * 0.65;
        const popDur = 0.015 + Math.random() * 0.02;
        const freq = 1600 + Math.random() * 2200;
        const src = ctx.createBufferSource();
        src.buffer = noiseBuffer;
        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = freq;
        filter.Q.value = 1.6;
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.18, now + delay);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + delay + popDur);
        src.connect(filter);
        filter.connect(gain);
        gain.connect(dest);
        src.start(now + delay, Math.random() * Math.max(0, noiseBuffer.duration - popDur - 0.02), popDur);
        src.stop(now + delay + popDur + 0.01);
      }
    }),
    // Crack buffer (0.12s)
    renderGraph(0.12, (ctx, dest, now) => {
      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(900 + Math.random() * 1300, now);
      filter.Q.value = 1.2;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(1, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.07);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(dest);
      src.start(now, Math.random() * Math.max(0, noiseBuffer.duration - 0.09), 0.07);
      src.stop(now + 0.08);
    }),
    // Pop buffer (0.05s)
    renderGraph(0.05, (ctx, dest, now) => {
      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 1600 + Math.random() * 2200;
      filter.Q.value = 1.6;
      const gain = ctx.createGain();
      const popDur = 0.015 + Math.random() * 0.02;
      gain.gain.setValueAtTime(1, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + popDur);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(dest);
      src.start(now, Math.random() * Math.max(0, noiseBuffer.duration - popDur - 0.02), popDur);
      src.stop(now + popDur + 0.01);
    }),
    // Rumble buffer (3.4s, loop=true, fade-in 0.18s, fade-out 0.8s)
    renderGraph(3.4, (ctx, dest, now) => {
      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer;
      src.loop = true; // continuous rumble for full 3.4s buffer
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(260 + Math.random() * 160, now);
      const gain = ctx.createGain();
      const fadeIn = 0.18;
      const fadeOut = 0.8;
      const rumbleDur = 3.4;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(1, now + fadeIn);
      gain.gain.setValueAtTime(1, now + rumbleDur - fadeOut);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + rumbleDur);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(dest);
      src.start(now);
      src.stop(now + rumbleDur + 0.02);
    }),
  ]);

  explosionBoomBuffers = [boom0, boom1, boom2];
  explosionCrackBuffer = crackBuf;
  firecrackerPopBuffer = popBuf;
  rumbleBedBuffer = rumbleBuf;
}

function resumeAudio() {
  if (!audioCtx) return;
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
}

function createVoiceOut(pan) {
  const voiceOut = audioCtx.createGain();
  let panner = null;
  try {
    if (audioCtx.createStereoPanner) {
      panner = audioCtx.createStereoPanner();
      panner.pan.value = pan;
      voiceOut.connect(panner);
      panner.connect(masterGain);
    }
  } catch {
    panner = null;
  }
  if (!panner) voiceOut.connect(masterGain);
  return {
    node: voiceOut,
    release() {
      voiceOut.disconnect();
      panner?.disconnect();
    },
  };
}

function disconnectOnEnded(source, nodes, onDone) {
  source.onended = () => {
    source.disconnect();
    for (const n of nodes) n.disconnect();
    onDone?.();
  };
}

function playExplosion(xRatio = 0.5, intensity = 1, typeOrPalette = 'chrysanthemumShift') {
  resumeAudio();
  if (!audioCtx || !masterGain || !explosionBoomBuffers) return;
  const mobile = isMobileAudio();
  const maxExp = mobile ? 2 : MAX_ACTIVE_EXPLOSIONS;
  if (activeExplosions >= maxExp) return;

  const now = audioCtx.currentTime;
  const level = clamp(intensity, 0.25, 1.45);
  const pan = clamp((xRatio - 0.5) * 1.3, -0.85, 0.85);
  const baseGain = 0.24 * level;
  const voice = createVoiceOut(pan);
  const voiceOut = voice.node;

  activeExplosions++;

  let released = false;

  // Safety guard: force-decrement if onended never fires
  const safetyTimeout = setTimeout(() => {
    if (!released) {
      released = true;
      activeExplosions = Math.max(0, activeExplosions - 1);
      voice.release();
    }
  }, 3000);

  // Single combined explosion buffer (boom + crack + tail pre-mixed)
  const boomBuf = explosionBoomBuffers[Math.floor(Math.random() * explosionBoomBuffers.length)];
  const src = audioCtx.createBufferSource();
  src.buffer = boomBuf;
  const gain = audioCtx.createGain();
  gain.gain.setValueAtTime(Math.max(baseGain, MIN_EV), now);
  // No extra exponential fade - buffer already has built-in envelope
  src.connect(gain);
  gain.connect(voiceOut);
  const end = now + boomBuf.duration + 0.02;
  src.start(now);
  src.stop(end);

  if (typeOrPalette === 'fanBouquet' && explosionCrackBuffer) {
    // Reuse crack buffer as a short whoosh (pitched down via playbackRate)
    const whooshSrc = audioCtx.createBufferSource();
    whooshSrc.buffer = explosionCrackBuffer;
    whooshSrc.playbackRate.value = 0.5; // stretch to ~0.14s feel
    const whooshGain = audioCtx.createGain();
    whooshGain.gain.setValueAtTime(Math.max(baseGain * 0.34, MIN_EV), now);
    whooshGain.gain.exponentialRampToValueAtTime(MIN_EV, now + whooshSrc.buffer.duration / whooshSrc.playbackRate.value);
    whooshSrc.connect(whooshGain);
    whooshGain.connect(voiceOut);
    const dur = whooshSrc.buffer.duration / whooshSrc.playbackRate.value;
    whooshSrc.start(now);
    whooshSrc.stop(now + dur + 0.01);
    disconnectOnEnded(whooshSrc, [whooshGain]);
  }

  // Cleanup on longest source (the main explosion buffer)
  disconnectOnEnded(src, [gain], () => {
    if (!released) {
      released = true;
      clearTimeout(safetyTimeout);
      activeExplosions = Math.max(0, activeExplosions - 1);
      voice.release();
    }
  });
}

function playFirecrackerRumble(durationSec = 2.8, intensity = 1) {
  resumeAudio();
  if (!audioCtx || !masterGain || !rumbleBedBuffer || !firecrackerPopBuffer) return;

  const now = audioCtx.currentTime;
  if (now < rumbleActiveUntil - 0.35) return;

  const level = clamp(intensity, 0.25, 1.45);
  // New rumbleBedBuffer is 3.4s single-shot with built-in fade-in (0.18s) and fade-out (0.8s)
  const rumbleDur = rumbleBedBuffer.duration; // 3.4s
  const totalDur = Math.max(rumbleDur, durationSec);
  rumbleActiveUntil = Math.max(rumbleActiveUntil, now + totalDur);

  // Low rumble bed (pre-baked single-shot buffer with built-in envelope)
  {
    const bed = audioCtx.createBufferSource();
    bed.buffer = rumbleBedBuffer;
    // No loop - buffer has built-in fade-in/out

    const gain = audioCtx.createGain();
    const peakGain = Math.max(0.18 * level, MIN_EV);
    gain.gain.setValueAtTime(peakGain, now); // buffer starts at MIN_EV, ramps up internally

    bed.connect(gain);
    gain.connect(masterGain);
    disconnectOnEnded(bed, [gain]);

    bed.start(now);
    bed.stop(now + rumbleDur + 0.05);
  }

  // Firecracker pop volley (pre-baked pop buffer)
  const popCount = isMobileAudio()
    ? Math.min(6, Math.max(1, Math.round(durationSec * 2.5)))
    : Math.min(10, Math.max(1, Math.round(durationSec * 3.5)));
  for (let i = 0; i < popCount; i++) {
    const delay = Math.random() * durationSec;
    const pan = -0.8 + Math.random() * 1.6;
    const popVoice = createVoiceOut(pan);

    const pop = audioCtx.createBufferSource();
    pop.buffer = firecrackerPopBuffer;
    const popDur = firecrackerPopBuffer.duration;

    const gain = audioCtx.createGain();
    const popGain = Math.max((0.12 + Math.random() * 0.14) * level, MIN_EV);
    gain.gain.setValueAtTime(popGain, now + delay);
    gain.gain.exponentialRampToValueAtTime(MIN_EV, now + delay + popDur);

    pop.connect(gain);
    gain.connect(popVoice.node);
    disconnectOnEnded(pop, [gain], popVoice.release);

    pop.start(now + delay);
    pop.stop(now + delay + popDur + 0.01);
  }
}

let fuseNodes = null;

function startFuseSizzle(level = 0.45) {
  resumeAudio();
  if (!audioCtx || !masterGain || !noiseBuffer) return;
  if (fuseNodes) {
    setFuseIntensity(level);
    return;
  }

  const now = audioCtx.currentTime;
  const source = audioCtx.createBufferSource();
  source.buffer = noiseBuffer;
  source.loop = true;

  const filter = audioCtx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(2800 + level * 900, now);
  filter.Q.value = 1.0;

  const gain = audioCtx.createGain();
  const gainLevel = 0.02 + level * 0.045;
  gain.gain.setValueAtTime(MIN_EV, now);
  gain.gain.setTargetAtTime(gainLevel, now, 0.08);

  source.connect(filter);
  filter.connect(gain);
  gain.connect(masterGain);

  source.start(now);
  fuseNodes = { source, filter, gain };
}

function setFuseIntensity(level) {
  if (!fuseNodes || !audioCtx) return;
  const now = audioCtx.currentTime;
  const gainLevel = 0.02 + level * 0.045;
  fuseNodes.gain.gain.setTargetAtTime(gainLevel, now, 0.08);
  fuseNodes.filter.frequency.setTargetAtTime(2800 + level * 900, now, 0.08);
}

function stopFuseSizzle() {
  if (!fuseNodes || !audioCtx) return;
  const now = audioCtx.currentTime;
  const nodes = fuseNodes;
  fuseNodes = null;
  try {
    nodes.gain.gain.cancelScheduledValues(now);
    nodes.gain.gain.setValueAtTime(Math.max(nodes.gain.gain.value, MIN_EV), now);
    nodes.gain.gain.exponentialRampToValueAtTime(MIN_EV, now + 0.16);
  } catch {}
  setTimeout(() => {
    try {
      nodes.source.stop();
    } catch {}
    nodes.source.disconnect();
    nodes.filter.disconnect();
    nodes.gain.disconnect();
  }, 200);
}

export {
  initAudio,
  resumeAudio,
  playExplosion,
  playFirecrackerRumble,
  startFuseSizzle,
  setFuseIntensity,
  stopFuseSizzle,
};
