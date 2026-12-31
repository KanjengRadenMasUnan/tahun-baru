let audioCtx = null;
let masterGain = null;
let compressor = null;
let noiseBuffer = null;
let activeExplosions = 0;
let rumbleActiveUntil = 0;

const MIN_EV = 0.0001;
const MASTER_GAIN = 0.72;
const MAX_ACTIVE_EXPLOSIONS = 6;

function clamp(v, min, max) {
  return Math.min(Math.max(v, min), max);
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

  return audioCtx;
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

function getNoiseOffset(duration) {
  const maxOffset = Math.max(0, noiseBuffer.duration - duration - 0.02);
  return Math.random() * maxOffset;
}

function playExplosion(xRatio = 0.5, intensity = 1, typeOrPalette = 'chrysanthemumShift') {
  resumeAudio();
  if (!audioCtx || !masterGain || !noiseBuffer) return;
  if (activeExplosions >= MAX_ACTIVE_EXPLOSIONS) return;

  const now = audioCtx.currentTime;
  const level = clamp(intensity, 0.25, 1.45);
  const pan = clamp((xRatio - 0.5) * 1.3, -0.85, 0.85);
  const baseGain = 0.24 * level;
  const voice = createVoiceOut(pan);
  const voiceOut = voice.node;
  const allowCrackle = activeExplosions < 3;
  const sources = [];

  activeExplosions++;

  
  {
    const duration = 0.42 + Math.random() * 0.23;
    const jitter = 1 + (Math.random() * 0.24 - 0.12);
    const startFreq = 96 * jitter;

    const osc = audioCtx.createOscillator();
    osc.type = 'sine';
    const gain = audioCtx.createGain();

    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + duration);

    gain.gain.setValueAtTime(Math.max(baseGain * 0.62, MIN_EV), now);
    gain.gain.exponentialRampToValueAtTime(MIN_EV, now + duration);

    osc.connect(gain);
    gain.connect(voiceOut);

    const end = now + duration + 0.02;
    osc.start(now);
    osc.stop(end);
    sources.push({ source: osc, nodes: [gain], end });
  }

  
  {
    const duration = 0.07;
    const crack = audioCtx.createBufferSource();
    crack.buffer = noiseBuffer;
    const offset = getNoiseOffset(duration);

    const filter = audioCtx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(900 + Math.random() * 1300, now);
    filter.Q.value = 1.2;

    const gain = audioCtx.createGain();
    gain.gain.setValueAtTime(Math.max(baseGain * 0.85, MIN_EV), now);
    gain.gain.exponentialRampToValueAtTime(MIN_EV, now + duration);

    crack.connect(filter);
    filter.connect(gain);
    gain.connect(voiceOut);

    const end = now + duration + 0.01;
    crack.start(now, offset, duration);
    crack.stop(end);
    sources.push({ source: crack, nodes: [filter, gain], end });
  }

  
  {
    const duration = 0.7 + Math.random() * 0.45;
    const tail = audioCtx.createBufferSource();
    tail.buffer = noiseBuffer;
    const offset = getNoiseOffset(duration);

    const filter = audioCtx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(850 + Math.random() * 550, now);
    filter.frequency.exponentialRampToValueAtTime(130, now + duration);

    const gain = audioCtx.createGain();
    gain.gain.setValueAtTime(Math.max(baseGain * 0.56, MIN_EV), now);
    gain.gain.exponentialRampToValueAtTime(MIN_EV, now + duration);

    tail.connect(filter);
    filter.connect(gain);
    gain.connect(voiceOut);

    const end = now + duration + 0.02;
    tail.start(now, offset, duration);
    tail.stop(end);
    sources.push({ source: tail, nodes: [filter, gain], end });
  }

  
  if (level >= 0.7 && allowCrackle) {
    const crackleCount = 3 + Math.floor(Math.random() * 3);
    for (let i = 0; i < crackleCount; i++) {
      const delay = 0.25 + Math.random() * 0.8;
      const popDuration = 0.015 + Math.random() * 0.02;
      const popFreq = 1600 + Math.random() * 2200;

      const pop = audioCtx.createBufferSource();
      pop.buffer = noiseBuffer;
      const offset = getNoiseOffset(popDuration);

      const filter = audioCtx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = popFreq;
      filter.Q.value = 1.6;

      const gain = audioCtx.createGain();
      gain.gain.setValueAtTime(Math.max(baseGain * 0.28, MIN_EV), now + delay);
      gain.gain.exponentialRampToValueAtTime(MIN_EV, now + delay + popDuration);

      pop.connect(filter);
      filter.connect(gain);
      gain.connect(voiceOut);

      const end = now + delay + popDuration + 0.01;
      pop.start(now + delay, offset, popDuration);
      pop.stop(end);
      sources.push({ source: pop, nodes: [filter, gain], end });
    }
  }

  if (typeOrPalette === 'fanBouquet') {
    const duration = 0.14;
    const whoosh = audioCtx.createBufferSource();
    whoosh.buffer = noiseBuffer;
    const offset = getNoiseOffset(duration);

    const filter = audioCtx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(450, now);
    filter.frequency.exponentialRampToValueAtTime(1300, now + duration);

    const gain = audioCtx.createGain();
    gain.gain.setValueAtTime(Math.max(baseGain * 0.34, MIN_EV), now);
    gain.gain.exponentialRampToValueAtTime(MIN_EV, now + duration);

    whoosh.connect(filter);
    filter.connect(gain);
    gain.connect(voiceOut);

    const end = now + duration + 0.01;
    whoosh.start(now, offset, duration);
    whoosh.stop(end);
    sources.push({ source: whoosh, nodes: [filter, gain], end });
  }

  let longest = sources[0];
  for (const entry of sources) {
    if (entry.end > longest.end) longest = entry;
  }
  for (const entry of sources) {
    disconnectOnEnded(
      entry.source,
      entry.nodes,
      entry === longest
        ? () => {
            activeExplosions = Math.max(0, activeExplosions - 1);
            voice.release();
          }
        : undefined
    );
  }
}

