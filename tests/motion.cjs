const { readFileSync } = require('node:fs')
const { runInNewContext } = require('node:vm')
const assert = require('node:assert/strict')
const {
  Match,
  fresh,
  aiFeed,
  backhand,
  athletePose,
  batPath,
  changeStance,
  strokeStyle,
  strokeAction,
  plannedStroke,
  rivalStyle,
  rivals,
  parisRival,
  courseKeys,
  parentMove,
  demoFrame,
  demoTiming,
  demoBall,
  demoStart,
  demoEnd,
  advanceDemo,
  demoPhase,
  lessonBeats,
} = runInNewContext(
  ['model.js', 'engine.js', 'motion.js', 'demo.js'].map((f) => readFileSync(f, 'utf8')).join('\n') +
    `\n;({Match,fresh,aiFeed,backhand,athletePose,batPath,changeStance,strokeStyle,strokeAction,
       plannedStroke,rivalStyle,rivals,parisRival,courseKeys,parentMove,demoFrame,demoTiming,
       demoBall,demoStart,demoEnd,advanceDemo,demoPhase,lessonBeats})`,
)
function test(name, fn) {
  fn()
  console.log('✓', name)
}
const pose = (front, back, kind, time, dx = back ? -103 : 103, dy = -105, advance = 100) =>
  athletePose(2 + time, front, null, { kind, back, time, dx, dy, advance })
const center = (p) => [
  p.rootX + p.wrist[0] + 32 * Math.sin(p.angle),
  p.rootY + p.wrist[1] - 32 * Math.cos(p.angle),
]
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1])

