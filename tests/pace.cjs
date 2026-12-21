const { readFileSync } = require('node:fs')
const { runInNewContext } = require('node:vm')
const assert = require('node:assert/strict')
const {
  Match,
  fresh,
  feeds,
  aiFeed,
  position,
  flightClock,
  contactTime,
  driveLimit,
  accelerate,
  driveFactor,
  courseKeys,
} = runInNewContext(
  ['model.js', 'engine.js'].map((file) => readFileSync(file, 'utf8')).join('\n') +
    '\n;({Match,fresh,feeds,aiFeed,position,flightClock,contactTime,driveLimit,accelerate,driveFactor,courseKeys})',
)
const close = (a, b) => assert(Math.abs(a - b) < 1e-8, a + ' vs ' + b)
const profile = () => ({ ...fresh(), learned: [...courseKeys] })
const player = (cfg = {}) => new Match({ mode: 'quick', ...cfg }, profile(), undefined, () => 0.5)
function intercept(g, key) {
  assert.equal(g.phase, 'in')
  g.x = g.contactX + (key === 'j' ? 0.2 : -0.2)
  g.f.t = g.inputAt
  assert(g.receive(key).ready)
  g.input(key)
  assert.equal(g.phase, 'out')
  const f = g.f
  const p = position(f, f.bounce)
  close(p.x, f.land.x)
  close(p.y, 0)
  close(p.z, f.land.z)
  assert(Math.abs(p.x) <= 0.95 && Math.abs(p.z) <= 0.97)
  assert(position(f, (f.bounce * f.from.z) / (f.from.z - f.land.z)).y >= 0.35499)
  return f
}
{
  const g = player({ mode: 'lab', feed: feeds.indexOf('对拉') })
  g.start()
  let previous = 0
  const clock = [Infinity, Infinity]
  for (let i = 1; i <= driveLimit + 4; i++) {
    const f = g.f
    assert.equal(f.ball.drives, i)
    if (i <= driveLimit) {
      assert(f.ball.speed > previous)
      assert(f.duration < clock[i % 2])
    } else {
      assert.equal(driveFactor(i), driveFactor(driveLimit))
      assert(f.duration > 0.39 && f.ball.speed <= previous)
    }
    clock[i % 2] = f.duration
    previous = f.ball.speed
    if (f.dir === 1) intercept(g, 'l')
    else g.run(f.duration)
  }
  assert(previous > 94)
  const cut = intercept(g, 'j')
  assert.equal(cut.ball.drives, 0)
  assert(cut.ball.speed < 40 && cut.duration > 0.85)
  g.run(cut.duration)
  assert.equal(g.f.ball.drives, 1)
  assert.equal(g.f.ball.speed, 65)
  assert.equal(g.success, 7)
  g.run(3)
  assert.equal(g.phase, 'point')
  g.run(2)
  assert.equal(g.f.ball.drives, 1)
  console.log('✓ 连续对拉逐板加速到第八板，削球、失分均重置，发球机可连续练习')
}
{
  const g = player({ ai: 0, diff: 2 })
  g.rand = () => 0.56
  g.input(' ')
  assert.equal(g.f.ball.drives, 0)
  for (let i = 1; i <= 6; i++) {
    if (i % 2) g.run(g.f.duration)
    else intercept(g, 'l')
    assert.equal(g.f.ball.drives, i)
  }
  g.reset()
  g.input(' ')
  assert.equal(g.f.ball.drives, 0)
  const prior = { drives: 5, speed: 100 }
  for (const key of ['j', 'c', 'k', 'h', 'p', 'u', 'o', 'n', 'm']) {
    const b = { key, speed: 60 }
    accelerate(b, prior)
    if (key === 'm') assert(b.drives === 6 && b.speed > 60)
    else assert.equal(b.drives, 0)
  }
  for (const type of ['block', 'loop', 'chop', 'lob', 'touch']) {
    const b = { stroke: type, speed: 44 }
    accelerate(b, prior)
    assert.equal(b.drives, 0)
    assert.equal(b.speed, 44)
  }
  console.log('✓ 实战双方共用提速板数，推挡、摆短、高吊、放高球等变节奏手法中止提速')
}
{
  const flight = (spin) => {
    const ball = { ...aiFeed('平击'), spin }
    return {
      ...flightClock(ball, 1),
      ball,
      dir: 1,
      from: { x: 0, y: 0.4, z: -1.45 },
      land: { x: 0.5, z: ball.depth, y: 0 },
      to: { x: 0.8, z: 2.32, y: 0 },
    }
  }
  const top = flight(5400),
    dead = flight(0),
    back = flight(-5400)
  const arrival = (f, z) => f.duration * contactTime(f, z)
  for (const f of [top, back]) {
    close(f.bounce * f.duration, dead.bounce * dead.duration)
    close(position(f, f.bounce).x, dead.land.x)
    close(position(f, f.bounce).y, 0)
  }
  for (const z of [0, 1, 2]) {
    assert(arrival(top, z) < arrival(dead, z))
    assert(arrival(dead, z) < arrival(back, z))
  }
  const t = dead.duration * 0.8
  const at = (f) => position(f, t / f.duration)
  assert(at(top).z > at(dead).z && at(dead).z > at(back).z)
  assert(at(top).y > at(dead).y && at(dead).y > at(back).y)
  console.log('✓ 同速同弧线的第一落点与时间一致，落台后上旋前冲、下旋减速，三区接球时刻随之改变')
}
function returnBall(spin, side, key = 'l', flip = false, late = false) {
  const g = player({ mode: 'lab' })
  g.z = 1
  g.flip = flip
  g.launch(1, { ...aiFeed('平击'), spin, side }, 0.12)
  g.input('e')
  if (!late) return intercept(g, key)
  g.x = g.contactX - 0.22
  g.f.intercept = g.inputAt
  g.f.t = g.inputAt + 0.94 * g.window
  g.x = g.contactX - 0.22
  assert(g.receive(key).ready && g.guide.ready)
  g.input(key)
  assert.equal(g.phase, 'out')
  return g.f
}
{
  const [top, dead, back] = [5200, 0, -5200].map((s) => returnBall(s, 0).ball)
  assert(top.speed > dead.speed && dead.speed > back.speed)
  assert(top.depth > dead.depth && dead.depth > back.depth)
  assert(back.arc > dead.arc && back.spin > dead.spin)
  const cut = returnBall(5200, 0, 'j').ball
  assert(cut.spin < -3800 && cut.response === '长胶借转')
  const left = returnBall(0, 3300),
    right = returnBall(0, -3300)
  assert(left.land.x < 0.69 && right.land.x > 0.87)
  close(0.78 - left.land.x, right.land.x - 0.78)
  assert(returnBall(0, 3300, 'l', true).land.x > left.land.x)
  assert(returnBall(0, 3300, 'l', false, true).land.x < left.land.x)
  const f = returnBall(0, -4800, 'l', false, true)
  assert(f.land.x <= 0.95 && position(f, f.bounce).y === 0)
  console.log('✓ 同一拉球受来球转向影响，侧旋改变回球落点。站稳和长胶减轻侧偏，绿区末端也有效')
}
