const { readFileSync } = require('node:fs')
const { runInNewContext } = require('node:vm')
const assert = require('node:assert/strict')
const {
  Match,
  fresh,
  tourMatch,
  tourRound,
  rank,
  careerMatch,
  careerPosition,
  rankingDay,
  worldStanding,
  scoreWorldMatch,
  rankingEvents,
  maxPoints,
  readSave,
} = runInNewContext(
  ['model.js', 'engine.js'].map((f) => readFileSync(f, 'utf8')).join('\n') +
    '\n;({Match,fresh,tourMatch,tourRound,rank,careerMatch,careerPosition,rankingDay,worldStanding,scoreWorldMatch,rankingEvents,maxPoints,readSave})',
)
const today = rankingDay()
function end(g, win) {
  for (let i = 0; i < 55 && g.phase !== 'over'; i++) {
    g.finish(Number(!win), '比赛得分')
    if (g.phase !== 'over') g.reset()
  }
  assert.equal(g.phase, 'over')
}
function play(p, cfg, win = true, day = today) {
  const g = new Match(cfg, p)
  assert.equal(scoreWorldMatch(p, g, win, day), null)
  end(g, win)
  const r = scoreWorldMatch(p, g, win, day)
  assert(r)
  assert.equal(scoreWorldMatch(p, g, win, day), null)
  return r
}
{
  const p = fresh()
  assert.equal(rank(), 501)
  assert.equal(maxPoints, 7300)
  assert.equal(worldStanding(p).total, 0)
  for (const [i, expected] of [60, 105, 150].entries()) {
    const cfg = tourMatch(p, 0)
    assert.equal(cfg.round, i)
    const earned = play(p, cfg)
    assert.equal(earned.total, expected)
    assert.equal(earned.delta, [60, 45, 45][i])
    assert.equal(worldStanding(p).count, 1)
  }
  assert.equal(tourRound(p, 0), 0)
  assert.equal(play(p, tourMatch(p, 0)).delta, 0)
  assert.equal(play(p, tourMatch(p, 0), false).total, 150)
  assert.equal(tourRound(p, 0), 0)
  assert.equal(p.energy, 3)
  assert.equal(p.pointsBest, 150)
  console.log('✓ 逐轮锁定积分，重复参赛只取本站最高，淘汰后保留成绩，无重复结算')
}
{
  const p = fresh()
  for (let i = 0; i < 5; i++) {
    p.stage = i
    const res = play(p, careerMatch(i))
    assert.equal(res.total, [100, 350, 850, 1850, 3850][i])
    assert.equal(careerPosition(res.total), [401, 301, 201, 101, 20][i])
  }
  p.stage = 0
  p.season = 2
  assert.equal(play(p, careerMatch(0)).delta, 0)
  assert.equal(play(p, careerMatch(0), false).delta, 0)
  for (let id = 0; id < 6; id++) for (let round = 0; round < 3; round++) play(p, tourMatch(p, id))
  const all = worldStanding(p)
  assert.equal(all.count, 8)
  assert.equal(all.total, 7300)
  assert.equal(all.cutoff, 300)
  assert.equal(all.entries.filter((e) => e.points && !e.counted).length, 3)
  assert.equal(careerPosition(all.total), 1)
  assert.equal(p.pointsBest, 7300)
  assert.equal(worldStanding(readSave(JSON.parse(JSON.stringify(p)))).total, 7300)
  console.log('✓ 五站生涯、六站巡回赛按最佳八站排名，候补递补，满分 7300，赛季切换不清零')
}
{
  const p = fresh()
  assert.equal(rankingDay(Date.UTC(2026, 11, 20, 16)) - rankingDay(Date.UTC(2026, 11, 20, 15, 59, 59)), 1)
  for (let i = 0; i < 3; i++) play(p, tourMatch(p, 0), true, today)
  play(p, tourMatch(p, 0, today + 2), true, today + 2)
  assert.equal(worldStanding(p, today + 363).total, 150)
  assert.equal(worldStanding(p, today + 364).total, 60)
  assert.equal(worldStanding(p, today + 366).total, 0)
  assert.equal(tourRound(p, 0, today + 366), 0)
  const q = fresh()
  for (const ev of rankingEvents) q.pointDays[ev.offset + ev.awards.length - 1] = today - 1
  q.pointDays[4] = today - 363
  assert.equal(worldStanding(q, today + 1).total, 5550)
  assert.equal(worldStanding(q, today + 1).cutoff, 250)
  assert.equal(worldStanding(q, today + 363).total, 0)
  console.log('✓ 52 周按北京时间换日，到期后同站次佳成绩和其他候补站依次生效')
}
{
  const p = fresh()
  const legacy = { ...p, season: 4, stage: 1, wins: 20 }
  for (const k of ['pointsBest', 'pointDays', 'tourRuns']) delete legacy[k]
  const migrated = readSave(legacy)
  assert.equal(worldStanding(migrated).total, 3850)
  assert.equal(readSave(migrated).pointsBest, 3850)
  assert.equal(worldStanding(readSave({ ...legacy, season: 1, stage: 2 })).total, 350)
  for (const patch of [
    { pointDays: [1] },
    { tourRuns: [-1] },
    { tourRuns: [0, 0, 3, 0, 0, 0] },
    { pointsBest: 7301 },
    { pointDays: Array(23).fill(-1) },
  ])
    assert.throws(() => readSave({ ...p, ...patch }))
  for (const cfg of [
    { mode: 'quick' },
    { mode: 'classic' },
    { mode: 'challenge' },
    { ...tourMatch(p, 0), diff: 3 },
    { ...careerMatch(0), ai: 3 },
  ]) {
    const g = new Match(cfg, p)
    end(g, true)
    assert.equal(scoreWorldMatch(p, g, true), null)
  }
  const slow = new Match(tourMatch(p, 0), { ...p, speed: 0.75 })
  end(slow, true)
  assert.equal(scoreWorldMatch(p, slow, true), null)
  assert.equal(worldStanding(p).total, 0)
  console.log('✓ 旧档按已完成站点补录一次，非法积分与改动赛制不计分，练习和自由对战不计分')
}
