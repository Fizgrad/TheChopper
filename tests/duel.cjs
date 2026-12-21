const { readFileSync } = require('node:fs')
const { runInNewContext } = require('node:vm')
const assert = require('node:assert/strict')
const { DuelMatch, fresh, courseKeys, position, duelBall, gear } = runInNewContext(
  ['model.js', 'engine.js', 'duel.js'].map((f) => readFileSync(f, 'utf8')).join('\n') +
    '\n;({DuelMatch,fresh,courseKeys,position,duelBall,gear})',
)
const plain = (x) => JSON.parse(JSON.stringify(x))
function setup(delay = 0) {
  const flight = [],
    done = [[], []],
    shots = []
  let now = 0
  const players = [0, 1].map((seat) => {
    const d = fresh()
    d.learned = [...courseKeys]
    const g = new DuelMatch(
      { mode: 'lan', seat, first: 0, diff: 1 },
      d,
      (event, m) => {
        if (event === 'wire') flight.push({ to: 1 - seat, when: now + delay, msg: plain(m) })
        if (event === 'end') done[seat].push(m)
        if (event === 'shot') shots.push([seat, m])
      },
      () => 0.5,
    )
    g.computer = () => assert.fail('No AI opponent in a LAN match')
    return g
  })
  const flush = () => {
    while (flight.length && flight[0].when <= now) {
      const { to, msg } = flight.shift()
      const ok = players[to].accept(msg)
      if (msg.kind !== 'move') assert(ok, JSON.stringify([msg, players[to].phase, players[to].total]))
    }
  }
  const tick = () => {
    flush()
    for (const p of players) p.run(0.01)
    now++
    flush()
  }
  const until = (fn, n = 600) => {
    for (let i = 0; i < n && !fn(); i++) tick()
    assert(fn(), JSON.stringify(players.map((g) => [g.phase, g.rally, g.points, g.reason])))
  }
  for (const g of players) g.announce()
  until(() => players.every((g) => g.readyToServe))
  return { players, flight, until, tick, flush, done, shots }
}
function mirrors(a, b) {
  assert.equal(a.f.dir, -b.f.dir)
  assert.equal(a.f.duration, b.f.duration)
  for (let i = 0; i <= 115; i++) {
    const p = position(a.f, i / 100, 0.93),
      q = position(b.f, i / 100, 0.93)
    assert([p.x, p.y, p.z].every(Number.isFinite))
    assert(Math.abs(p.x + q.x) + Math.abs(p.y - q.y) + Math.abs(p.z + q.z) < 1e-9)
  }
}
{
  const {
    players: [a, b],
    until,
    flight,
    tick,
    flush,
  } = setup()
  b.input(' ')
  b.input('3')
  assert.equal(b.phase, 'ready')
  a.input('q')
  a.input('1')
  const packet = flight.find((e) => e.msg.kind === 'stroke').msg
  for (const bad of [
    { ...packet, point: 6 },
    { ...packet, turn: -1 },
    { ...packet, target: 1.12 },
    { ...packet, pose: [0, 1] },
    { ...packet, ball: { ...packet.ball, speed: Infinity } },
    { ...packet, ball: { ...packet.ball, key: '__proto__' } },
    { ...packet, ball: { ...packet.ball, arc: null } },
    { ...packet, ball: { ...packet.ball, back: {} } },
    { kind: 'miss', turn: 0, point: 0 },
  ])
    assert.equal(b.accept(bad), false)
  assert.equal(b.phase, 'ready')
  flush()
  assert.equal(b.accept(packet), false)
  assert(a.f.land.x < 0 && b.f.land.x > 0)
  assert.equal(a.f.ball.side, -2550)
  mirrors(a, b)
  b.pointer = { x: 1.42, z: 0 }
  until(() => b.guide.ready)
  b.input('f')
  b.input('i')
  until(() => a.phase === 'in')
  assert.equal(a.f.ball.type, '反胶')
  assert.equal(a.f.ball.key, 'i')
  assert.equal(a.remoteFlip, true)
  assert.equal(b.rally, 2)
  mirrors(a, b)
  a.keys.add('a')
  a.input('Shift')
  for (let i = 0; i < 10; i++) tick()
  assert(b.botX > 0 && b.aiStamina < 100 && b.rivalBalance < 100)
  assert(!a.accept({ kind: 'miss', point: 0, turn: 2 }))
  assert(!b.accept({ kind: 'miss', point: 0, turn: 1 }))
  console.log('✓ 同码双方视角对称，侧下旋、倒板爆挑、跳步和体力同步，拒绝过期或损坏的回球')
}
{
  const {
    players: [a, b],
    until,
    flush,
  } = setup()
  a.input('3')
  flush()
  assert.equal(b.phase, 'toss')
  until(() => b.phase === 'in')
  assert.equal(b.f.ball.key, '3')
  mirrors(a, b)
  for (let k = 0; k < 32; k++) {
    const receiver = k % 2 === 0 ? b : a
    receiver.pointer = { x: receiver.contactX + 0.18, z: 1 }
    until(() => receiver.f.t >= receiver.inputAt - 0.04)
    receiver.input('j')
    until(() => receiver.phase === 'out')
    assert(Math.abs(receiver.f.ball.spin) <= 10000)
    mirrors(a, b)
  }
  assert.equal(a.stats.max, 33)
  assert.equal(b.stats.max, 33)
  console.log('✓ 高抛发球和 33 板连续削球，全程保持同一球路和回合数')
}
{
  const {
    players: [a, b],
    until,
    flush,
  } = setup()
  a.input(' ')
  until(() => a.phase === 'point' && b.phase === 'point')
  // One device finishes the score animation first, moves and stops before
  // the other browser can draw the new service positions.
  function step(player, count) {
    for (let i = 0; i < count; i++) {
      player.run(0.01)
      flush()
    }
  }
  step(b, 138)
  step(a, 100)
  assert(b.phase === 'ready' && a.phase === 'point')
  b.keys.add('d')
  step(b, 22)
  b.keys.clear()
  b.input('f')
  step(b, 5)
  step(a, 138)
  assert(a.readyToServe && b.readyToServe)
  assert(Math.abs(a.botX + b.x) < 0.001 && b.x > 0.6)
  assert.equal(a.remoteFlip, b.flip)
  a.input(' ')
  flush()
  assert.equal(b.phase, 'in')
  console.log('✓ 两台设备换分动画错开时，保留球友提前跑位和倒板后的最新状态')
}
{
  // No speed multiplier or untrusted counter is sent over the wire. Both
  // endpoints must derive the same count from the accepted stroke sequence.
  const { players, until } = setup(6)
  const [a, b] = players
  a.input(' ')
  until(() => b.phase === 'in')
  let last = 0
  for (let i = 1; i <= 12; i++) {
    const player = players[i % 2],
      other = players[1 - (i % 2)]
    const key = i === 10 ? 'j' : 'l'
    player.pointer = { x: player.contactX + (key === 'j' ? 0.2 : -0.2), z: 1 }
    until(() => player.receive(key).ready && player.f.t >= player.inputAt - 0.02)
    player.input(key)
    until(() => other.phase === 'in')
    const f = player.f
    mirrors(player, other)
    assert.equal(f.ball.drives, i < 10 ? i : i - 10)
    assert.equal(f.ball.drives, other.f.ball.drives)
    assert.equal(f.ball.speed, other.f.ball.speed)
    assert.equal(f.bounce, other.f.bounce)
    if (i <= 8) assert(f.ball.speed > last)
    if (i === 10) assert(f.ball.speed < last * 0.55)
    last = f.ball.speed
  }
  console.log('✓ 双人对拉十二板，逐板核对提速、反手削球降速、重新起板和两端回弹')
}
{
  const {
    players: [a, b],
    until,
  } = setup(4)
  a.input('e')
  a.input('1')
  until(() => b.phase === 'in')
  b.pointer = { x: b.contactX - 0.18, z: 0 }
  b.input('e')
  until(() => b.receive('l').ready)
  b.input('l')
  until(() => a.phase === 'in')
  assert(b.f.land.x < 0.78 && b.f.land.x > 0.5)
  assert.equal(a.f.land.x, -b.f.land.x)
  mirrors(a, b)
  console.log('✓ 侧下旋在接球者视角产生侧偏，两端的回球落点保持镜像')
}
for (const lag of [0, 3, 12]) {
  const { players, until, done, tick, flight } = setup(lag)
  const [a, b] = players
  for (let n = 0; n < 22; n++) {
    until(() => players.every((g) => g.phase === 'ready' && g.readyToServe))
    const server = n >= 20 ? n % 2 : Math.floor(n / 2) % 2
    assert.equal(a.server, server)
    assert.equal(b.server, 1 - server)
    const winner = n >= 20 ? 0 : n % 2
    players[server].input(' ')
    if (server !== winner) {
      const ret = players[winner]
      until(() => ret.phase === 'in' && ret.guide.ready)
      ret.input('l')
      until(() => ret.phase === 'out')
    }
    until(() => players.every((g) => g.phase === 'point' || g.phase === 'over'))
    assert.deepEqual(plain(a.points), plain(b.points).reverse())
    assert.equal(a.winner, winner)
    assert.equal(b.winner, 1 - winner)
    if (n !== 21) assert.notEqual(a.phase, 'over')
  }
  for (let i = 0; i < 20; i++) tick()
  assert.equal(flight.length, 0)
  assert.deepEqual(done, [[true], [false]])
  assert.equal(a.history[0], '12 : 10')
  assert.equal(b.history[0], '10 : 12')
  console.log('✓ 单程延迟 ' + lag * 10 + ' ms，打到 10 平后逐分换发，12 比 10 双方胜负只结算一次')
}
{
  const {
    players: [g],
  } = setup()
  g.d.skills.fill(4)
  for (let id = 4; id < gear.length; id++) {
    g.d.kit = [2, id, id, 2.2, 2.2]
    for (const key of courseKeys) {
      if (key === 'f') continue
      const serve = '1234'.includes(key)
      g.reset()
      if (!serve) {
        g.phase = 'in'
        g.f = {
          ball: { speed: 115, spin: 3300, depth: 0.9, arc: 0.42, wobble: 0, side: 0, chance: true },
          from: { x: 0, y: 0.4, z: -1.4 },
          to: { x: 0, z: 2.32 },
          dir: 1,
          t: 0.9,
          land: { x: 0, z: 0.9 },
          bounce: 0.62,
        }
      }
      g.hit(key, 1.06, serve)
      assert.equal(g.phase, 'out')
      assert(duelBall(g.f.ball, serve), 'valid ball rejected ' + key + ' ' + id)
    }
  }
  console.log('✓ 各类胶皮、极限海绵和满级进攻的击球参数均可正确传输')
}
