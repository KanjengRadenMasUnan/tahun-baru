let audioCtx = null;
let masterGain = null;
let compressor = null;
let noiseBuffer = null;

const MIN_EV = 0.0001;
const MASTER_GAIN = 0.72;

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

function resolveType(typeOrPalette) {
  const alias = {
    gold: 'goldBrocade',
    violet: 'violetHalo',
    coral: 'chrysanthemumShift',
  };
  return alias[typeOrPalette] ?? typeOrPalette;
}

function createVoiceOut(pan) {
  const voiceOut = audioCtx.createGain();
  try {
    if (audioCtx.createStereoPanner) {
      const panner = audioCtx.createStereoPanner();
      panner.pan.value = pan;
      voiceOut.connect(panner);
      panner.connect(masterGain);
      return voiceOut;
    }
  } catch {
    // Fallback to direct masterGain connection.
  }
  voiceOut.connect(masterGain);
  return voiceOut;
}

function getNoiseOffset(duration) {
  const maxOffset = Math.max(0, noiseBuffer.duration - duration - 0.02);
  return Math.random() * maxOffset;
}

function playExplosion(xRatio = 0.5, intensity = 1, typeOrPalette = 'chrysanthemumShift') {
  resumeAudio();
  if (!audioCtx || !masterGain || !noiseBuffer) return;

  const now = audioCtx.currentTime;
  const type = resolveType(typeOrPalette);
  const level = clamp(intensity, 0.25, 1.45);
  const pan = clamp((xRatio - 0.5) * 1.3, -0.85, 0.85);
  const baseGain = 0.24 * level;
  const voiceOut = createVoiceOut(pan);

  // Layer 1: deep boom
  {
    const duration = 0.42 + Math.random() * 0.23;
    const jitter = 1 + (Math.random() * 0.24 - 0.12);
    const startFreq = 96 * jitter;
    const endFreq = Math.max(28, MIN_EV);

    const osc = audioCtx.createOscillator();
    osc.type = 'sine';
    const gain = audioCtx.createGain();

    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(endFreq, now + duration);

    gain.gain.setValueAtTime(Math.max(baseGain * 0.62, MIN_EV), now);
    gain.gain.exponentialRampToValueAtTime(MIN_EV, now + duration);

    osc.connect(gain);
    gain.connect(voiceOut);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  // Layer 2: crack transient ("DUAR!")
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

    crack.start(now, offset, duration);
    crack.stop(now + duration + 0.01);
  }

  // Layer 3: tail rumble
  {
    const duration = 0.7 + Math.random() * 0.45;
    const tail = audioCtx.createBufferSource();
    tail.buffer = noiseBuffer;
    const offset = getNoiseOffset(duration);

    const filter = audioCtx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(850 + Math.random() * 550, now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(130, MIN_EV), now + duration);

    const gain = audioCtx.createGain();
    gain.gain.setValueAtTime(Math.max(baseGain * 0.56, MIN_EV), now);
    gain.gain.exponentialRampToValueAtTime(MIN_EV, now + duration);

    tail.connect(filter);
    filter.connect(gain);
    gain.connect(voiceOut);

    tail.start(now, offset, duration);
    tail.stop(now + duration + 0.02);
  }

  // Layer 4: firecracker crackle micro-pops
  if (level >= 0.7) {
    const crackleCount = 5 + Math.floor(Math.random() * 6);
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

      pop.start(now + delay, offset, popDuration);
      pop.stop(now + delay + popDuration + 0.01);
    }
  }

  // Special whoosh for fanBouquet
  if (type === 'fanBouquet') {
    const duration = 0.14;
    const whoosh = audioCtx.createBufferSource();
    whoosh.buffer = noiseBuffer;
    const offset = getNoiseOffset(duration);

    const filter = audioCtx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(450, now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(1300, MIN_EV), now + duration);

    const gain = audioCtx.createGain();
    gain.gain.setValueAtTime(Math.max(baseGain * 0.34, MIN_EV), now);
    gain.gain.exponentialRampToValueAtTime(MIN_EV, now + duration);

    whoosh.connect(filter);
    filter.connect(gain);
    gain.connect(voiceOut);

    whoosh.start(now, offset, duration);
    whoosh.stop(now + duration + 0.01);
  }
}

function playFirecrackerRumble(durationSec = 2.8, intensity = 1) {
  resumeAudio();
  if (!audioCtx || !masterGain || !noiseBuffer) return;

  const now = audioCtx.currentTime;
  const level = clamp(intensity, 0.25, 1.45);
  const fadeIn = 0.18;
  const fadeOut = 0.8;
  const totalDur = Math.max(fadeIn + fadeOut + 0.1, durationSec);
  const sustainEnd = now + totalDur - fadeOut;

  // Low rumble bed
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

    bed.start(now);
    bed.stop(now + totalDur + 0.05);
  }

  // Dense firecracker pop volley
  const popCount = Math.max(1, Math.round(durationSec * 9));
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
    gain.connect(popVoice);

    pop.start(now + delay, offset, popDuration);
    pop.stop(now + delay + popDuration + 0.01);
  }
}

export { initAudio, resumeAudio, playExplosion, playFirecrackerRumble };
