'use strict'
// Keep the audio RNG separate from the match.
let ctxAudio, master
const samples = new Map()
const sampleRate = 32000
let variationSeed = 1427
function soundVariation() {
  variationSeed = (Math.imul(variationSeed, 1664525) + 1013904223) >>> 0
  return variationSeed / 4294967296
}
function audioDevice() {
  if (!data.sound) return
  try {
    if (!ctxAudio) {
      const Context = window.AudioContext || window.webkitAudioContext
      if (!Context) return
      ctxAudio = new Context({ latencyHint: 'interactive' })
      master = ctxAudio.createGain()
      master.connect(ctxAudio.destination)
    }
    if (ctxAudio.state === 'suspended' || ctxAudio.state === 'interrupted') ctxAudio.resume().catch(() => {})
    return ctxAudio
  } catch {
    // A device without an audio output must still be able to play.
    return null
  }
}
function setSound(enabled) {
  data.sound = enabled
  if (!enabled) stopCrowd()
  if (master) master.gain.setTargetAtTime(enabled ? 1 : 0, ctxAudio.currentTime, 0.004)
}
// Menu clicks and scores only. On-court impacts use the sample bank below.
function tone(freq = 600, duration = 0.065, vol = 0.034, end = freq, type = 'sine', delay = 0) {
  const ctxAudio = audioDevice()
  if (!ctxAudio) return
  const t = ctxAudio.currentTime + delay,
    o = ctxAudio.createOscillator(),
    v = ctxAudio.createGain()
  o.type = type
  o.frequency.setValueAtTime(freq, t)
  o.frequency.exponentialRampToValueAtTime(end, t + duration)
  v.gain.setValueAtTime(vol, t)
  v.gain.exponentialRampToValueAtTime(0.0001, t + duration)
  o.connect(v)
  v.connect(master)
  o.start(t)
  o.stop(t + duration)
}

