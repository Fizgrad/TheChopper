const { chromium } = require('playwright-core')
const { pathToFileURL } = require('node:url')
const { resolve } = require('node:path')
const assert = require('node:assert/strict')

async function check() {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME || '/usr/bin/google-chrome',
    args: ['--no-sandbox'],
  })
  try {
    const p = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
    p.setDefaultTimeout(5800)
    const errors = []
    p.on('pageerror', (e) => {
      errors.push(e.message)
      console.error(e.message)
    })
    const file = process.argv[2] || 'index.html'
    const url = file.startsWith('https://') ? file : pathToFileURL(resolve(file)).href
    await p.goto(url, { waitUntil: 'domcontentloaded', timeout: 120000 })
    const click = async (...keys) => {
      for (const k of keys)
        await p
          .locator('[data-do="' + k + '"]:visible')
          .last()
          .tap()
    }
    const read = (s) => p.evaluate(s)
    const score = () => read('worldStanding(data).total')
    await click('settings', 'speed:0', 'back', 'world')
    assert.equal(await p.locator('.stopRow').count(), 6)
    await click('worldTab:1')
    assert.equal(await p.locator('.worldLines .worldLine').count(), 11)
    await click('worldTab:0', 'draw:0', 'enterTour')
    assert.deepEqual(await read('[game.cfg.mode,game.cfg.round,game.need,game.d.speed,data.speed]'), [
      'tour',
      0,
      1,
      1,
      0.75,
    ])
    await click('pause', 'settings')
    assert.equal(await p.locator('[data-do^="speed:"]').count(), 0)
    await click('back', 'resume')
    // Play a full first round using the two starter strokes and manual movement.
    const result = await p.evaluate(() => {
      cancelAnimationFrame(raf)
      let seed = 27
      game.rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
      for (let i = 0; i < 70000 && game.phase !== 'over'; i++) {
        if (game.phase === 'ready') game.input(' ')
        if (game.phase === 'in') {
          const attack = game.f.ball.chance
          game.pointer = { x: game.contactX + (attack ? -0.22 : 0.22), z: game.f.ball.depth < 0.44 ? 0 : 1 }
          if (game.f.t > game.inputAt - 0.06 && !game.queue) game.input(attack ? 'l' : 'j')
        }
        game.run(0.02)
      }
      return {
        win: outcome?.win,
        score: game.history,
        returns: game.stats.returns,
        delta: game.pointAward?.delta,
      }
    })
    assert(result.win && result.returns > 0 && result.delta === 60, JSON.stringify(result))
    assert.equal(await score(), 60)
    assert.equal(await read('data.energy'), 3)
    await click('points')
    assert.equal(await p.locator('.worldLine.counted').count(), 1)
    assert((await p.locator('.worldLine.counted').textContent()).includes('四强'))
    await click('back', 'again')
    assert.equal(await read('screen'), 'tourInfo')
    await p.reload({ waitUntil: 'domcontentloaded', timeout: 120000 })
    await click('world', 'draw:0', 'enterTour')
    assert.deepEqual(await read('[game.cfg.round,game.ai,worldStanding(data).total]'), [1, 2, 60])
    console.log('✓ 以初始两招实战晋级，首轮 ' + result.score[0] + '，刷新续赛、标准球速和积分明细')
    // Drive game-point transitions to cover both finals and a failed re-entry.
    const close = async (win) =>
      p.evaluate((win) => {
        cancelAnimationFrame(raf)
        for (let j = 0; j < 11; j++) {
          game.finish(win ? 0 : 1, '本局结束')
          if (j < 10) game.reset()
        }
        return [game.pointAward.total, game.pointAward.delta, data.tourRuns[0], data.energy]
      }, win)
    assert.deepEqual(await close(true), [105, 45, 2, 3])
    await click('again', 'enterTour')
    assert.deepEqual(await close(true), [150, 45, 0, 3])
    await click('again', 'draw:0', 'enterTour')
    assert.deepEqual(await close(true), [150, 0, 1, 3])
    await click('again', 'enterTour')
    assert.deepEqual(await close(false), [150, 0, 0, 3])
    await click('home', 'career', 'start:career')
    assert.deepEqual(await close(true), [250, 100, 0, 1])
    await click('home', 'profile', 'world', 'worldTab:1')
    assert.equal(await p.locator('.worldLine.counted').count(), 2)
    console.log('✓ 冠军分仅替换当前站成绩，重复挑战与淘汰保分，生涯冠军另计')
    for (const [width, height] of [
      [320, 568],
      [390, 844],
      [568, 320],
      [844, 390],
      [1024, 768],
      [1280, 720],
    ]) {
      await p.setViewportSize({ width, height })
      const problems = await p.evaluate(() => {
        const issues = []
        leave()
        for (const b of document.querySelectorAll('footer button')) {
          const r = b.getBoundingClientRect()
          if (r.left < 0 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) issues.push('footer')
        }
        data.pointDays.fill(rankingDay())
        data.pointsBest = maxPoints
        WorldTour.select(5)
        for (const key of ['world', 'points', 'tourInfo', 'career', 'profile']) {
          show(key, true)
          const e = modal.querySelector('.body')
          if (e.scrollWidth > e.clientWidth + 1) issues.push(key)
          if (key === 'points' && e.querySelectorAll('.worldLine.counted').length !== 8) issues.push('count')
        }
        return issues
      })
      assert.deepEqual(problems, [], width + 'x' + height + ' ' + problems)
    }
    assert.deepEqual(errors, [])
    console.log('✓ 满分时八站入榜，六种尺寸的主页、赛程、对阵和积分面板无横向溢出')
  } finally {
    await browser.close()
  }
}
check().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
