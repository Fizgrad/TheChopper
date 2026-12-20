const { readFileSync } = require('node:fs')
const vm = require('node:vm')
const assert = require('node:assert/strict')
const { Match, fresh, position, aiFeed, rubber, strike, shots, serves, ladder } = vm.runInNewContext(
  ['model.js', 'engine.js'].map((f) => readFileSync(f, 'utf8')).join('\n') +
    '\n;({Match,fresh,position,aiFeed,rubber,strike,shots,serves,ladder})',
)
function test(name, fn) {
  fn()
  console.log('✓', name)
}
function rng(seed = 4) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
}
function create(options = {}, d = fresh(), seed = 1) {
  return new Match({ mode: 'quick', ...options }, d, undefined, rng(seed))
}
function pick(g) {
  if (g.phase === 'ready') {
    if (g.drill === 2) {
      g.input('f')
      g.input(g.taskSpin)
    } else g.input(' ')
  }
  if (g.phase !== 'in') return
  if (g.drill === 0 && g.trials % 2) g.keys.add('s')
  else g.keys.clear()
  if (g.drill === 1) g.aim = Math.sign(g.target)
  if (g.f.t < g.inputAt - 0.08 || g.queue) return
  const b = g.f.ball
  const key =
    ['j', 'i', 'j', 'o', g.lastFeed === '平击' ? 'k' : 'j'][g.drill] ||
    (b.chance ? 'l' : b.depth < 0.44 ? 'i' : g.last?.key === 'j' ? 'k' : 'j')
  g.input(key)
}
function complete(g, policy = pick) {
  for (let i = 0; i < 150000 && g.phase !== 'over'; i++) {
    policy(g)
    g.run(0.02)
    assert(g.stamina >= 0 && g.stamina <= 100)
    assert(g.balance >= 0 && g.balance <= 100)
  }
  assert.equal(g.phase, 'over')
  return g
}
test('正反胶皮、海绵随倒板交换', () => {
  const kit = fresh().kit
  assert.equal(rubber(kit, false, false).type, '反胶')
  assert.equal(rubber(kit, true, false).type, '长胶')
  assert.equal(rubber(kit, true, true).thick, 1.5)
})
test('长胶借转、反胶主动摩擦、生胶弹击、海绵增速', () => {
  const d = fresh(),
    take = (incoming, key = 'j', back = true) =>
      strike({
        key,
        zone: 1,
        back,
        kit: d.kit,
        flip: false,
        incoming: aiFeed(incoming),
        skill: d.skills,
        quality: 1,
        aim: 1,
        serving: false,
      })
  assert(take('爆冲').spin < take('平击').spin - 3000)
  assert(take('平击', 'j', false).spin < -4000)
  assert(Math.abs(take('爆冲', 'k').spin) < 300)
  const soft = take('短球', 'i')
  d.kit[2] = 6
  assert(take('短球', 'i').speed > soft.speed)
  const fast = take('短球', 'i').speed
  d.kit[4] = 2
  assert(take('短球', 'i').speed > fast)
})
test('所有手法在落点触台，过网不穿网', () => {
  for (let key of Object.keys(shots)) {
    for (let zone = 0; zone < 3; zone++)
      for (let flip of [true, false])
        for (const t of [0.76, 0.9, 1.12]) {
          const g = create({ mode: 'lab' })
          g.start()
          g.z = zone
          g.f.t = t
          g.flip = flip
          g.hit(key, 1, false)
          const f = g.f
          assert.equal(position(f, f.bounce).y, 0)
          const cross = f.from.z / (f.from.z - f.land.z)
          assert(position(f, cross * f.bounce).y > 0.319, key)
          for (const r of [0, 0.3, 0.6, 0.87, 1]) {
            const p = position(f, r)
            assert(Number.isFinite(p.x + p.y + p.z))
          }
        }
  }
  for (const key in serves) {
    const g = create()
    g.start(key)
    if (key === 'l') {
      assert.equal(g.phase, 'toss')
      g.input('f')
      for (let j = 0; j < 32; j++) g.run(0.02)
      assert(g.f.ball.flipUsed)
    }
    const f = g.f
    assert(Math.abs(position(f, f.bounce * f.firstBounce).y) < 1e-8)
    assert(position(f, f.bounce * f.firstBounce).z > 0 && position(f, f.bounce).z < 0)
  }
})
test('每两分交换、10 平后轮发、净胜两分和决胜局', () => {
  const g = create({ games: 3 })
  assert.equal(g.server, 0)
  g.finish(0, '')
  assert.equal(g.server, 0)
  g.finish(1, '')
  assert.equal(g.server, 1)
  g.points = [10, 10]
  assert.equal(g.server, 0)
  g.finish(0, '')
  assert.equal(g.server, 1)
  assert.equal(g.sets[0], 0)
  g.finish(0, '')
  assert.equal(g.sets[0], 1)
  assert.equal(g.server, 1)
  g.points = [4, 10]
  g.finish(1, '')
  assert.equal(g.sets[1], 1)
  g.points = [10, 9]
  g.finish(0, '')
  assert.equal(g.phase, 'over')
  assert.equal(g.history.length, 3)
})
test('轮换发球按接发方的合法回击计数', () => {
  const g = create({ challenge: 2, ai: 5 })
  const s = g.server
  for (let i = 0; i < 12; i++) {
    assert(!g.checkExp(s))
    assert(!g.checkExp(1 - s))
  }
  assert(g.checkExp(1 - s))
  assert.equal(g.winner, 1 - s)
  assert.equal(g.server, 1 - s)
})
test('完成每项八球训练，试拍室连续供球', () => {
  for (let i = 0; i < 5; i++) {
    const g = complete(create({ mode: 'train', drill: i }))
    assert.equal(g.success, 8, 'drill ' + i)
  }
  const g = create({ mode: 'lab', feed: 0 })
  for (let i = 0; i < 1000; i++) {
    pick(g)
    g.run(0.02)
  }
  assert(g.trials >= 5)
  assert.equal(g.success, g.trials)
})
test('提前挥拍提示、近台限制、手动失位、放高球救险', () => {
  const g = create({ mode: 'lab', feed: 0 })
  g.d.assist = false
  g.start()
  g.input('j')
  assert(g.notice)
  g.f.t = g.inputAt
  g.input('i')
  g.run(0.01)
  assert.equal(g.phase, 'in')
  g.x = 0.75
  g.input('k')
  g.run(0.01)
  assert.equal(g.phase, 'in')
  g.input('o')
  g.run(0.01)
  assert.equal(g.phase, 'out')
  assert.equal(g.balance, 100)
})
test('六类对手、四档难度、所有赛制都能完成', () => {
  for (let ai = 0; ai < 6; ai++)
    for (let diff = 0; diff < 4; diff++) {
      const g = complete(create({ ai, diff, games: 1 + 2 * diff }, fresh(), ai * 7 + diff))
      assert(g.sets.includes(g.need))
      assert(
        g.history.every((s) => {
          let [a, b] = s.split(' : ').map(Number)
          return Math.max(a, b) >= 11 && Math.abs(a - b) >= 2
        }),
      )
    }
})
test('三种残局均能达成', () => {
  for (let challenge = 0; challenge < 3; challenge++) {
    const g = complete(
      create({
        mode: 'challenge',
        ai: [1, 3, 5][challenge],
        challenge,
        games: challenge === 1 ? 5 : 1,
        diff: 1,
      }),
    )
    assert.equal(g.sets[0], g.need)
  }
})
test('交替旋转配合反攻，效果优于重复相同手法', () => {
  for (let ai = 0; ai < 6; ai++) {
    let smart = 0,
      same = 0
    for (let seed = 0; seed < 6; seed++) {
      const g = complete(create({ ai, diff: 2 }, fresh(), seed))
      smart += g.points[0] - g.points[1]
      const h = complete(create({ ai, diff: 2 }, fresh(), seed), (g) => {
        if (g.phase === 'ready' || (g.phase === 'in' && g.f.t > g.inputAt - 0.08 && !g.queue)) g.input('j')
      })
      same += h.points[0] - h.points[1]
    }
    assert(smart > same, 'ai ' + ai)
  }
})
test('教学在击球点等待，必须倒板后才能继续第二板', () => {
  const g = create({ mode: 'tutorial' })
  g.start()
  const wait = () => {
    for (let i = 0; i < 250; i++) g.run(0.02)
  }
  for (let key of ['j', 'k', 'l', 'i']) {
    wait()
    assert.equal(g.phase, 'in')
    if (key === 'k') {
      g.input('k')
      wait()
      assert.equal(g.lesson, 1)
      g.input('f')
    }
    g.input(key)
  }
  wait()
  assert.equal(g.phase, 'over')
  assert.equal(g.lesson, 4)
})
test('对手按时换战术，特殊赛制和成就可触发', () => {
  const g = create({ ai: 5 })
  g.elapsed = 92
  g.finish(0, '放短得分')
  assert(g.exp)
  g.finish(0, '放短得分')
  g.finish(0, '放短得分')
  assert(g.badges.includes(0))
  g.last = { type: '长胶' }
  for (let j = 0; j < 5; j++) g.finish(0, '对手拉球下网')
  assert(g.badges.includes(1))
  g.last = { zone: 2, offensive: true }
  g.rally = 16
  g.finish(0, '正手反拉得分')
  assert(g.badges.includes(2))
})
test('不同拍面分别记录最高转速，底板记录整拍峰值', () => {
  const g = create({ mode: 'lab', feed: 0 })
  g.start()
  g.x = 0.2
  g.f.t = 0.87
  g.hit('j', 1, false)
  assert(g.stats.rpmByItem[5] > 4000)
  assert.equal(g.stats.rpmByItem[4], undefined)
  const peak = g.stats.rpmByItem[5]
  g.reset()
  g.start()
  g.input('f')
  g.x = 0.2
  g.f.t = 0.87
  g.hit('k', 1, false)
  assert(g.stats.rpmByItem[4] < 200)
  assert.equal(g.stats.rpmByItem[5], peak)
  assert.equal(g.stats.rpmByItem[0], peak)
})
test('同样的来球，下降期切削的转速高于上升期', () => {
  const g = create({ mode: 'lab', feed: 0 })
  function hit(t) {
    g.reset()
    g.start()
    g.z = 1
    g.f.t = t
    g.x = 0.2
    g.hit('j', 1, false)
    return g.f.ball
  }
  const early = hit(0.74),
    late = hit(1.02)
  assert.equal(early.timing, '上升期')
  assert.equal(late.timing, '下降期')
  assert(Math.abs(late.spin) > Math.abs(early.spin))
})
test('退台后大角球继续向外飞，左右两侧均可跑到边线外', () => {
  for (const side of [-1, 1]) {
    const g = create({ mode: 'lab' })
    g.d.assist = false
    g.botX = -side * 0.68
    g.launch(1, aiFeed('爆冲'), side * 0.92)
    g.z = 0
    const near = side * g.contactX
    g.z = 2
    const far = side * g.contactX
    assert(far > near + 0.2 && far > 1.2)
    g.keys.add(side === 1 ? 'd' : 'a')
    for (let i = 0; i < 70; i++) g.run(0.01)
    assert.equal(g.x * side, 1.58)
    g.keys.clear()
    while (g.f.t < 0.96) g.run(0.01)
    g.input('j')
    g.run(0.015)
    assert.equal(g.phase, 'out')
  }
})
test('发球站位与第一跳均合法，手动退台可覆盖辅助回位', () => {
  const g = create()
  assert.equal(g.zone, 0)
  g.keys.add('s')
  for (let j = 0; j < 75; j++) g.run(0.01)
  g.keys.clear()
  assert.equal(g.zone, 2)
  g.start()
  const p = position(g.f, g.f.firstBounce * g.f.bounce)
  assert(p.z <= 1 && p.z > 0 && Math.abs(p.y) < 0.0001)
  while (g.phase === 'out') g.run(0.01)
  assert.equal(g.zone, 2)
  const auto = create()
  auto.start()
  while (auto.phase === 'out') auto.run(0.01)
  assert.equal(auto.zone, 1)
})
test('左右场外发球的第一跳仍在己方半台，第二跳落在对方半台', () => {
  for (const x of [-1.58, 1.58])
    for (const z of [0, 1, 2])
      for (const aim of [-1, 1])
        for (const key in serves) {
          const g = create()
          Object.assign(g, { x, z, aim })
          g.start(key)
          while (g.phase === 'toss') g.run(0.01)
          const f = g.f
          const first = position(f, f.firstBounce * f.bounce)
          const second = position(f, f.bounce)
          assert(Math.abs(first.x) < 1 && first.z > 0 && first.z < 1 && Math.abs(first.y) < 1e-8)
          assert(Math.abs(second.x) < 1 && second.z < 0 && second.z > -1 && Math.abs(second.y) < 1e-8)
          assert(position(f, (f.bounce * f.from.z) / (f.from.z - f.land.z)).y > 0.319)
        }
})
