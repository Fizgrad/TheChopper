const { readFileSync } = require('node:fs')
const vm = require('node:vm')
const assert = require('node:assert/strict')
const {
  Match,
  fresh,
  position,
  depthScale,
  aiFeed,
  rubber,
  strike,
  shots,
  serves,
  courseKeys,
  actionForKey,
  bindKey,
  defaultLayout,
  readLayout,
  instruction,
  readSave,
  techniques,
  backhand,
  missingCourse,
  rivals,
  parisRival,
  parisFinal,
  parisStarts,
  parisPlan,
  careerMatch,
} = vm.runInNewContext(
  ['model.js', 'engine.js'].map((f) => readFileSync(f, 'utf8')).join('\n') +
    '\n;({Match,fresh,position,depthScale,aiFeed,rubber,strike,shots,serves,courseKeys,actionForKey,bindKey,defaultLayout,readLayout,instruction,readSave,techniques,backhand,missingCourse,rivals,parisRival,parisFinal,parisStarts,parisPlan,careerMatch})',
)
function test(name, fn) {
  fn()
  console.log('✓', name)
}
function rng(seed = 4) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
}
const trained = () => ({ ...fresh(), learned: [...courseKeys] })
function create(options = {}, d = trained(), seed = 1) {
  return new Match({ mode: 'quick', ...options }, d, undefined, rng(seed))
}
test('改键不会挤掉未学招式，已用按键自动交换，跑位与落点保留', () => {
  const p = fresh(),
    layout = p.inputLayout
  for (const key of [' ', 'Shift', 'Escape', ...'wasdqer', 'Enter', 'A', '12', 1]) {
    assert(!bindKey(layout, 'j', key))
  }
  assert(!bindKey(layout, 'w', 'z'))
  assert(bindKey(layout, 'j', 'l'))
  assert(bindKey(layout, 'l', '1'))
  assert(bindKey(layout, 'f', '0'))
  assert.equal(actionForKey(layout, 'j'), '1')
  assert.equal(actionForKey(layout, 'l'), 'j')
  assert.equal(actionForKey(layout, '1'), 'l')
  assert.equal(actionForKey(layout, 'f'), undefined)
  assert.equal(instruction('J L F · 1 2 3 4 · 11 分制 WASD Q E R', p), 'L 1 0 · J 2 3 4 · 11 分制 WASD Q E R')
  assert(!create({}, p).canUse('1'))
  p.learned.push('1')
  assert(create({}, p).canUse(actionForKey(layout, 'j')))
  assert.deepEqual(readLayout(layout), layout)
})
test('存档保留自定义键位，旧存档全开，拒绝重复或无效配置', () => {
  const old = fresh()
  delete old.inputLayout
  assert.deepEqual(readSave(old).inputLayout, defaultLayout())
  const layout = { ...defaultLayout(), order: ['l', 'j'], hidden: ['j'], left: true, keys: { j: 'z' } }
  assert.deepEqual(readSave({ ...old, inputLayout: layout }).inputLayout, readLayout(layout))
  for (const patch of [
    { keys: { j: 'l' } },
    { keys: { o: 'w' } },
    { keys: { n: ' ' } },
    { keys: { no: 'j' } },
    { order: ['j', 'j'] },
    { hidden: ['x', 'x'] },
    { hidden: ['z'] },
    { left: 1 },
    { keys: null },
  ]) {
    assert.throws(() => readSave({ ...old, inputLayout: { ...layout, ...patch } }))
  }
})
test('关闭招式会阻止出手，新学招式追加，跟练和训练临时借用必用招式', () => {
  const p = fresh()
  p.inputLayout.order = ['l', 'j']
  p.learned.push('f')
  assert.equal(create({}, p).actionKeys.join(), 'l,j,f')
  p.inputLayout.hidden = [...p.learned]
  const events = []
  const g = new Match({ mode: 'quick' }, p, (name, arg) => events.push([name, arg]))
  assert.equal(g.actionKeys.length, 0)
  g.input('f')
  assert(!g.flip)
  assert.deepEqual(events.at(-1), ['disabled', 'f'])
  assert.equal(create({ mode: 'tutorial' }, p).actionKeys.join(), 'l,j')
  assert.equal(create({ mode: 'coach', course: 'f' }, p).actionKeys.join(), 'j,f')
  assert.equal(create({ mode: 'coach', course: 'k' }, p).actionKeys.join(), 'k')
  assert.equal(p.learned.join(), 'j,l,f')
  const full = trained()
  full.inputLayout.hidden = [...courseKeys]
  for (const [drill, expected] of ['jl', 'i', '1234f', 'o', 'jk'].entries())
    assert.equal(create({ mode: 'train', drill }, full).actionKeys.sort().join(''), expected)
  assert.equal(create({ mode: 'lab' }, full).actionKeys.length, 0)
})
// This test player supplies explicit movement, the same as holding a drag.
function positionForBall(g) {
  const short = g.f.ball.depth < 0.44
  const z = short ? 0 : g.drill === 0 ? 2 : 1
  g.pointer = { x: g.contactX + (g.contactX < 0 ? 0.26 : -0.26), z }
}
function pick(g) {
  if (g.phase === 'ready') {
    g.pointer = null
    if (g.drill === 2) {
      g.input('f')
      g.input(g.taskSpin)
    } else g.input(' ')
  }
  if (g.phase !== 'in') return
  positionForBall(g)
  if (g.drill === 1) g.input(g.target < 0 ? 'q' : 'e')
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
test('Q、E 和方向键选角，R 恢复每板随机，触球前可以改落点', () => {
  const g = create({}, fresh())
  for (const [key, aim] of [
    ['q', -1],
    ['e', 1],
    ['r', 0],
    ['ArrowRight', 1],
    ['ArrowLeft', -1],
    ['ArrowDown', 0],
  ]) {
    g.input(key)
    assert.equal(g.aim, aim)
    assert.deepEqual([g.x, g.z, g.phase], [0, 0, 'ready'])
  }
  g.input('q')
  g.input(' ')
  assert.equal(g.f.land.x, -0.78)
  g.input('e')
  assert.equal(g.f.land.x, -0.78)
  g.launch(1, aiFeed('爆冲'), -0.2)
  g.f.t = g.inputAt - 0.05
  g.input('j')
  assert.equal(g.queue.key, 'j')
  g.input('q')
  for (let i = 0; i < 15 && g.phase === 'in'; i++) g.run(0.01)
  assert.equal(g.phase, 'out')
  assert.equal(g.f.land.x, -0.78)
  assert.equal(g.aim, -1)
  g.reset()
  assert.equal(g.aim, 0)
})
test('随机落点覆盖左右，侧撇和兜拐侧削的旋转方向与落点一致', () => {
  for (const skill of ['j', 'l', 'n', 'h']) {
    const g = create()
    for (const [aim, sign] of [
      ['e', 1],
      ['q', -1],
      ['r', -1],
      ['r', 1],
    ]) {
      g.rand = () => (sign > 0 ? 0.95 : 0.05)
      g.input(aim)
      g.launch(1, aiFeed('短球'), 0)
      g.f.t = g.inputAt
      g.x = g.contactX
      g.input(skill)
      assert.equal(g.phase, 'out')
      assert.equal(Math.sign(g.f.land.x), sign)
      if (skill === 'n' || skill === 'h') assert.equal(Math.sign(g.f.ball.side), sign)
      if (aim === 'r') assert.equal(g.aim, 0)
    }
  }
})
test('跳步比普通跑位快，体力和重心消耗更高。落地减速，暂缓恢复，按住不连跳', () => {
  const g = create(),
    walk = create()
  g.keys.add('d')
  walk.keys.add('d')
  g.input('Shift')
  assert.equal(g.hopState, 'air')
  for (let n = 0; n < 16; n++) {
    walk.run(0.01)
    g.run(0.01)
  }
  assert.equal(g.x, 1)
  assert(walk.x > 0.5 && walk.x < g.x * 0.6)
  walk.pointer = { x: 1, z: 0 }
  walk.keys.clear()
  walk.run(0.2)
  assert.equal(walk.x, 1)
  assert(walk.stamina > g.stamina && walk.balance > g.balance)
  assert.deepEqual([g.hopState, g.stamina, g.balance], ['recover', 84, 64])
  g.keys.clear()
  g.run(0.18)
  assert.deepEqual([g.stamina, g.balance], [84, 64])
  g.keys.add('a')
  g.input('Shift')
  assert.equal(g.hopState, 'recover')
  g.run(0.1)
  assert(g.x > 0.76 && g.x < 0.9)
  g.run(0.22)
  assert.equal(g.hopState, 'ready')
  const x = g.x
  g.run(0.1)
  assert(x - g.x > 0.28)
  assert.equal(g.hop, null)
  g.keys.clear()
  const { stamina, balance } = g
  g.run(0.15)
  assert(g.stamina > stamina && g.balance > balance)
})
test('点地后跑到指定脚下位置，目标仅在当前一分有效', () => {
  const g = create()
  g.pointer = { x: 1.12, z: 1.45 }
  g.run(0.1)
  assert(g.x > 0 && g.x < 1.12 && g.z > 0 && g.z < 1.45)
  g.run(0.6)
  assert.deepEqual([g.x, g.z, g.pointer], [1.12, 1.45, null])
  g.pointer = { x: -1.3, z: 0.1 }
  g.finish(1, '测试')
  assert.equal(g.pointer, null)
  g.run(1.4)
  const position = [g.x, g.z]
  g.run(0.7)
  assert.deepEqual([g.x, g.z], position)
})
test('跳步只响应手动方向，斜跳等距，受场界、拖动目标和体力限制', () => {
  const g = create({ mode: 'lab' }, { ...fresh(), assist: true })
  g.launch(1, aiFeed('短球'), 0.7)
  g.input('Shift')
  g.run(0.25)
  assert.deepEqual([g.x, g.z, g.stamina, g.balance, g.hopState], [0, 1, 100, 100, 'armed'])
  g.releaseHop()
  assert.equal(g.hopState, 'ready')
  g.reset()
  g.input('Shift')
  g.keys.add('w').add('a')
  g.run(0.01)
  g.keys.clear()
  g.run(0.15)
  assert(Math.abs(Math.hypot(g.x, 1 - g.z) - 1) < 1e-8)
  assert(g.x < 0 && g.z < 1)
  g.reset()
  g.x = 1.58
  g.keys.add('d')
  g.input('Shift')
  assert.deepEqual([g.hop, g.stamina, g.balance], [null, 100, 100])
  g.keys.clear()
  g.x = 1.1
  g.pointer = { x: 1.35, z: 0.55 }
  g.input('Shift')
  g.pointer = null
  g.run(0.3)
  assert.deepEqual([g.x, g.z], [1.35, 0.55])
  g.reset()
  g.stamina = g.hopCost - 1
  g.keys.add('s')
  g.input('Shift')
  assert.deepEqual([g.hopState, g.hop, g.balance], ['tired', null, 100])
})
test('步伐升级降低跳步消耗和还原时间，移动帧率不影响跳距，得分后清除待跳状态', () => {
  for (const lv of [0, 4]) {
    for (const dt of [1 / 30, 1 / 60, 1 / 144]) {
      const g = create()
      g.d.skills[0] = lv
      g.keys.add('s')
      g.input('Shift')
      const { flight, recovery } = g.hop
      g.keys.clear()
      assert.equal(g.stamina, 84 + lv)
      assert.equal(g.balance, 64 + 2 * lv)
      assert.equal(recovery, 0.5 - 0.04 * lv)
      for (let i = 0; i < 120 && g.hop; i++) g.run(dt)
      assert(!g.hop && g.time < flight + recovery + dt + 1e-8)
      assert.deepEqual([g.x, g.z], [0, 1])
      g.input('Shift')
      g.releaseHop(true)
      g.run(0.66)
      assert(!g.hopArmed)
      g.input('Shift')
      g.finish(1, '')
      assert(!g.hopArmed)
    }
  }
})
test('跳步抢救短球时能挥拍，重心不足会缩窄窗口、降低回球质量', () => {
  for (const t of [0.1, 0.24]) {
    const g = create({ mode: 'lab' }, fresh())
    g.launch(1, aiFeed('短球'), -0.21)
    g.f.t = g.inputAt - t / g.f.duration
    assert(g.receive('j').move)
    g.keys.add('w')
    g.input('Shift')
    g.keys.clear()
    g.run(t)
    assert(g.receive('j').ready)
    const stable = create()
    stable.launch(1, aiFeed('短球'), -0.21)
    stable.f.t = stable.inputAt
    assert(g.window < stable.window)
    for (const match of [g, stable]) {
      match.input('e')
      match.input('j')
      match.run(0.001)
      assert.equal(match.phase, 'out')
      assert.equal(match.f.land.x, 0.78)
    }
    assert(g.f.ball.quality < stable.f.ball.quality)
  }
})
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
  assert(take('平击', 'c', false).spin < -4000)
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
          g.launch(1, aiFeed(key === 'x' ? '机会球' : '爆冲'), -0.58)
          g.z = zone
          g.f.t = t
          g.flip = flip
          g.hit(key, 1, false)
          const f = g.f
          assert.equal(f.ball.key, key)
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
    if (key === '3') {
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
test('七类对手、四档难度、所有赛制都能完成', () => {
  for (let ai = 0; ai < rivals.length; ai++)
    for (let diff = 0; diff < 4; diff++) {
      const g = complete(create({ ai, diff, games: 1 + 2 * diff }, trained(), ai * 7 + diff))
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
  for (let ai = 0; ai < rivals.length; ai++) {
    let smart = 0,
      same = 0
    for (let seed = 0; seed < 6; seed++) {
      const g = complete(create({ ai, diff: 2 }, trained(), seed))
      smart += g.points[0] - g.points[1]
      const h = complete(create({ ai, diff: 2 }, trained(), seed), (g) => {
        if (g.phase === 'ready') g.input(' ')
        if (g.phase !== 'in') return
        positionForBall(g)
        if (g.f.t > g.inputAt - 0.08 && !g.queue) g.input('j')
      })
      same += h.points[0] - h.points[1]
    }
    assert(smart > same, 'ai ' + ai)
  }
})
test('入门教学只要求初始两招，必须手动左右跑位并上台', () => {
  const g = create({ mode: 'tutorial' }, fresh())
  g.start()
  for (const [step, key] of ['j', 'l', 'j', 'l'].entries()) {
    for (let i = 0; i < 250; i++) g.run(0.02)
    assert.equal(g.phase, 'in')
    assert.equal(g.f.t, g.inputAt)
    if (step >= 2) {
      assert(g.guide.move)
      if (step === 3) assert(g.guide.move[0].includes('上台'))
      g.pointer = { x: step === 2 ? -0.73 : 0, z: step === 2 ? 1 : 0 }
      for (let i = 0; i < 50; i++) g.run(0.015)
      g.pointer = null
    }
    assert(g.guide.ready)
    g.input(key === 'j' ? 'l' : 'j')
    assert.equal(g.phase, 'in')
    g.input(key)
    assert.equal(g.phase, 'out')
    assert.equal(g.f.ball.back, key === 'j')
  }
  for (let i = 0; i < 100; i++) g.run(0.02)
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
    const expected = g.contact
    g.input('j')
    // A buffered stroke now fires at the sight, never 0.035 turns before it.
    assert(g.queue)
    while (g.phase === 'in') g.run(0.01)
    assert.equal(g.phase, 'out')
    assert.deepEqual(g.f.from, expected)
  }
})
test('发球站位与第一跳均合法，发球后不会自动退台', () => {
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
  const idle = create()
  idle.start()
  while (idle.phase === 'out') idle.run(0.01)
  assert.equal(idle.zone, 0)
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
test('侧旋发球在台面和透视画面都不折返，两次落台前后切线一致', () => {
  function check(f) {
    const first = f.firstBounce * f.bounce
    const samples = Array.from({ length: 121 }, (_, i) => position(f, i / 120))
    for (const value of [(p) => p.x, (p) => p.x / (1 - depthScale * p.z)]) {
      const line = samples.map(value)
      const travel = line.slice(1).reduce((sum, x, i) => sum + Math.abs(x - line[i]), 0)
      assert(Math.abs(travel - Math.abs(line.at(-1) - line[0])) < 1e-8, f.ball.label)
    }
    const slope = (a, b) => (b.x - a.x) / (b.z - a.z)
    for (const t of [first, f.bounce]) {
      const p = position(f, t)
      assert(Math.abs(p.x) <= 1 && Math.abs(p.y) < 1e-8)
      assert(Math.abs(slope(position(f, t - 1e-7), p) - slope(p, position(f, t + 1e-7))) < 1e-4)
    }
    assert(Math.abs(position(f, f.bounce).x - f.land.x) < 1e-8)
    const start = position(f, first)
    const end = samples.at(-1)
    const bend = (slope(f.land, end) - slope(start, f.land)) * f.dir
    assert(bend * f.ball.side >= -1e-8)
    if (Math.abs(f.from.x) < 0.25 && Math.abs(f.ball.side) > 1500 && Math.abs(f.land.x) > 0.4)
      assert(Math.abs(bend) > 0.01)
  }
  for (const x of [-1.58, -0.66, -0.24, 0, 0.54, 1.58])
    for (const z of [0, 1, 2])
      for (const aim of [-1, 0, 1]) {
        const hooks = ['1', '4'].map((key) => {
          const g = create()
          Object.assign(g, { x, z, aim, flip: true, rand: () => 0.5 })
          g.start(key)
          check(g.f)
          assert.equal(g.f.land.x, aim * 0.78)
          return g.f
        })
        assert.equal(hooks[0].ball.side, hooks[1].ball.side)
        assert(hooks[0].ball.spin < 0 && hooks[1].ball.spin > 0)
        assert(position(hooks[0], 1).y < position(hooks[1], 1).y)
      }
  for (const [ai, rival] of rivals.slice(0, -1).entries())
    for (const [choice] of rival[5].serves.entries())
      for (const x of [-0.8, 0.8]) {
        const g = create({ ai })
        g.points = [2, 0]
        g.reset()
        g.x = x
        g.rand = () => (choice + 0.5) / g.style.serves.length
        g.start()
        check(g.f)
      }
})
test('绿区两端、中心和末帧按键使用同一触球时刻，换帧率也能接到', () => {
  for (const depth of [0, 1, 2])
    for (const feed of ['爆冲', '平击', '高吊', '机会球', '短球'])
      for (const part of [0, 0.25, 0.5, 0.98, 1])
        for (const tick of [0.008, 0.016, 0.05]) {
          const g = create()
          g.z = feed === '短球' ? 0 : depth
          g.launch(1, aiFeed(feed), 0.55)
          g.x = g.contactX - 0.23
          const key = feed === '机会球' ? 'l' : feed === '短球' ? 'i' : 'j'
          const s = g.receive(key)
          assert(s.open >= g.f.bounce)
          g.f.t = part === 1 ? s.close : s.open + part * (s.close - s.open)
          if (g.f.t >= s.at) g.f.intercept = s.at
          assert(g.guide.ready && g.receive(key).ready)
          const expected = g.guide.point
          g.input(key)
          while (g.phase === 'in') g.run(tick)
          assert.equal(g.phase, 'out')
          assert.equal(g.stats.returns, 1)
          assert.deepEqual(g.f.from, expected)
        }
})
test('横向失位和短球离台时不亮绿，来得及补位可以接住', () => {
  for (const dir of [-1, 1]) {
    const g = create()
    g.z = 1
    g.x = -dir * 1.3
    g.launch(1, aiFeed('平击'), dir * 0.91)
    g.f.t = g.inputAt
    assert(!g.guide.ready)
    assert(g.guide.move[0].includes(dir > 0 ? '右' : '左'))
    g.input('j')
    g.run(0.01)
    assert.equal(g.phase, 'in')
    g.x = g.contactX - dir * 0.2
    g.run(0.01)
    assert.equal(g.phase, 'out')
    const short = create()
    short.z = 1
    short.launch(1, aiFeed('短球'), dir * 0.2)
    short.f.t = short.inputAt
    assert(!short.guide.ready)
    assert(short.guide.move[0].includes('上台'))
    short.input('i')
    while (short.phase === 'in') short.run(0.01)
    assert(short.reason.includes('短球'))
  }
})
test('过了普通绿区只能使用仍然有效的救险手法，过期不再亮绿', () => {
  const g = create()
  g.launch(1, aiFeed('爆冲'), 0.15)
  g.f.intercept = g.inputAt
  g.f.t = g.receive().close + 0.001
  assert(!g.receive().ready)
  assert(g.guide.only && g.guide.key === 'o')
  g.input('k')
  assert(g.notice.includes('过晚'))
  assert.equal(g.phase, 'in')
  g.input('o')
  assert.equal(g.phase, 'out')
})
test('落台后不会再随机判抢攻失误，危险强攻会收到真实反击', () => {
  for (const key of ['l', 'v', 'b', 'i', 'm', 'j', 'k']) {
    let bounce = 0
    const g = new Match(
      { mode: 'quick' },
      trained(),
      (type) => {
        if (type === 'bounce') bounce++
      },
      () => 0,
    )
    g.z = 0
    const incoming = aiFeed('爆冲')
    incoming.punish = true
    g.launch(1, incoming, 0.1)
    g.f.t = g.inputAt
    g.input(key)
    assert.equal(g.phase, 'out')
    const f = g.f
    const p = position(f, f.bounce)
    assert(Math.abs(p.x - f.land.x) < 1e-8 && p.y === 0 && Math.abs(p.z) <= 1)
    while (g.phase === 'out') g.run(0.02)
    assert.equal(bounce, 1)
    assert.equal(g.points[1], 0)
    if (f.ball.offensive) {
      assert.equal(g.phase, 'in')
      assert(g.f.ball.punish)
      assert.deepEqual(g.f.from, position(f, 1))
    }
  }
})
test('对手下网和出界各自有一板球路，结束前不得分、不触台、不提示挥拍', () => {
  for (const key of ['j', 'k']) {
    const events = []
    const g = new Match(
      { mode: 'quick' },
      trained(),
      (type) => events.push(type),
      () => 0,
    )
    g.launch(1, aiFeed('爆冲'), -0.3)
    g.f.t = g.inputAt
    g.x = 0
    g.aiStamina = 0
    g.input(key)
    const f = g.f
    while (g.phase === 'out') g.run(0.016)
    assert.equal(g.phase, 'fault')
    assert.deepEqual(g.f.from, position(f, 1))
    assert.equal(g.points[0], 0)
    assert.equal(g.f.ball.fault, key === 'j' ? 'net' : 'long')
    g.input('j')
    assert.equal(g.queue, null)
    events.length = 0
    for (let i = 0; i <= 100; i++) {
      const p = position(g.f, i / 100)
      if (key === 'j') assert(p.z < 0)
      else if (p.z < 1) assert(p.y > 0)
    }
    const end = position(g.f, 1)
    if (key === 'k') assert(end.z > 1 && end.y < 0)
    while (g.phase === 'fault') g.run(0.01)
    assert.equal(g.points[0], 1)
    assert(g.reason.includes(key === 'j' ? '下网' : '出界'))
    assert.equal(events.includes('net'), key === 'j')
    assert(!events.includes('bounce'))
  }
})
test('训练回球落台但未达任务时明确说明原因', () => {
  const g = create({ mode: 'train', drill: 1 })
  g.start()
  g.x = g.contactX
  g.f.t = g.inputAt
  g.input('i')
  while (g.phase === 'out') g.run(0.01)
  assert.equal(g.winner, 1)
  assert(g.reason.includes('已落台') && g.reason.includes('靶区'))
})
test('身后球提示退台，接一板后才能重新选择新的回球纵深', () => {
  const g = create()
  g.z = 2
  g.launch(1, aiFeed('爆冲'), 0.38)
  while (g.f.t < g.inputAt) g.run(0.01)
  assert(g.guide.ready)
  g.z = 1
  assert(g.guide.move[0].includes('后退'))
  g.z = 2
  g.input('c')
  while (g.phase === 'out') g.run(0.01)
  assert.equal(g.phase, 'in')
  g.z = 0
  // The new ball has its own rebound clock. A near-table contact is still
  // 13/38 of the way along the rebound even when spin changes its duration.
  assert.equal(g.f.intercept, undefined)
  assert(Math.abs((g.inputAt - g.f.bounce) / (1 - g.f.bounce) - 13 / 38) < 1e-8)
  g.z = 2
  assert.equal(g.inputAt, 1)
})
test('轮换第十三次回击必须实际落台才计分', () => {
  for (const hitter of [0, 1]) {
    const g = create({ challenge: 2, ai: 5 })
    g.sets[0] = 1 - hitter
    g.receives = 12
    g.launch(hitter ? 1 : -1, aiFeed('平击'), 0.26)
    g.run(g.f.duration * (g.f.bounce - 0.01))
    assert.equal(g.receives, 12)
    assert.equal(g.total, 20)
    g.run(g.f.duration * 0.02)
    assert.equal(g.winner, hitter)
    assert.equal(g.total, 21)
    assert.equal(g.phase, 'point')
  }
})
test('新档和旧档只带两招，迁移保留器材和属性，拒绝非法课程', () => {
  const d = fresh()
  assert.equal(d.learned.join(), 'j,l')
  assert.equal(courseKeys.length, 20)
  assert.equal(new Set(courseKeys).size, 20)
  assert.equal(Object.keys(techniques).length, 20)
  const old = {
    ...d,
    xp: 735,
    name: '老削手',
    skills: [4, 4, 4, 4, 4],
    assist: true,
    owned: [0, 4, 5, 8],
    kit: [0, 8, 5, 2, 0],
    matches: 91,
  }
  delete old.learned
  const save = readSave(old)
  assert.equal(save.learned.join(), 'j,l')
  assert(!('assist' in save))
  for (const key of ['xp', 'name', 'skills', 'owned', 'kit', 'matches']) assert.deepEqual(save[key], old[key])
  assert.equal(readSave(trained()).learned.length, courseKeys.length)
  for (const learned of [
    ['j'],
    ['j', 'l', 'j'],
    ['j', 'l', 'z'],
    ['j', 'l', 1],
    ['j', 'l', 'constructor'],
    'jl',
    null,
  ])
    assert.throws(() => readSave({ ...d, learned }))
  assert.equal(missingCourse(d, 0), undefined)
  assert.equal(missingCourse(d, 1), 'i')
  assert.equal(missingCourse(d, 2), 'f')
  assert.equal(missingCourse({ ...d, learned: [...d.learned, 'f'] }, 2), '1')
  for (let n = 0; n < 5; n++) assert.equal(missingCourse(trained(), n), undefined)
})
test('任何模式都不能用未学的技术，普通开球不借用进阶发球', () => {
  for (const mode of ['lab', 'quick', 'tutorial', 'career', 'challenge', 'train']) {
    const g = create({ mode, drill: 0, feed: 0 }, fresh())
    g.d.skills.fill(4)
    for (const k of courseKeys) {
      g.input(k)
      assert.equal(g.phase, 'ready')
      if (serves[k]) {
        g.start(k)
        g.hit(k, 1, true)
        assert.equal(g.phase, 'ready')
      }
    }
    assert(!g.flip)
    g.input('Enter')
    if (!g.server) {
      assert.equal(g.f.ball.label, '基础开球')
      assert.equal(g.f.ball.spin, 0)
    }
    g.reset()
    g.launch(1, aiFeed('机会球'), 0.22)
    g.f.t = g.inputAt
    for (const k of courseKeys.filter((k) => !g.d.learned.includes(k))) {
      g.input(k)
      if (shots[k]) g.hit(k, 1, false)
      assert(!g.flip)
      assert.equal(g.phase, 'in')
      assert(!g.queue)
    }
  }
  for (const k of ['j', 'l']) {
    for (const side of [-1, 1]) {
      const g = create({}, fresh())
      g.launch(1, aiFeed('机会球'), 0.18 * side)
      g.f.t = g.inputAt
      g.input(k)
      assert.equal(g.f.ball.back, k === 'j')
      assert.equal(g.f.ball.type, k === 'j' ? '长胶' : '反胶')
      if (k === 'l') assert.equal(g.f.ball.label, '正手拉球')
    }
  }
  const g = create()
  g.launch(1, aiFeed('爆冲'), 0.25)
  g.f.t = g.inputAt
  g.input('x')
  assert.equal(g.phase, 'in')
  assert(g.notice.includes('机会球'))
})
test('无论旧档标记、球路、倒板与出球，零输入均不会自动跑位', () => {
  for (const mode of ['quick', 'tutorial', 'lab', 'coach', 'train', 'career', 'challenge', 'classic']) {
    for (const feed of ['爆冲', '短球', '机会球']) {
      const g = create({ mode, course: 'j', drill: 0 }, { ...trained(), assist: true })
      g.z = 1.53
      g.x = -1.05
      g.launch(1, aiFeed(feed), 0.83)
      for (let frame = 0; frame < 300 && g.phase === 'in'; frame++) {
        g.run(0.012)
        assert.equal(g.x, -1.05)
        assert.equal(g.z, 1.53)
        assert.equal(g.footwork[0].stride, 0)
      }
      if (g.practice || g.coaching) {
        g.finish(1, '')
        g.run(0.88)
        assert.equal(g.x, -1.05)
        assert.equal(g.z, 1.53)
      }
    }
  }
  const g = create({ mode: 'lab' }, { ...trained(), assist: true })
  Object.assign(g, { x: 1.1, z: 1.55 })
  g.launch(1, aiFeed('爆冲'), 0.63)
  g.f.t = g.inputAt
  g.input('f')
  g.input('j')
  assert.equal(g.phase, 'out')
  for (let i = 0; i < 180; i++) {
    g.run(0.014)
    assert.equal(g.x, 1.1)
    assert.equal(g.z, 1.55)
  }
})
test('周教练全部 20 门课均须实打 3 个有效球，课内借用不会直接写入存档', () => {
  for (const k of courseKeys) {
    const d = fresh(),
      events = []
    const g = new Match({ mode: 'coach', course: k }, d, (t, v) => events.push([t, v]), rng())
    assert.equal(g.canUse(k), true)
    assert.equal(g.canUse(k === 'f' ? 'k' : 'f'), false)
    for (let round = 0; round < 3; round++) {
      if (round > 0) g.run(0.9)
      if (serves[k]) {
        g.input(' ')
        assert.equal(g.phase, 'ready')
        g.input(k)
        while (g.phase === 'toss') g.run(0.01)
      } else {
        if (!round) g.input(' ')
        assert.equal(g.phase, 'in')
        if (!round) {
          for (let i = 0; i < 260; i++) g.run(0.01)
          assert.equal(g.f.t, g.inputAt)
          assert.equal(g.zone, 1)
        }
        if (k === 'v' && !round) {
          assert(g.guide.move)
          g.keys.add('a')
          for (let i = 0; i < 17; i++) g.run(0.01)
          g.keys.clear()
        }
        if (techniques[k].feed === '短球') {
          if (!round) assert(g.guide.move[0].includes('上台'))
          g.keys.add('w')
          for (let i = 0; i < 36; i++) g.run(0.01)
          g.keys.clear()
        }
        while (g.f.t < g.inputAt) g.run(0.01)
        g.input(k === 'l' ? 'j' : 'l')
        assert.equal(g.phase, 'in')
        if (k === 'f') {
          g.input('j')
          assert.equal(g.phase, 'in')
          g.input('f')
          assert(g.twiddled)
        }
        g.input(k === 'f' ? 'j' : k)
      }
      assert.equal(g.phase, 'out', k)
      assert.equal(g.f.ball.key, k === 'f' ? 'j' : k)
      assert.equal(g.f.ball.back, backhand(g.f.ball.key, g.f.from.x < g.x, !!serves[k]))
      if (k === 'f') assert(g.f.ball.flipUsed)
      g.run(g.f.duration * (g.f.bounce - 0.01))
      assert.equal(g.success, round)
      while (g.phase === 'out') g.run(0.01)
      assert.equal(g.success, round + 1)
      assert.equal(g.phase, round === 2 ? 'over' : 'point')
      assert.equal(d.learned.join(), 'j,l')
    }
    assert.equal(events.filter(([e, win]) => e === 'end' && win).length, 1)
    assert.equal(g.trials, 3)
    assert.equal(events.filter(([e]) => e === 'bounce').length, 6)
  }
})
test('跟练可漏接重试，未学放高球和爆挑时不提示这些补救动作', () => {
  const g = create({ mode: 'coach', course: 'c' }, fresh())
  g.start()
  while (g.f.t < g.inputAt) g.run(0.016)
  g.input('c')
  while (g.phase === 'out') g.run(0.016)
  g.run(1)
  while (g.phase === 'in') g.run(0.016)
  assert.equal(g.phase, 'point')
  assert.equal(g.trials, 2)
  assert.equal(g.success, 1)
  g.run(1)
  assert.equal(g.phase, 'in')
  assert.equal(g.lessonKey, 'c')
  for (const feed of ['短球', '爆冲']) {
    const h = create({}, fresh())
    h.d.skills.fill(4)
    h.launch(1, aiFeed(feed), 0.15)
    h.f.t = h.receive().close + 0.001
    assert(!h.guide.only && !h.guide.ready)
  }
})
test('偏侧来球不会自动跨到另一边，提示换手后仍可立即回击', () => {
  for (const sign of [-1, 1]) {
    const g = create({}, fresh())
    g.z = 1
    g.launch(1, aiFeed('爆冲'), 0.45 * sign)
    g.f.t = g.inputAt
    const wrong = sign < 0 ? 'l' : 'j'
    const right = sign < 0 ? 'j' : 'l'
    assert(g.guide.ready)
    assert(g.receive(wrong).move)
    g.input(wrong)
    assert.equal(g.phase, 'in')
    assert(g.guide.move[0].includes(sign < 0 ? '左' : '右'))
    assert.equal(g.x, 0)
    g.input(right)
    assert.equal(g.phase, 'out')
    assert.equal(g.x, 0)
    assert.equal(g.f.ball.key, right)
  }
})
test('巴黎决赛按七局四胜计分，历史局分只用于关键分开场', () => {
  const g = create(careerMatch(4))
  assert(g.paris && g.final && g.ai === parisRival)
  assert.deepEqual([g.diff, g.need, g.cfg.venue, g.server], [3, 4, 3, 1])
  assert.deepEqual(
    Array.from({ length: 4 }, (_, n) => careerMatch(n).games),
    [1, 1, 1, 3],
  )
  assert.equal(g.history.length, 0)
  const chapter = (i) => create({ mode: 'classic', ...parisFinal, chapter: i })
  const full = chapter(0)
  assert.deepEqual([...full.points, ...full.sets], [0, 0, 0, 0])
  const fourth = chapter(1)
  assert.deepEqual([...fourth.sets, ...fourth.points, fourth.gamePoint], [1, 2, 10, 7, 0])
  assert.deepEqual([...fourth.history], ['9 : 11', '6 : 11', '11 : 6'])
  fourth.finish(0, '')
  assert.deepEqual([...fourth.sets, ...fourth.points], [2, 2, 0, 0])
  assert.equal(fourth.history.at(-1), '11 : 7')
  const saved = chapter(2)
  assert.deepEqual([...saved.sets, ...saved.points, saved.gamePoint], [2, 3, 9, 10, 1])
  assert.deepEqual([...saved.history.slice(3)], ['10 : 12', '11 : 8'])
  saved.finish(0, '')
  assert.equal(saved.gamePoint, -1)
  saved.finish(0, '')
  assert.equal(saved.gamePoint, 0)
  saved.finish(0, '')
  assert.deepEqual([...saved.sets, ...saved.points], [3, 3, 0, 0])
  assert.equal(saved.history.at(-1), '12 : 10')
  for (let i = 0; i < 11; i++) saved.finish(0, '')
  assert.equal(saved.phase, 'over')
  assert.deepEqual([...saved.sets], [4, 3])
  const lost = chapter(2)
  lost.finish(1, '')
  assert.equal(lost.phase, 'over')
  assert.deepEqual([...lost.sets], [2, 4])
  assert.deepEqual([...parisStarts[2].points], [9, 10])
})
test('巴黎对手发球有三种近似短落点和急长偷袭，深削拉吊、退远摆短、重复抢冲、关键分侧身', () => {
  const g = create(careerMatch(4))
  const seen = new Set()
  for (const n of [0, 1, 4, 5, 8]) {
    g.points = [n, 0]
    g.rand = () => (n === 8 ? 0.08 : 0.65)
    g.reset()
    g.input(' ')
    const f = g.f
    assert(f.ball.serving && f.dir === 1)
    const a = position(f, f.firstBounce * f.bounce),
      b = position(f, f.bounce)
    assert(a.z < 0 && a.z >= -1 && b.z > 0 && b.z <= 1 && Math.abs(a.y) + Math.abs(b.y) < 1e-7)
    assert(position(f, (f.bounce * f.from.z) / (f.from.z - f.land.z)).y >= 0.3549)
    if (f.ball.voice !== '3') assert(b.z < 0.4 && b.x > 0.25 && b.x < 0.52)
    else assert(b.z > 0.8 && b.x < 0)
    seen.add(f.ball.voice)
  }
  assert.deepEqual([...seen].sort(), ['1', '2', '3', '4'])
  const cut = { key: 'j', quality: 1, spin: -3920, depth: 0.84 }
  g.rand = () => 0.2
  g.reset()
  assert.equal(parisPlan(g, cut, -0.42).ball.stroke, 'loop')
  g.f = { ball: parisPlan(g, cut, -0.42).ball }
  g.z = 2
  assert.equal(parisPlan(g, cut, -0.4).ball.label, '卸力摆短')
  g.last = { ...cut, x: -0.5 }
  assert.equal(parisPlan(g, cut, -0.5).ball.label, '快冲追身')
  g.points = [10, 10]
  g.x = 0.56
  const pivot = parisPlan(g, cut, 0.78)
  assert(!pivot.back && pivot.target < -0.75 && pivot.ball.label === '侧身反带')
  g.rand = () => 0.9
  assert.equal(parisPlan(g, cut, 0.78).ball.label, '反手变线')
  assert.equal(parisPlan(g, { ...cut, key: 'o' }, 0.5).ball.stroke, 'smash')
})
test('观众只在精彩球和关键分结束后反应，赛点先发声后结算，练习不欢呼', () => {
  const events = []
  function play(mode = 'quick', extra = {}) {
    const g = new Match({ mode, ...extra }, trained(), (type, arg) => events.push([type, arg]))
    events.length = 0
    return g
  }
  for (const [rally, level] of [
    [3, null],
    [6, 'clap'],
    [9, 'cheer'],
    [14, 'roar'],
  ]) {
    const g = play()
    g.rally = rally
    g.finish(1, '漏接')
    assert.equal(g.applause, level)
    assert.deepEqual(
      events.filter((e) => e[0] === 'crowd'),
      level ? [['crowd', level]] : [],
    )
    g.reset()
    assert(!g.applause && !g.rescue)
  }
  const g = play('classic', { ...parisFinal, chapter: 2 })
  g.finish(0, '救回赛点')
  assert.deepEqual(events, [
    ['crowd', 'roar'],
    ['point', 0],
  ])
  play('classic', { ...parisFinal, chapter: 2 }).finish(1, '')
  assert.deepEqual(events, [
    ['crowd', 'roar'],
    ['end', false],
  ])
  const strike = play()
  strike.last = { chanceHit: true }
  strike.finish(0, '')
  assert.equal(strike.applause, 'clap')
  const hop = play()
  hop.rescue = true
  hop.finish(1, '')
  assert.equal(hop.applause, 'clap')
  for (const mode of ['coach', 'tutorial', 'train', 'lab']) {
    const g = play(mode, { drill: 1, course: 'c' })
    g.rally = 18
    g.finish(0, '')
    assert(!events.some((e) => e[0] === 'crowd'))
  }
})
