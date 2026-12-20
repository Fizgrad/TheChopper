'use strict'
// Keep only the most recent stroke on the player's match point. A forced
// error has two flights. Neither playback nor scrubbing advances the match.
function recordMatchBall(g, flight) {
  if (!g.paris || g.gamePoint !== 0 || g.sets[0] !== g.need - 1) return
  if (flight.dir === -1) {
    g.replay = {
      at: g.time,
      incoming: g.approach,
      shot: flight,
      steps: [],
      points: [...g.points],
      sets: [...g.sets],
      rally: g.rally,
    }
    recordFootwork(g)
  } else if (flight.ball.fault && g.replay) {
    g.replay.error = flight
    recordFootwork(g)
  } else {
    g.approach = flight
    g.replay = null
  }
}
function recordFootwork(g) {
  const clip = g.replay
  if (!clip || !['out', 'fault', 'over'].includes(g.phase)) return
  const t = g.time - clip.at
  const prev = clip.steps.at(-1)
  if (prev && t - prev.t < 1 / 120 && g.phase !== 'over') return
  clip.steps.push({
    t,
    x: g.x,
    z: g.z,
    botX: g.botX,
    botZ: g.botZ,
    flip: g.flip,
    lastFlip: g.lastFlip,
    footwork: g.footwork.map((step) => ({ ...step })),
  })
}
const replayRate = 0.35
const windUp = 0.19
function replayLength(clip) {
  if (!clip) return 0
  return (windUp + clip.shot.duration + (clip.error?.duration || 0)) / replayRate + 0.42
}
function replayStep(clip, t) {
  const i = clip.steps.findIndex((s) => s.t >= t)
  if (i < 0) return clip.steps.at(-1)
  if (!i) return clip.steps[0]
  const a = clip.steps[i - 1],
    b = clip.steps[i]
  const k = (t - a.t) / (b.t - a.t)
  const frame = { ...a, footwork: k < 0.5 ? a.footwork : b.footwork }
  for (const key of ['x', 'z', 'botX', 'botZ']) frame[key] = mix(a[key], b[key], k)
  return frame
}
function replayFrame(g, elapsed) {
  const clip = g.replay
  const { shot, error, incoming } = clip
  const t = elapsed * replayRate - windUp
  const reply = t - shot.duration
  const receiving = t < 0 && !!incoming
  const missed = !!error && reply >= 0
  const flight = receiving ? incoming : missed ? error : shot
  const progress = receiving ? incoming.t + t / incoming.duration : (missed ? reply : t) / flight.duration
  const f = { ...flight, t: clamp(progress, 0, receiving ? incoming.t : 1) }
  const frame = { ...g, ...replayStep(clip, t), f, time: clip.at + t, hop: null }
  return { frame, t, reply }
}