function playFirecrackerRumble(durationSec = 2.8, intensity = 1) {
  resumeAudio();
  if (!audioCtx || !masterGain || !noiseBuffer) return;

  const now = audioCtx.currentTime;
  if (now < rumbleActiveUntil - 0.35) return;

  const level = clamp(intensity, 0.25, 1.45);
  const fadeIn = 0.18;
  const fadeOut = 0.8;
  const totalDur = Math.max(fadeIn + fadeOut + 0.1, durationSec);
  const sustainEnd = now + totalDur - fadeOut;
  rumbleActiveUntil = Math.max(rumbleActiveUntil, now + totalDur);

  
  {
    const bed = audioCtx.createBufferSource();
    bed.buffer = noiseBuffer;
    bed.loop = true;

    const filter = audioCtx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(260 + Math.random() * 160, now);

    const gain = audioCtx.createGain();
    const peakGain = Math.max(0.18 * level, MIN_EV);
    gain.gain.setValueAtTime(MIN_EV, now);
    gain.gain.exponentialRampToValueAtTime(peakGain, now + fadeIn);
    gain.gain.setValueAtTime(peakGain, sustainEnd);
    gain.gain.exponentialRampToValueAtTime(MIN_EV, now + totalDur);

    bed.connect(filter);
    filter.connect(gain);
    gain.connect(masterGain);
    disconnectOnEnded(bed, [filter, gain]);

    bed.start(now);
    bed.stop(now + totalDur + 0.05);
  }

  
  const popCount = Math.min(18, Math.max(1, Math.round(durationSec * 5)));
  for (let i = 0; i < popCount; i++) {
    const delay = Math.random() * durationSec;
    const popDuration = 0.018 + Math.random() * 0.027;
    const popFreq = 1200 + Math.random() * 2600;
    const pan = -0.8 + Math.random() * 1.6;
    const popVoice = createVoiceOut(pan);

    const pop = audioCtx.createBufferSource();
    pop.buffer = noiseBuffer;
    const offset = getNoiseOffset(popDuration);

    const filter = audioCtx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = popFreq;
    filter.Q.value = 1.4;

    const gain = audioCtx.createGain();
    const popGain = Math.max((0.12 + Math.random() * 0.14) * level, MIN_EV);
    gain.gain.setValueAtTime(popGain, now + delay);
    gain.gain.exponentialRampToValueAtTime(MIN_EV, now + delay + popDuration);

    pop.connect(filter);
    filter.connect(gain);
    gain.connect(popVoice.node);
    disconnectOnEnded(pop, [filter, gain], popVoice.release);

    pop.start(now + delay, offset, popDuration);
    pop.stop(now + delay + popDuration + 0.01);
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