const { readFileSync } = require('node:fs')
const { runInNewContext } = require('node:vm')
const assert = require('node:assert/strict')
const { Match, fresh, position, aiFeed, rallyPlan, rivals, strokeStyle, rivalStyle } = runInNewContext(
  ['model.js', 'engine.js', 'motion.js'].map((file) => readFileSync(file, 'utf8')).join('\n') +
    '\n;({Match,fresh,position,aiFeed,rallyPlan,rivals,strokeStyle,rivalStyle})',
)
function game(ai, diff = 2, roll = 0.6) {
  const d = { ...fresh(), learned: ['j', 'l', 'x', 'k'] }
  return new Match({ mode: 'quick', ai, diff }, d, undefined, () => roll)
}
const close = (a, b) => assert(Math.abs(a - b) < 1e-8, a + ' vs ' + b)
for (let ai = 0; ai < rivals.length - 1; ai++) {
  const g = game(ai)
  const serves = new Set()
  const pool = g.style.serves
  for (let i = 0; i < pool.length; i++) {
    g.points = [2, 0]
    g.reset()
    g.rand = () => (i + 0.5) / pool.length
    g.input(' ')
    const f = g.f
    assert(f.dir === 1 && f.ball.serving && f.ball.voice)
    const first = position(f, f.firstBounce * f.bounce)
    const second = position(f, f.bounce)
    assert(first.z < 0 && first.z >= -1 && second.z > 0 && second.z <= 1)
    close(first.y, 0)
    close(second.y, 0)
    assert(position(f, (f.bounce * f.from.z) / (f.from.z - f.land.z)).y > 0.32)
    serves.add(f.ball.label)
  }
  assert(serves.size >= 3)
  const first = g.f.ball.label
  g.reset()
  g.input(' ')
  assert.notEqual(first, g.f.ball.label)
}
console.log('✓ 六种发球组合均有长短变化，每一招先后触及双方台面，同组发球变化手法')

const heavy = { key: 'j', quality: 1, depth: 0.86, spin: -4720, side: 0 }
const dead = { ...heavy, key: 'k', spin: -80 }
const short = { ...heavy, key: 'u', depth: 0.24, spin: -1330 }
function play(g, shot, x = -0.55) {
  const plan = rallyPlan(g, shot, x)
  g.f = { ball: plan.ball }
  return plan
}
{
  const flame = game(0)
  assert.equal(play(flame, heavy).ball.stroke, 'loop')
  assert(play(flame, dead).ball.body)
  assert.equal(play(flame, short).ball.stroke, 'flick')
  const change = game(1)
  change.z = 1
  assert.equal(play(change, heavy).ball.stroke, 'loop')
  change.z = 1.8
  assert(play(change, dead).ball.depth < 0.44)
  change.z = 0
  assert(play(change, dead).ball.depth > 0.9)
  const quick = game(2)
  assert.equal(play(quick, short).ball.stroke, 'flick')
  assert(Math.abs(play(quick, dead).ball.spin) < 300)
  assert(play(quick, heavy).ball.spin < -1000)
  assert.equal(play(quick, { ...dead, spin: 4400 }).ball.label, '借力快带')
  const pivot = game(3)
  const active = play(pivot, heavy, 0.78)
  assert(active.ball.pivot && !active.back)
  pivot.botX = -0.64
  assert(play(pivot, heavy, 0.78).back)
  const pen = game(4)
  pen.f = { ball: { serving: true } }
  assert.equal(play(pen, dead).ball.label, '第三板抢攻')
  pen.z = 1
  assert(play(pen, heavy).ball.depth < 0.44)
  assert(play(pen, short).ball.depth > 0.88)
  const chop = game(5)
  assert(play(chop, { ...dead, spin: 4900 }).ball.spin < -6000)
  assert(Math.abs(play(chop, dead).ball.spin) < 200)
  chop.exp = true
  chop.receives = 10
  chop.points = [1, 0]
  assert.equal(play(chop, heavy).ball.stroke, 'drive')
}
console.log('✓ 起板追身、拉吊调动、近台快带、侧身让位、直板第三板和轮换时抢攻均由球路触发')

