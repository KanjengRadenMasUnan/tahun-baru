/**
 * fireworkAudio.js - Efek suara kembang api menggunakan Web Audio API.
 * Tidak memerlukan file MP3 eksternal.
 */

let audioCtx = null
let masterGain = null
let compressor = null

const MIN_EV = 0.0001
const MASTER_GAIN = 0.45

function initAudio() {
  if (audioCtx) return audioCtx
  const Ctx = window.AudioContext || window.webkitAudioContext
  if (!Ctx) return null
  audioCtx = new Ctx()

  compressor = audioCtx.createDynamicsCompressor()
  compressor.threshold.value = -24
  compressor.knee.value = 12
  compressor.ratio.value = 8
  compressor.attack.value = 0.003
  compressor.release.value = 0.1

  masterGain = audioCtx.createGain()
  masterGain.gain.value = MASTER_GAIN

  masterGain.connect(compressor)
  compressor.connect(audioCtx.destination)

  return audioCtx
}

function resumeAudio() {
  if (!audioCtx) return
  if (audioCtx.state === 'suspended') {
    audioCtx.resume()
  }
}

function playExplosion(xRatio = 0.5, intensity = 1, palette = 'magenta') {
  resumeAudio()
  if (!audioCtx || !masterGain) return

  const now = audioCtx.currentTime
  const pan = Math.max(-1, Math.min(1, (xRatio - 0.5) * 2))
  const baseGain = 0.18 * intensity

  // --- Sub-bass thump (sine 95Hz -> 34Hz) ---
  {
    const osc = audioCtx.createOscillator()
    osc.type = 'sine'
    const gain = audioCtx.createGain()
    osc.connect(gain)
    gain.connect(masterGain)

    osc.frequency.setValueAtTime(95, now)
    osc.frequency.exponentialRampToValueAtTime(Math.max(34, MIN_EV), now + 0.3)
    gain.gain.setValueAtTime(baseGain * 0.35, now)
    gain.gain.exponentialRampToValueAtTime(MIN_EV, now + 0.3)

    osc.start(now)
    osc.stop(now + 0.3)
  }

  // --- Filtered white noise burst ---
  {
    const bufferSize = audioCtx.sampleRate * 0.5
    const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate)
    const data = buffer.getChannelData(0)
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1
    }

    const noise = audioCtx.createBufferSource()
    noise.buffer = buffer

    const filter = audioCtx.createBiquadFilter()
    filter.type = 'highpass'
    filter.frequency.value = 800

    const gain = audioCtx.createGain()
    gain.gain.setValueAtTime(baseGain * 0.5, now)
    gain.gain.exponentialRampToValueAtTime(MIN_EV, now + 0.4)

    noise.connect(filter)
    filter.connect(gain)
    gain.connect(masterGain)

    noise.start(now)
    noise.stop(now + 0.4)
  }

  // --- 2-3 crackle clicks (intensity >= 1) ---
  if (intensity >= 1) {
    const crackleCount = 2 + Math.floor(Math.random() * 2)
    for (let i = 0; i < crackleCount; i++) {
      const clickTime = now + Math.random() * 0.18
      const clickBuffer = audioCtx.createBuffer(1, audioCtx.sampleRate * 0.05, audioCtx.sampleRate)
      const clickData = clickBuffer.getChannelData(0)
      for (let j = 0; j < clickData.length; j++) {
        clickData[j] = (Math.random() * 2 - 1) * (1 - j / clickData.length)
      }

      const click = audioCtx.createBufferSource()
      click.buffer = clickBuffer
      const clickGain = audioCtx.createGain()
      clickGain.gain.value = baseGain * 0.25
      click.connect(clickGain)
      clickGain.connect(masterGain)
      click.start(clickTime)
    }
  }

  // --- Stereo panning (fallback-safe) ---
  try {
    const panner = audioCtx.createStereoPanner()
    panner.pan.value = pan
    masterGain.connect(panner)
    panner.connect(audioCtx.destination)
  } catch (e) {
    // StereoPannerNode not supported; masterGain already routes to compressor->destination
  }
}

export { initAudio, resumeAudio, playExplosion }