test('击球手法和引拍用同一个正反手判断', () => {
  for (const key of ['k', 'h', 'u', 'o']) {
    assert(backhand(key, true))
    assert(!backhand(key, false))
  }
  for (const key of ['j', 'i', 'b', 'y', 'n', 'm']) assert(backhand(key, false))
  for (const key of ['l', 'v', 'p', 'x', 'c']) assert(!backhand(key, true))
  assert(!backhand('j', true, true))
})
test('跳步双脚离地、影子留在地面，落地屈膝，起跳和还原时拍心仍能对准球', () => {
  const ground = athletePose(0, false)
  const air = athletePose(0, false, { air: 1, lateral: 1 })
  const land = athletePose(0, false, { landing: 1 })
  assert(air.rootY < 0 && air.shoes.every((shoe) => shoe[1] < 0))
  assert(air.shoes[0][1] < air.shoes[1][1])
  assert.equal(air.rootY + air.jump, 0)
  assert(land.hip[1] > ground.hip[1] && land.jump === 0)
  for (const feet of [{ air: 1 }, { landing: 1 }])
    for (const [kind, back] of [
      ['chop', true],
      ['flick', true],
      ['drive', false],
    ]) {
      const dx = back ? -93 : 93,
        dy = -105
      const p = athletePose(1, false, feet, { kind, back, time: 0, dx, dy })
      assert(dist(center(p), [dx, dy]) < 0.001)
    }
})
test('双方反手都由右肩发起，左侧引拍，右脚在前，向前下方削到膝侧再还原', () => {
  for (const front of [false, true]) {
    const at = (t) => pose(front, true, 'chop', t)
    const prep = at(-0.14),
      hit = at(0),
      finish = at(0.18)
    for (const p of [prep, hit, finish]) {
      assert(p.shoulder[0] > p.freeShoulder[0])
      assert(p.wrist[0] < p.elbow[0] && p.elbow[0] < p.shoulder[0])
      assert(p.turn < 0)
      assert((p.shoes[1][1] - p.shoes[0][1]) * (front ? 1 : -1) > 0)
      assert(center(p)[0] < p.hip[0] - 60)
    }
    assert(center(prep)[1] < center(hit)[1] - 30)
    assert(center(finish)[1] > center(hit)[1] + 45)
    assert.equal(at(0.52).set, 0)
    assert(dist(center(at(-0.001)), center(at(0.001))) > 0.4)
  }
})
test('上步爆挑、转腰反拉与高点击球有不同的发力方向', () => {
  for (const front of [true, false]) {
    const height = (kind, back, t) => center(pose(front, back, kind, t))[1]
    for (const [kind, back] of [
      ['drive', false],
      ['flick', true],
      ['loop', false],
      ['lob', true],
    ]) {
      assert(height(kind, back, -0.14) > height(kind, back, 0) + 12)
      assert(height(kind, back, 0.12) < height(kind, back, 0) - 12)
    }
    const prep = pose(front, false, 'drive', -0.14),
      follow = pose(front, false, 'drive', 0.16)
    assert(prep.turn > 0 && follow.turn < 0 && prep.hip[0] > follow.hip[0])
    assert(height('smash', false, 0.155) > height('smash', false, -0.14) + 60)
    assert(batPath('flick', true).time < batPath('chop', true).time)
    const palm = athletePose(0, front, null, { kind: 'serve', time: -0.14, toss: 0, dx: 72, dy: -110 })
    assert.equal(palm.palm, 1)
    assert(dist(palm.wrist, palm.freeHand) > 20)
    assert.equal(pose(front, false, 'serve', 0).palm, 0)
  }
})
test('逐帧检查肩腕距离和拍心，含反向侧身、手机短球和大角度救球', () => {
  for (const front of [true, false])
    for (const back of [true, false]) {
      for (const kind of [
        'chop',
        'quick',
        'side',
        'drive',
        'touch',
        'punch',
        'block',
        'flick',
        'lob',
        'loop',
        'smash',
        'serve',
      ]) {
        if (back && ['serve', 'smash'].includes(kind)) continue
        for (const [dx, dy, a] of [
          [-87, -135, 100],
          [430, -188, 150],
          [65, -288, 108],
          [-60, -390, 148],
          [0, -77, 0],
        ]) {
          for (let frame = -60; frame <= 65; frame++) {
            const p = pose(front, back, kind, frame / 120, dx, dy, a)
            assert(dist(p.wrist, p.shoulder) <= 86.0001)
            if (!frame) assert(dist(center(p), [dx, dy]) < 0.001, [front, back, kind, dx, dy].join('/'))
          }
        }
      }
    }
})
test('七种对手在引拍和实际出拍时保持同一侧，侧身型及高球使用正手', () => {
  for (let ai = 0; ai < rivals.length; ai++)
    for (const aim of [-1, 1])
      for (const key of ['j', 'o']) {
        const g = new Match(
          { mode: 'quick', ai },
          { ...fresh(), learned: ['j', 'l', 'o'] },
          undefined,
          () => 0.8,
        )
        g.z = 1
        g.launch(1, aiFeed('爆冲'), 0.45)
        g.x = g.contactX - 0.26
        g.aim = aim
        g.f.t = g.inputAt
        g.input(key)
        const back = key === 'j' && ai !== 3 && aim === 1
        assert.equal(g.f.botBack, back)
        if (key === 'o') assert.equal(rivalStyle(g), 'smash')
        const style = rivalStyle(g)
        const goal = g.f.botGoal
        for (let n = 0; n < 300 && g.phase === 'out'; n++) g.run(0.008)
        assert.equal(g.phase, 'in')
        assert.equal(g.f.ball.back, back)
        assert.equal(g.botX, goal)
        if (key === 'o') assert.equal(strokeStyle(g.f.ball), 'smash')
        if (ai === parisRival) assert.equal(strokeStyle(g.f.ball), style)
      }
})
test('临时侧身会经过中间站位并完整落到新动作的球拍中心', () => {
  const a = pose(false, true, 'chop', -0.05),
    b = pose(false, false, 'drive', 0, -103)
  const mid = changeStance(a, b, 0.5)
  assert(mid.rootX > a.rootX - 150 && mid.rootX < b.rootX + 150)
  assert(dist(center(changeStance(a, b, 0)), center(a)) < 1e-6)
  assert(dist(center(changeStance(a, b, 1)), center(b)) < 1e-6)
})
test('读球时脚下站位固定，只有主动扣杀才出现高举动作', () => {
  for (const back of [false, true]) {
    for (const time of [-0.28, -0.14, 0]) {
      const p = athletePose(1, false, null, { kind: 'drive', dx: 156, dy: -140, waiting: true, back, time })
      assert.equal(p.rootX, 0)
      assert.equal(p.rootY, 0)
    }
  }
  assert.equal(strokeStyle({ key: 'l', offensive: true, chanceHit: true }), 'drive')
  assert.equal(strokeStyle({ key: 'x', offensive: true, chanceHit: true }), 'smash')
})
test('原速和两档慢放在不同帧率下都显示精确触球帧', () => {
  for (const rate of [0.25, 0.5, 1])
    for (const fps of [15, 24, 30, 60, 120, 144]) {
      let t = demoStart
      let hits = 0
      do {
        t = advanceDemo(t, (rate * 1000) / fps)
        if (t === 0) hits++
      } while (t !== demoStart)
      assert.equal(hits, 1)
    }
})
test('25 种示范的正背面都能在拍心触球，挥拍连贯、双手分开、肩腕在可及范围内', () => {
  const moves = [...courseKeys, ...Object.keys(parentMove)]
  assert.equal(moves.length, 25)
  const paths = new Set()
  for (const key of moves) {
    const stops = demoTiming(key)
    assert.equal(lessonBeats[key].length, 3)
    assert.equal(demoPhase(key, stops.hit), '触球')
    assert.equal(demoPhase(key, stops.finish), '随挥')
    assert(['引拍', '抛球', '倒板'].includes(demoPhase(key, stops.load)))
    const signature = [-410, -130, -55, 0, 70, 145].flatMap((ms) => {
      const p = demoFrame(key, ms / 1000, true)
      return [...center(p), p.angle * 32, p.blade * 20].map(Math.round)
    })
    assert(!paths.has(signature.join()), '重复动作 ' + key)
    paths.add(signature.join())
    for (const front of [true, false]) {
      let last
      for (let ms = demoStart; ms <= demoEnd; ms += 5) {
        const p = demoFrame(key, ms / 1000, front)
        const hit = center(p)
        assert(dist(p.wrist, p.shoulder) <= 86.001, key)
        assert(dist(p.freeHand, p.freeShoulder) <= 86.001, key)
        assert(dist(p.wrist, p.freeHand) > 20, key)
        assert(p.knees.flat().every(Number.isFinite) && p.ankles.every(Number.isFinite))
        if (last) assert(dist(last, hit) < 7, key + ' ' + ms)
        if (!ms) assert(dist(hit, demoBall(key, 0, front)) < 0.001, key)
        if (Math.abs(ms) === 80) assert(dist(hit, demoBall(key, ms / 1000, front)) > 23, key)
        last = hit
      }
    }
  }
})
test('同形引拍能变转与不转，倒板、站位及胶皮决定台内手法', () => {
  const at = (key, t) => center(demoFrame(key, t, true))
  assert(dist(at('k', -0.145), at('j', -0.145)) < 0.001)
  assert(at('k', 0.16)[1] < at('j', 0.16)[1] - 18)
  assert.equal(strokeAction({ key: 'i', type: '反胶' }, true), 'twist')
  assert.equal(strokeAction({ key: 'i', type: '长胶' }, true), 'i')
  assert.equal(strokeAction({ key: 'u', type: '长胶', zone: 0 }), 'knock')
  assert.equal(strokeAction({ key: 'u', type: '长胶', zone: 2 }), 'u')
  assert.equal(strokeAction({ key: 'y', type: '反胶' }), 'push')
  assert.equal(plannedStroke('b', 1, '生胶'), 'punch')
  assert.equal(plannedStroke('b', 1, '反胶'), 'drive')
  assert.equal(plannedStroke('j', 0, '长胶'), 'quick')
  assert.equal(plannedStroke('j', 2, '长胶'), 'chop')
})
test('示范从掌心抛球，勾手侧上和侧下同向偏转、触台后分出高低', () => {
  for (const front of [true, false]) {
    for (const key of ['1', '2', '3', '4']) {
      const palm = demoFrame(key, -0.66, front)
      const ball = demoBall(key, -0.66, front)
      assert.equal(palm.palm, 1)
      assert(Math.abs(palm.rootX + palm.freeHand[0] - ball[0]) < 0.01)
      assert(Math.abs(palm.rootY + palm.freeHand[1] - ball[1] - 8) < 0.01)
      const top = demoBall(key, demoTiming(key).load / 1000, front)
      assert(top[1] < ball[1] - (key === '3' ? 120 : 70))
    }
    let x = demoBall('1', 0, front)[0]
    for (let ms = 5; ms <= demoEnd; ms += 5) {
      const up = demoBall('4', ms / 1000, front)
      const down = demoBall('1', ms / 1000, front)
      assert(up[0] > x && up[0] === down[0])
      assert(ms > 196 ? up[1] < down[1] : up[1] === down[1])
      x = up[0]
    }
  }
})