// Independent takes from padded and thin paddles and the tabletop.
// [recording family, peak, playback rate, damping after contact (ms)].
// Cutting retains the sound of the room. A block cuts the ring short.
const voices = {
  j: ['brush', 0.69, 0.98, 98],
  c: ['brush', 0.77, 0.95, 118],
  k: ['soft', 0.57, 1.02, 21],
  h: ['brush', 0.72, 1.03, 146],
  o: ['soft', 0.57, 0.88, 124],
  l: ['soft', 0.89, 1.04, 80],
  p: ['brush', 0.78, 1.01, 106],
  v: ['hard', 0.85, 1.02, 61],
  x: ['hard', 0.97, 1.06, 112],
  i: ['snap', 0.87, 1.09, 19],
  b: ['hard', 0.76, 1.04, 30],
  m: ['snap', 0.77, 1.025, 42],
  y: ['snap', 0.59, 0.96, 33],
  u: ['soft', 0.38, 0.91, 26],
  n: ['brush', 0.56, 1.05, 47],
  ' ': ['soft', 0.59, 1.02, 61],
  1: ['brush', 0.62, 0.96, 71],
  2: ['soft', 0.51, 1.04, 29],
  3: ['hard', 0.7, 0.99, 70],
  4: ['brush', 0.66, 1.06, 60],
  f: ['snap', 0.31, 0.76, 10],
  table: ['table', 0.53, 1, 99],
  net: ['brush', 0.27, 0.67, 11],
  toss: ['soft', 0.19, 0.78, 12],
}
const takes = new Map()
const pcmCache = new Map()
function recordedPCM(name) {
  if (!pcmCache.has(name)) {
    // PCM avoids fetch/decodeAudioData latency and works from file://.
    const bytes = atob(recordings[name])
    const pcm = new Float32Array(bytes.length / 2)
    for (let i = 0; i < pcm.length; i++) {
      const lo = bytes.charCodeAt(2 * i)
      const hi = bytes.charCodeAt(2 * i + 1)
      pcm[i] = (lo + (hi >= 128 ? hi - 256 : hi) * 256) / 32768
    }
    pcmCache.set(name, pcm)
  }
  return pcmCache.get(name)
}
function impactSamples(key, rubberType = '', take = 0) {
  const [family, peak, , ring] = voices[key]
  const pips = rubberType === '正胶' || rubberType === '生胶'
  const source = recordedPCM((pips && (family === 'brush' || family === 'soft') ? 'snap' : family) + take)
  const pcm = new Float32Array(Math.round(sampleRate * 0.223))
  const damp = Math.exp(-1000 / (sampleRate * ring))
  const treble =
    rubberType === '长胶' ? 0.26 : rubberType === '生胶' ? 0.15 : rubberType === '正胶' ? 0.37 : 0
  let max = 0,
    bass = 0,
    envelope = 1
  for (let i = 0; i < source.length; i++) {
    const v = source[i]
    bass += 0.32 * (v - bass)
    pcm[i] = (v + treble * (v - bass)) * envelope
    if (i > sampleRate * 0.005) envelope *= damp
    max = Math.max(max, Math.abs(pcm[i]))
  }
  if (key === 'f') {
    // The two quiet taps of changing grip on the handle.
    const offset = Math.round(sampleRate * 0.041)
    for (let i = source.length - 1; i >= 0; i--) pcm[i + offset] += pcm[i] * 0.71
  }
  for (let i = 0; i < pcm.length; i++) pcm[i] *= peak / max
  return pcm
}
function audioBuffer(ctx, id, rate, load) {
  if (!samples.has(id)) {
    const pcm = load()
    const buffer = ctx.createBuffer(1, pcm.length, rate)
    buffer.getChannelData(0).set(pcm)
    samples.set(id, buffer)
  }
  return samples.get(id)
}
function playImpact(key, { type = '', level = 1, pitch = 1, pan = 0, delay = 0 } = {}) {
  const ctx = audioDevice()
  if (!ctx) return
  // Rotate takes across strokes with the same contact sound.
  const [family, , rate] = voices[key]
  const take = takes.get(family) || 0
  takes.set(family, (take + 1) % (family === 'table' ? 4 : 3))
  const id = key + ':' + type + (take ? ':' + take : '')
  const source = ctx.createBufferSource()
  source.buffer = audioBuffer(ctx, id, sampleRate, () => impactSamples(key, type, take))
  const gain = ctx.createGain()
  gain.gain.value = Math.min(1, level) * (0.955 + soundVariation() * 0.045)
  source.playbackRate.value = rate * pitch * (0.977 + 0.046 * soundVariation())
  source.connect(gain)
  if (ctx.createStereoPanner) {
    const panner = ctx.createStereoPanner()
    panner.pan.value = clamp(pan, -0.65, 0.65)
    gain.connect(panner)
    panner.connect(master)
  } else gain.connect(master)
  source.start(ctx.currentTime + delay)
}
let audience = null
function stopCrowd() {
  if (!audience) return
  const { source, volume } = audience
  audience = null
  const t = ctxAudio.currentTime
  volume.gain.setTargetAtTime(0, t, 0.026)
  source.stop(t + 0.14)
}
function setCrowd(enabled) {
  data.crowd = enabled
  if (!enabled) stopCrowd()
}
function playCrowd(level) {
  if (!data.crowd) return
  const ctx = audioDevice()
  if (!ctx) return
  stopCrowd()
  const source = ctx.createBufferSource()
  source.buffer = audioBuffer(ctx, 'crowd:' + level, 22050, () => recordedPCM(level))
  const volume = ctx.createGain()
  volume.gain.value = { clap: 0.27, cheer: 0.38, roar: 0.54 }[level]
  source.playbackRate.value = 0.962 + 0.058 * soundVariation()
  source.connect(volume)
  volume.connect(master)
  audience = { source, volume }
  source.onended = () => {
    if (audience?.source === source) audience = null
  }
  source.start(ctx.currentTime + 0.075)
}
function impactKey(ball) {
  if (ball.key) return ball.key
  if (ball.voice) return ball.voice
  if (ball.stroke)
    return (
      {
        touch: ball.depth < 0.44 ? 'u' : 'y',
        loop: 'p',
        punch: 'b',
        flick: 'i',
        smash: 'x',
        lob: 'o',
        chop: ball.back ? 'j' : 'c',
        side: 'h',
        block: 'y',
        drive: ball.label === '侧身反带' ? 'v' : 'l',
      }[ball.stroke] || 'l'
    )
  if (ball.serving) return { 侧下: '1', 急长奔球: '3', 侧上: '4' }[ball.label] || ' '
  if (ball.overhead || ball.speed >= 80) return 'x'
  return (
    {
      削球: ball.back ? 'j' : 'c',
      飘球: 'k',
      平击: 'b',
      高吊: 'p',
      侧身: 'v',
      机会球: 'o',
      劈长: 'y',
      短球: 'u',
      侧上: '4',
      侧下: '1',
    }[ball.label] || 'l'
  )
}
function racketSound(ball, distant = false, x = 0, delay = 0) {
  const force = clamp(ball.speed / 90, 0, 1)
  const rotation = clamp(Math.hypot(ball.spin, ball.side) / 6200, 0, 1)
  const touch = (ball.thick ?? 1.5) - 1.5
  playImpact(impactKey(ball), {
    type: ball.type,
    level: (distant ? 0.65 : 1) * (0.76 + 0.22 * force + 0.06 * rotation) * (ball.quality ?? 1),
    pitch: (distant ? 0.95 : 1) * (0.931 + 0.11 * force + 0.068 * rotation - 0.035 * touch),
    pan: x * 0.36,
    delay,
  })
}
function previewTechnique(key) {
  if (key === 'f') return playImpact('f')
  const info = techniques[key]
  const ball = strike({
    key,
    zone: info.feed === '短球' ? 0 : 1,
    back: backhand(key, info.x < 0, !info.feed),
    kit: data.kit,
    flip: false,
    incoming: info.feed && aiFeed(info.feed),
    skill: data.skills,
    quality: 1,
    aim: 0,
    serving: !info.feed,
  })
  racketSound(ball)
}
