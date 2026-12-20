'use strict'
// All effects are synthesised locally. Keep the audio RNG separate from the match.
let ctxAudio, master
const samples = new Map()
const sampleRate = 44100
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

// Wood resonance (Hz), body, shell (Hz), click, brush, brush decay (ms),
// low punch, ring time (ms), peak. Soft touches leave more of the ball's
// hollow tone, while heavy cuts stretch the noise of the rubber on the ball.
const voices = {
  j: [825, 0.72, 2740, 0.6, 0.87, 17, 0.28, 10, 0.69],
  c: [739, 0.81, 2520, 0.58, 0.95, 21, 0.4, 12, 0.74],
  k: [993, 0.64, 3110, 0.79, 0.15, 7, 0.22, 13, 0.57],
  h: [879, 0.6, 2960, 0.55, 1.08, 24, 0.3, 11, 0.69],
  o: [640, 0.66, 2160, 0.49, 0.32, 20, 0.46, 16, 0.59],
  l: [1070, 1.0, 2910, 0.89, 0.56, 10, 0.68, 14, 0.86],
  p: [939, 0.87, 2780, 0.74, 0.73, 15, 0.54, 12, 0.76],
  v: [1155, 0.98, 3150, 1.08, 0.46, 9, 0.88, 13, 0.9],
  x: [1244, 1.15, 3530, 1.4, 0.32, 6, 1.34, 16, 0.98],
  i: [1440, 0.86, 3720, 1.32, 0.31, 6, 0.51, 8, 0.86],
  b: [1320, 0.96, 3220, 1.04, 0.51, 7, 0.54, 9, 0.81],
  m: [1250, 0.74, 3600, 0.92, 0.8, 9, 0.37, 8, 0.75],
  y: [954, 0.8, 3100, 0.77, 0.31, 10, 0.18, 9, 0.63],
  u: [736, 0.4, 2380, 0.68, 0.12, 7, 0.13, 8, 0.42],
  n: [1100, 0.56, 3320, 0.69, 0.66, 13, 0.17, 8, 0.6],
  ' ': [881, 0.76, 2680, 0.76, 0.15, 7, 0.27, 10, 0.6],
  1: [792, 0.67, 2660, 0.63, 0.74, 13, 0.27, 11, 0.64],
  2: [982, 0.55, 2940, 0.76, 0.1, 6, 0.2, 13, 0.52],
  3: [1190, 0.95, 3280, 0.97, 0.26, 7, 0.61, 12, 0.8],
  4: [1040, 0.77, 3150, 0.7, 0.68, 10, 0.31, 12, 0.67],
  f: [561, 0.71, 1910, 0.15, 0.6, 11, 0.12, 5, 0.39],
  table: [489, 0.55, 2420, 0.88, 0.05, 3, 0.26, 17, 0.48],
  net: [370, 0.22, 1370, 0.12, 0.73, 19, 0.18, 6, 0.35],
  toss: [662, 0.28, 2110, 0.17, 0.44, 9, 0.12, 5, 0.2],
}
function impactSamples(key, rubberType = '') {
  const [wood, body, bell, click, brush, scrape, punch, ring, peak] = voices[key]
  const long = rubberType === '长胶'
  const hard = rubberType === '正胶' || rubberType === '生胶'
  const board = wood * (hard ? 1.1 : long ? 0.92 : 1)
  const plastic = click * (hard ? 1.26 : long ? 1.1 : 1)
  const rub = brush * (hard ? 0.75 : long ? 1.19 : 1)
  const length = Math.ceil(sampleRate * 0.223)
  const pcm = new Float32Array(length)
  let seed = (wood * 2767 + bell) | 0
  const noise = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 2147483648 - 1
  }
  const ms = sampleRate / 1000
  // Inharmonic modes excited by one short impulse. The first couple of
  // milliseconds are slightly sharper while the ball is still compressed.
  function mode(hz, gain, decay, offset = 0) {
    let phase = 0
    const step = (2 * Math.PI * hz) / sampleRate
    const start = Math.round(offset * ms)
    const end = Math.min(length, start + Math.ceil(6 * ms * decay))
    for (let i = start; i < end; i++) {
      const t = (i - start) / ms
      phase += step * (1 + 0.1 * Math.exp(-t / 1.8))
      pcm[i] += Math.sin(phase) * gain * Math.exp(-t / decay)
    }
  }
  mode(board * 0.39, punch * 0.89, ring * 0.84, 0.36)
  mode(board * 0.64, body * 0.39, ring * 0.65, 0.17)
  mode(board, body * 0.78, ring, 0.06)
  mode(board * 1.56, body * 0.52, ring * 0.65, 0.15)
  mode(board * 1.98, body * 0.24, ring * 0.53, 0.38)
  mode(bell, plastic * 0.52, ring * 0.78)
  mode(bell * 1.27, plastic * 0.36, 4.4, 0.23)
  mode(bell * 1.89, plastic * 0.24, 2.8)
  if (long) mode(board * 1.72, 0.29, 5.8, 3.3)
  if (key === 'f') mode(996, 0.61, 5, 41)
  // Band-limited friction and a very short broad-band crack. Granular
  // modulation keeps the edge of a cut rough, even on small speakers.
  let fast = 0,
    slow = 0,
    grit = 0
  for (let i = 0; i < length; i++) {
    const t = i / ms
    const n = noise()
    fast += (n - fast) * 0.58
    slow += (fast - slow) * 0.16
    grit += (n - grit) * 0.037
    const edge = (n - slow) * (0.7 * plastic + 0.4 * punch) * Math.exp(-t / 1.65)
    const hiss = (fast - slow) * (1.05 + 1.9 * grit) * rub * (1 - Math.exp(-t / 2.4)) * Math.exp(-t / scrape)
    pcm[i] = Math.tanh((pcm[i] + edge + hiss) * 0.89) * Math.min(1, t * 12)
  }
  // Damped early reflections in a small gym, baked into each cached sample.
  for (const [offset, amount] of [
    [8.7, 0.12],
    [15.9, -0.092],
    [27.3, 0.08],
    [43.1, -0.052],
    [63.5, 0.029],
  ]) {
    const delay = Math.round(offset * ms)
    let wall = 0
    for (let i = delay; i < length; i++) {
      wall += (pcm[i - delay] - wall) * 0.45
      pcm[i] += wall * amount
    }
  }
  let high = 0
  for (let i = 0; i < length; i++) high = Math.max(high, Math.abs(pcm[i]))
  for (let i = 0; i < length; i++) pcm[i] *= (peak / high) * Math.min(1, (length - 1 - i) / (ms * 12))
  return pcm
}
function playImpact(key, { type = '', level = 1, pitch = 1, pan = 0, delay = 0 } = {}) {
  const ctx = audioDevice()
  if (!ctx) return
  const id = key + ':' + type
  let buffer = samples.get(id)
  if (!buffer) {
    const pcm = impactSamples(key, type)
    buffer = ctx.createBuffer(1, pcm.length, sampleRate)
    buffer.getChannelData(0).set(pcm)
    samples.set(id, buffer)
  }
  const source = ctx.createBufferSource()
  source.buffer = buffer
  const gain = ctx.createGain()
  gain.gain.value = Math.min(1, level) * (0.955 + soundVariation() * 0.045)
  source.playbackRate.value = pitch * (0.974 + 0.052 * soundVariation())
  source.connect(gain)
  if (ctx.createStereoPanner) {
    const panner = ctx.createStereoPanner()
    panner.pan.value = clamp(pan, -0.65, 0.65)
    gain.connect(panner)
    panner.connect(master)
  } else gain.connect(master)
  source.start(ctx.currentTime + delay)
}
function impactKey(ball) {
  if (ball.key) return ball.key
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
