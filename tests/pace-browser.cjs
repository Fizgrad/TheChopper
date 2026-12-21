// Exercise the shooting controls on the actual clock in a disposable profile.
// The visual checks below render the same frozen ball to an isolated surface.
const { chromium } = require('playwright-core')
const { pathToFileURL } = require('node:url')
const { resolve } = require('node:path')
const assert = require('node:assert/strict')
const target = process.argv[2] || 'index.html'
async function check() {
  const browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome' })
  const errors = []
  try {
    const p = await browser.newPage({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
      locale: 'zh-CN',
    })
    p.on('pageerror', (e) => errors.push(e.message))
    p.setDefaultTimeout(8000)
    const button = (key) => p.locator('[data-do="' + key + '"]:visible').first()
    await p.goto(/^https?:/.test(target) ? target : pathToFileURL(resolve(target)).href, {
      waitUntil: 'domcontentloaded',
      timeout: 90000,
    })
    await p.evaluate(() => document.fonts.ready)
    await button('lab').tap()
    const select = async (name) => p.locator('.seg:visible').getByText(name, { exact: true }).tap()
    await select('连续对拉')
    await button('start:lab').tap()
    await p.locator('.serve').tap()
    await p.keyboard.press('e')
    const speeds = []
    for (let i = 0; i < 5; i++) {
      const key = i === 4 ? 'j' : 'l'
      await p.waitForFunction(
        (key) => game.phase === 'in' && game.receive(key).ready && game.f.t >= game.inputAt - 0.1,
        key,
      )
      const before = await p.evaluate(() => [game.rally, game.f.ball.speed, game.f.ball.drives])
      assert.equal(before[0], 2 * i + 1)
      assert.equal(before[2], before[0])
      if (i % 2 === 0) await button('key:' + key).tap()
      else await p.keyboard.press(key)
      await p.waitForFunction(() => game.phase === 'out')
      const shot = await p.evaluate(() => [
        game.f.ball.drives,
        game.f.ball.speed,
        document.querySelector('.drivePace')?.textContent || '',
        !!document.querySelector('.drivePace.peak'),
      ])
      if (key === 'l') {
        assert.equal(shot[0], i * 2 + 2)
        assert(shot[2].includes('对拉 ' + shot[0] + ' 板') && shot[2].includes(shot[1] + ' km/h'))
        assert.equal(shot[3], i === 3)
        speeds.push(before[1], shot[1])
      } else {
        assert.equal(shot[0], 0)
        assert(shot[1] < 45 && !shot[2])
      }
    }
    assert(speeds[7] > speeds[0] * 1.4)
    await p.waitForFunction(() => game.phase === 'in' && game.f.ball.drives === 1)
    assert.equal(await p.evaluate(() => game.f.ball.speed), 65)
    await button('pause').tap()
    console.log('✓ 手机触控与键盘逐板对拉 ' + speeds.join(' → ') + ' km/h，削球后清除提速并正常恢复供球')
    const areas = await p.evaluate(() => {
      const prev = c
      const canvas = document.createElement('canvas')
      canvas.width = 1280
      canvas.height = 840
      c = canvas.getContext('2d', { willReadFrequently: true })
      const m = new Match({ mode: 'lab' }, fresh())
      m.launch(1, aiFeed('平击'), 0.72)
      m.f.t = 0.55
      const area = (speed, spin, motion = true) => {
        c.clearRect(0, 0, 1280, 840)
        m.f.ball.speed = speed
        m.f.ball.spin = spin
        m.d.motion = motion
        drawBall(m, m.f)
        const alpha = c.getImageData(0, 0, 1280, 840).data
        let sum = 0
        for (let i = 3; i < alpha.length; i += 4) sum += alpha[i]
        return sum
      }
      try {
        return [
          [25, 70, 115, 165].map((v) => area(v, 0)),
          [0, 3100, 5700, 9200].map((r) => area(68, r)),
          [25, 115].map((v) => area(v, 4600, false)),
        ]
      } finally {
        c = prev
      }
    })
    for (const row of areas.slice(0, 2))
      for (let i = 1; i < row.length; i++) assert(row[i] > row[i - 1], JSON.stringify(areas))
    assert.equal(areas[2][0], areas[2][1])
    assert.deepEqual(errors, [])
    console.log('✓ 隔离渲染对比，四档速度和四档旋转下实绘光效依次加强，关闭动态效果后保持一致')
  } finally {
    await browser.close()
  }
}
check().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
