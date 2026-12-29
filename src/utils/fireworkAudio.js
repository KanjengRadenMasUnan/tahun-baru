/**
 * fireworkAudio.js - Efek suara kembang api menggunakan Web Audio API.
 * Tidak memerlukan file MP3 eksternal.
 */

let audioCtx = null
let masterGain = null
let compressor = null
let noiseBuffer = null

const MIN_EV = 0.0001
const MASTER_GAIN = 0.55

function initAudio() {
  if (audioCtx) return audioCtx
  const Ctx = window.AudioContext || window.webkitAudioContext
  if (!Ctx) return null
  audioCtx = new Ctx()

  compressor = audioCtx.createDynamicsCompressor()
  compressor.threshold.value = -16
  compressor.knee.value = 12
  compressor.ratio.value = 6
  compressor.attack.value = 0.004
  compressor.release.value = 0.18

  masterGain = audioCtx.createGain()
  masterGain.gain.value = MASTER_GAIN

  masterGain.connect(compressor)
  compressor.connect(audioCtx.destination)

  const bufferSize = audioCtx.sampleRate * 1.2
  noiseBuffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate)
  const data = noiseBuffer.getChannelData(0)
  for (let i = 0; i < bufferSize; i++) {
    data[i] = Math.random() * 2 - 1
  }

  return audioCtx
}

function resumeAudio() {
  if (!audioCtx) return
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {})
  }
}

function resolveType(typeOrPalette) {
  const alias = {
    gold: 'goldBrocade',
    violet: 'violetHalo',
    coral: 'chrysanthemumShift',
  }
  return alias[typeOrPalette] ?? typeOrPalette
}

function playExplosion(xRatio = 0.5, intensity = 1, typeOrPalette = 'chrysanthemumShift') {
  resumeAudio()
  if (!audioCtx || !masterGain || !noiseBuffer) return

  const now = audioCtx.currentTime
  const type = resolveType(typeOrPalette)
  const level = Math.max(0, Math.min(1, intensity))
  const pan = Math.max(-0.85, Math.min(0.85, (xRatio - 0.5) * 1.3))
  const baseGain = 0.18 * level

  function createVoice() {
    const voiceGain = audioCtx.createGain()
    try {
      const panner = audioCtx.createStereoPanner()
      panner.pan.value = pan
      voiceGain.connect(panner)
      panner.connect(masterGain)
    } catch (e) {
      voiceGain.connect(masterGain)
    }
    return voiceGain
  }

  {
    const duration = 0.28 + Math.random() * 0.14
    const jitter = 1 + (Math.random() * 0.24 - 0.12)
    const startFreq = 88 * jitter
    const endFreq = Math.max(31, MIN_EV)

    const voiceGain = createVoice()
    const osc = audioCtx.createOscillator()
    osc.type = 'sine'
    osc.connect(voiceGain)

    osc.frequency.setValueAtTime(startFreq, now)
    osc.frequency.exponentialRampToValueAtTime(endFreq, now + duration)

    voiceGain.gain.setValueAtTime(baseGain * 0.35, now)
    voiceGain.gain.exponentialRampToValueAtTime(MIN_EV, now + duration)

    osc.start(now)
    osc.stop(now + duration)
  }

  {
    const duration = 0.36
    const voiceGain = createVoice()
    const noise = audioCtx.createBufferSource()
    noise.buffer = noiseBuffer

    const filter = audioCtx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.setValueAtTime(750 + Math.random() * 550, now)
    filter.frequency.exponentialRampToValueAtTime(Math.max(180, MIN_EV), now + duration)

    noise.connect(filter)
    filter.connect(voiceGain)

    voiceGain.gain.setValueAtTime(baseGain * 0.45, now)
    voiceGain.gain.exponentialRampToValueAtTime(MIN_EV, now + duration)

    noise.start(now)
    noise.stop(now + duration)
  }

  const isCrackleType =
    type === 'chrysanthemumShift' || type === 'crimsonMine' || type === 'coral'
  if (isCrackleType && level >= 0.75) {
    const crackleCount = 3 + Math.floor(Math.random() * 4)
    for (let i = 0; i < crackleCount; i++) {
      const delay = 0.38 + Math.random() * 0.56
      const popDuration = 0.015 + Math.random() * 0.015
      const popFreq = 1800 + Math.random() * 1800

      const voiceGain = createVoice()
      const click = audioCtx.createBufferSource()
      click.buffer = noiseBuffer
      const offset = Math.max(1, Math.floor(Math.random() * (noiseBuffer.length - audioCtx.sampleRate * popDuration)))

      const filter = audioCtx.createBiquadFilter()
      filter.type = 'bandpass'
      filter.frequency.value = popFreq

      const clickGain = audioCtx.createGain()
      clickGain.gain.setValueAtTime(baseGain * 0.2, now + delay)
      clickGain.gain.exponentialRampToValueAtTime(MIN_EV, now + delay + popDuration)

      click.connect(filter)
      filter.connect(clickGain)
      clickGain.connect(voiceGain)

      click.start(now + delay, offset, popDuration)
      click.stop(now + delay + popDuration)
    }
  }

  if (type === 'fanBouquet') {
    const duration = 0.14
    const voiceGain = createVoice()
    const whoosh = audioCtx.createBufferSource()
    whoosh.buffer = noiseBuffer
    const whooshOffset = Math.max(1, Math.floor(Math.random() * (noiseBuffer.length - audioCtx.sampleRate * duration)))

    const filter = audioCtx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.setValueAtTime(450, now)
    filter.frequency.exponentialRampToValueAtTime(Math.max(1300, MIN_EV), now + duration)

    const whooshGain = audioCtx.createGain()
    whooshGain.gain.setValueAtTime(baseGain * 0.3, now)
    whooshGain.gain.exponentialRampToValueAtTime(MIN_EV, now + duration)

    whoosh.connect(filter)
    filter.connect(whooshGain)
    whooshGain.connect(voiceGain)

    whoosh.start(now, whooshOffset, duration)
    whoosh.stop(now + duration)
  }
}

export { initAudio, resumeAudio, playExplosion }