// Identical opportunities with independent controls for the player's placement,
// the rival's actual stance at impact, and the two random choices.
function attack({
  ai = 0,
  diff = 2,
  x = 0.43,
  z = 1,
  stamina = 70,
  aim = 1,
  key = 'l',
  level = 0,
  roll = 0.01,
  style = 0.001,
  balance = 100,
} = {}) {
  const g = game(ai, diff)
  Object.assign(g, { botX: x, botZ: z, aiStamina: stamina, rhythm: 0, stunned: true, balance })
  g.d.skills[3] = level
  g.launch(1, aiFeed('机会球'), 0.36)
  g.f.t = g.inputAt
  g.x = g.contactX - 0.25
  g.input(aim < 0 ? 'q' : 'e')
  let draws = 0
  g.rand = () => (draws++ ? style : roll)
  g.input(key)
  assert(g.phase === 'out' && g.f.ball.chanceHit && g.f.defense)
  return g
}
const odds = (options) => attack(options).f.defense
for (const aim of [-1, 1]) {
  const good = odds({ x: aim * 0.43, aim })
  const wide = odds({ x: -aim * 0.43, aim })
  const elbow = odds({ x: aim * 0.78, aim })
  assert.equal(wide.space, '空当')
  assert.equal(elbow.space, '追身')
  assert(good.rate > wide.rate + 0.15 && good.counter > wide.counter)
  assert(good.rate > elbow.rate && good.counter > elbow.counter)
  assert(odds({ aim, x: -1.3 * aim, diff: 0 }).rate === 0)
}
assert(odds({ z: 1 }).rate > odds({ z: 0 }).rate)
assert(odds({ stamina: 95 }).rate > odds({ stamina: 15 }).rate)
assert(odds({ balance: 50 }).rate > odds().rate)
assert(odds({ diff: 3 }).rate > odds({ diff: 0 }).rate)
assert(odds({ ai: 0 }).counter > odds({ ai: 5 }).counter)
assert(odds({ level: 4 }).rate > 0)
assert.equal(odds({ level: 4, key: 'x' }).rate, 0)
console.log('✓ 同球左右换线、追身、纵深、体力、发力质量、难度、流派影响回击和对拉，满级拉球仍可被救回')

for (const aim of [-1, 1]) {
  let saved = 0
  const expected = odds({ aim })
  for (let n = 0; n < 100; n++) {
    const g = attack({ aim, roll: (n + 0.5) / 100 })
    const f = g.f
    g.run(f.duration * (f.bounce + 0.01))
    assert.equal(g.phase, 'out')
    assert.equal(g.total, 0)
    // Changing the next target or player position cannot move a struck ball.
    g.input(aim < 0 ? 'e' : 'q')
    g.keys.add('a')
    g.run(f.duration * 0.5)
    if (g.phase === 'in') {
      saved++
      assert.equal(g.total, 0)
      assert.equal(g.f.saved, f.defense)
      assert.deepEqual(g.f.from, position(f, 1))
    } else {
      assert.equal(g.phase, 'point')
      assert.equal(g.points[0], 1)
      assert.equal(g.stats.attacks, 1)
    }
  }
  assert.equal(saved, Math.round(expected.rate * 100))
}
console.log('✓ 左右落点各遍历 100 个概率区间，真实救回次数符合显示值，落台后不重复判胜')

for (const style of [0, 0.999]) {
  const g = attack({ style })
  const f = g.f
  const cue = rivalStyle(g)
  while (g.phase === 'out') g.run(1 / 120)
  const b = g.f.ball
  assert.equal(strokeStyle(b), cue)
  assert.equal(b.back, f.botBack)
  assert(!g.stunned && g.rhythm > 0)
  assert.equal(g.stats.attacks, 0)
  if (style) {
    assert(b.lob && b.chance && b.arc > 1.5 && b.depth > 0.85 && b.speed < 30)
    assert(g.f.run.z > 1.5)
  } else {
    assert(b.counter && !b.chance && b.speed > 60 && b.spin > 2500 && b.arc < 0.5)
    g.input('x')
    assert.equal(g.phase, 'in')
  }
  g.f.t = g.inputAt
  g.x = g.contactX - 0.26
  g.input(style ? 'x' : 'l')
  assert.equal(g.phase, 'out')
  assert.equal(g.f.ball.key, style ? 'x' : 'l')
}
for (const dt of [1 / 30, 1 / 60, 1 / 144]) {
  const g = attack({ aim: -1, x: 1.25, diff: 0, roll: 0 })
  const f = g.f
  const x = g.botX
  g.run(f.run.delay)
  close(g.botX, x)
  while (g.phase === 'out') g.run(dt)
  assert.equal(g.phase, 'point')
  assert(g.botX > f.botGoal + 0.28)
  close(Math.hypot(g.botX - x, (g.botZ - f.run.startZ) * 0.58), f.run.range)
}
console.log('✓ 放高球可续扣，对拉可续拉，预备与出手一致，30/60/144 帧均无超速追球')
