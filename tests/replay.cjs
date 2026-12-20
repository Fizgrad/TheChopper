const { readFileSync } = require('node:fs')
const { runInNewContext } = require('node:vm')
const assert = require('node:assert/strict')
const {
  Match,
  fresh,
  parisFinal,
  recordMatchBall,
  recordFootwork,
  replayFrame,
  replayLength,
  replayRate,
  windUp,
  position,
  aiFeed,
} = runInNewContext(
  ['model.js', 'engine.js', 'replay.js'].map((f) => readFileSync(f, 'utf8')).join('\n') +
    '\n;({Match,fresh,parisFinal,recordMatchBall,recordFootwork,replayFrame,replayLength,replayRate,windUp,position,aiFeed})',
)
const point = (fault = false, eligible = true) => {
  let g = new Match(
    { mode: 'classic', ...parisFinal, chapter: 0 },
    fresh(),
    (type, f) => {
      if (type === 'shot') recordMatchBall(g, f)
      if (type === 'end') recordFootwork(g)
    },
    () => 0.8,
  )
  g.points = [10, 9]
  g.sets = [eligible ? 3 : 2, 3]
  g.reset()
  g.launch(1, aiFeed(fault ? '爆冲' : '机会球'), fault ? -0.32 : 0.35)
  g.f.t = g.inputAt
  g.time = 1.3
  const received = position(g.f, g.f.t)
  if (fault) g.aiStamina = 0
  g.input(fault ? 'j' : 'l')
  assert.equal(g.phase, 'out')
  assert.deepEqual(g.f.from, received)
  // A real move after ball contact must still be visible on playback.
  g.keys.add('a')
  for (let i = 0; i < 220 && !['point', 'over'].includes(g.phase); i++) {
    g.run(0.01)
    recordFootwork(g)
  }
  return g
}
const close = (actual, expected) => {
  for (const key of ['x', 'y', 'z']) assert(Math.abs(actual[key] - expected[key]) < 1e-6, key)
}
assert.equal(point(false, false).replay, null)
for (const fault of [false, true]) {
  const g = point(fault)
  assert.equal(g.phase, 'over')
  assert.deepEqual([...g.sets], [4, 3])
  const { shot, error, incoming } = g.replay
  assert.equal(!!error, fault)
  const before = JSON.stringify(g)
  const at = (t) => replayFrame(g, (windUp + t) / replayRate).frame
  const ballAt = (t) => {
    const { f } = at(t)
    return position(f, f.t)
  }
  close(ballAt(-0.1), position(incoming, incoming.t - 0.1 / incoming.duration))
  close(ballAt(0), shot.from)
  close(ballAt(shot.duration * shot.bounce), shot.land)
  close(ballAt(shot.duration), position(shot, 1))
  assert(at(0.4).x < at(0).x)
  assert.equal(at(0).flip, g.replay.steps[0].flip)
  if (fault) {
    assert.equal(error.ball.fault, 'net')
    close(ballAt(shot.duration + error.duration * 0.76), position(error, 0.76))
  }
  const length = replayLength(g.replay)
  assert(length > 2.5 && length < 7.2)
  for (let t = 0; t <= length; t += 1 / 120) {
    const { frame } = replayFrame(g, t)
    const p = position(frame.f, frame.f.t)
    assert([p.x, p.y, p.z, frame.x, frame.z, frame.botX, frame.botZ].every(Number.isFinite))
  }
  assert.equal(JSON.stringify(g), before)
  g.reset()
  assert(!g.replay && !g.approach)
}
console.log('✓ 制胜球逐帧校验来球衔接、触球、落台、对手下网与双方脚步，慢放不改变比赛状态')
