// Run in a disposable profile. Use CHROME if the executable is elsewhere.
const { chromium } = require('playwright-core')
const { pathToFileURL } = require('node:url')
const { resolve } = require('node:path')
const assert = require('node:assert/strict')
let browser
async function check() {
  browser = await chromium.launch({
    executablePath: process.env.CHROME || '/usr/bin/google-chrome',
    args: ['--no-sandbox'],
  })
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 }, hasTouch: true })
  const errors = []
  p.on('pageerror', (e) => {
    console.error(e)
    errors.push(e.message)
  })
  p.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text())
  })
  const url = pathToFileURL(resolve(process.argv[2] || 'index.html')).href
  const read = (code) => p.evaluate(code)
  const btn = (action) => p.locator('[data-do="' + action + '"]:visible').first()
  const click = async (...keys) => {
    for (const key of keys) await btn(key).click({ timeout: 3500 })
  }
  const press = (key) => p.keyboard.press(key)
  await p.goto(url)
  await p.evaluate(() => document.fonts.ready)
  assert(await read('Promise.all(venues.map(i=>i.decode())).then(()=>venues.every(i=>i.naturalWidth>1000))'))
  await click('sound', 'profile')
  await p.fill('#name', '风之削')
  await click(
    'rename',
    'back',
    'skills',
    'upgrade:0',
    'back',
    'shop',
    'part:2',
    'equip:6',
    'sponge:3',
    'back',
  )
  await p.reload()
  assert.deepEqual(
    await read('[data.name,data.sound,data.skills[0],data.sp,data.kit[2],data.kit[4],data.coins]'),
    ['风之削', false, 1, 2, 6, 1.5, 850],
  )
  await click('book', 'tab:1', 'select:6', 'zoom:1', 'rotate:1', 'tab:2', 'set:0', 'back')
  await click('settings', 'speed:0', 'back', 'quick', 'ai:1', 'venue:2', 'start:quick')
  await press('f')
  assert(await read('game.flip'))
  await press('Space')
  await p.waitForFunction(() => game.phase === 'in' && game.f.t > game.inputAt - 0.12)
  await press('j')
  await p.waitForFunction(() => game.phase === 'out' || game.phase === 'point', {}, { timeout: 4000 })
  assert.equal(await read('game.stats.returns'), 1)
  await press('Escape')
  await click('settings', 'toggle:motion', 'back', 'resume')
  await press('Escape')
  await click('confirm', 'home')
  console.log('✓ 实时键盘击球、暂停、设置、配拍与存档')
  await click('help', 'tutorial')
  assert(
    await p.evaluate(() => {
      // Render the ball alone. The center must be a solid, bright pixel, independent of trails.
      const mainContext = c
      const isolated = document.createElement('canvas')
      isolated.width = 1280
      isolated.height = 720
      c = isolated.getContext('2d')
      const g = { server: 0, x: -0.24, z: 0, time: 0 }
      drawBall(g, null)
      const [x, y] = surface(0, 1.33, 0.22)
      const [r, v, b, a] = c.getImageData(x, y, 1, 1).data
      c = mainContext
      return a === 255 && r > 240 && v > 226 && b > 158
    }),
  )
  await press('Space')
  for (const [step, k] of ['j', 'k', 'l', 'i'].entries()) {
    await p.waitForFunction(
      (index) => game.lesson === index && game.phase === 'in' && game.f.t >= game.inputAt,
      step,
    )
    if (k === 'k') await press('f')
    await press(k)
  }
  await p.waitForFunction(() => screen === 'result')
  await click('home')
  assert(await read('data.taught'))
  console.log('✓ 球体中心像素、四步实操教学与首次奖励')
  await p.setViewportSize({ width: 390, height: 844 })
  for (let key of ['lab', 'feed:2', 'start:lab', 'key: ']) await btn(key).tap()
  await p.waitForFunction(() => game.phase === 'in' && game.f.t > 0.6)
  await btn('key:i').tap()
  await p.waitForFunction(() => game.phase === 'out', {}, { timeout: 3000 })
  assert((await p.locator('.readout').innerText()).includes('RPM'))
  await btn('pause').tap()
  await click('shop', 'part:0', 'equip:1', 'back', 'resume')
  assert.equal(await read('game.d.kit[0]'), 1)
  await press('Escape')
  await click('confirm', 'home')
  console.log('✓ 竖屏触摸爆挑、试拍数据显示、暂停调拍')
  await p.setViewportSize({ width: 1366, height: 768 })
  // Fast-forward simulation between inputs, using the normal DOM key listeners for the rally.
  const finish = () =>
    p.evaluate(() => {
      cancelAnimationFrame(raf)
      let seed = 17
      game.rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
      const key = (k, down = true) =>
        document.dispatchEvent(
          new KeyboardEvent(down ? 'keydown' : 'keyup', {
            key: k,
            code: k.startsWith('Arrow') ? k : k === ' ' ? 'Space' : 'Key' + k.toUpperCase(),
          }),
        )
      for (let j = 0; j < 1e5 && game.phase !== 'over'; j++) {
        if (game.phase === 'ready') {
          if (game.drill === 2) {
            key('f')
            key(game.taskSpin)
          } else key(' ')
        }
        if (game.phase === 'in') {
          if (game.drill === 0) key('s', game.trials % 2 === 1)
          if (game.drill === 1) key(game.target < 0 ? 'ArrowLeft' : 'ArrowRight')
          if (game.f.t > game.inputAt - 0.09 && !game.queue) {
            const b = game.f.ball
            key(
              ['j', 'i', 'j', 'o', game.lastFeed === '平击' ? 'k' : 'j'][game.drill] ||
                (b.chance ? 'l' : b.depth < 0.44 ? 'i' : game.last?.key === 'j' ? 'k' : 'j'),
            )
          }
        }
        game.run(0.025)
      }
      return { screen, success: game.success, win: outcome?.win }
    })
  for (let i = 0; i < 5; i++) {
    await click('career', 'train', 'drill:' + i)
    const r = await finish()
    assert.equal(r.screen, 'result')
    assert.equal(r.success, 8, '训练 ' + i)
    await click('home')
  }
  console.log('✓ 五个训练项目均为 8/8')
  for (let i = 0; i < 5; i++) {
    await click('career', 'sponsor', 'sign:1', 'back', 'start:career')
    const r = await finish()
    assert(r.win)
    assert.equal(r.screen, 'result')
    await click('home')
  }
  assert.equal(await read('data.season'), 2)
  assert(await read('drops.every(owns)'))
  await click('book', 'tab:2', 'trail', 'edge', 'set:2', 'back')
  for (let i = 0; i < 3; i++) {
    await click('challenges', 'challenge:' + i)
    assert((await finish()).win)
    await click('home')
  }
  await p.reload()
  assert.deepEqual(await read('[data.clears.length,data.records[1].wins,data.season,data.trail,data.edge]'), [
    3,
    5,
    2,
    1,
    true,
  ])
  console.log('✓ 五站生涯晋级、装备掉落、图鉴战绩、套装领取、三项残局结算')
  await click('profile')
  const [download] = await Promise.all([p.waitForEvent('download'), click('download')])
  const file = await download.path()
  await p.fill('#name', '新名字')
  await click('rename')
  await p.locator('#backup').setInputFiles(file)
  await p.waitForFunction(() => screen === 'restore')
  assert.equal(await read('data.name'), '新名字')
  await click('applySave')
  assert.equal(await read('data.name'), '风之削')
  await p
    .locator('#backup')
    .setInputFiles({ name: 'invalid.json', mimeType: 'application/json', buffer: Buffer.from('{}') })
  await p.waitForFunction(() => document.querySelector('#toast').textContent.includes('有效 JSON'))
  assert.equal(await read('data.name'), '风之削')
  await click('back')
  console.log('✓ 存档导出、确认后导入、拒绝无效文件')
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [812, 375],
    [568, 320],
    [1024, 768],
    [900, 900],
    [768, 1024],
    [1280, 720],
    [1600, 900],
  ]) {
    await p.setViewportSize({ width, height })
    const overflow = await p.evaluate(() => {
      const issues = []
      function overlaps(a, b) {
        const m = a.getBoundingClientRect(),
          n = b.getBoundingClientRect()
        return (
          Math.min(m.right, n.right) - Math.max(m.left, n.left) > 2 &&
          Math.min(m.bottom, n.bottom) - Math.max(m.top, n.top) > 2
        )
      }
      if (overlaps(document.querySelector('nav'), document.querySelector('footer')))
        issues.push('menu/footer')
      const testGame = new Match({ mode: 'quick' }, data)
      play.hidden = false
      resize()
      testGame.start()
      for (const extended of [false, true]) {
        more = extended
        lastControls = ''
        ui(testGame)
        const right = play.querySelector('[data-do="move:d"]')
        const moreButton = play.querySelector('[data-do="more"]')
        if (overlaps(right, moreButton)) issues.push('right/more')
        const buttons = [...controls.querySelectorAll('button')].map((el) => el.getBoundingClientRect())
        if (buttons.some((r) => r.left < 0 || r.right > innerWidth + 1 || r.bottom > innerHeight))
          issues.push('buttons outside')
        const safeY = Math.min(...buttons.map((r) => r.top))
        for (const motion of [false, true]) {
          game = testGame
          data.motion = motion
          let prev = 0
          for (const depth of [0, 0.25, 0.5, 1, 1.5, 1.75, 2]) {
            const camera = courtCamera(depth, motion)
            const { feet, spacing, netY, sy, sx, half } = camera
            if (feet <= prev || feet + 15 * playerScale(depth) * sy > safeY)
              issues.push('depth/controls ' + depth)
            if (feet <= netY + sy * (609 - 341)) issues.push('player inside table')
            prev = feet
            for (const side of [-1, 0, 1]) {
              game.x = side * courtLimit
              game.z = depth
              const x = innerWidth / 2 + game.x * spacing
              const drag = courtPoint(x, feet)
              if (Math.abs(drag.x - game.x) > 0.002 || Math.abs(drag.z - depth) > 0.002) issues.push('drag')
              if (Math.min(x, innerWidth - x) < 115 * playerScale(depth) * sx) issues.push('player outside')
              const [u, v] = ballProjector(game)(-side * 1.48, 2.32, 0.21)
              const bx = innerWidth / 2 + game.x * (spacing - half) + (u - 640) * sx
              const by = netY + (v - 341) * sy
              if (bx < 0 || bx > innerWidth || by > safeY) issues.push('wide ball outside')
            }
          }
        }
      }
      game = null
      play.hidden = true
      for (const page of [
        'quick',
        'career',
        'lab',
        'skills',
        'settings',
        'shop',
        'help',
        'train',
        'profile',
        'book',
      ]) {
        show(page, true)
        const body = document.querySelector('.body')
        if (body.scrollWidth > body.clientWidth + 2) issues.push([page, body.scrollWidth - body.clientWidth])
        hide()
      }
      for (const b of home.querySelectorAll('button')) {
        const r = b.getBoundingClientRect()
        if (r.left < 0 || r.right > innerWidth + 1 || r.top < 0 || r.bottom > innerHeight + 1)
          issues.push(b.dataset.do)
      }
      return issues
    })
    assert.deepEqual(overflow, [], width + 'px 溢出 ' + JSON.stringify(overflow))
  }
  assert.deepEqual(errors, [])
  console.log('✓ 九种尺寸下检查跑位、拖动、来球及普通和进阶按键，无浏览器错误')
}
check()
  .catch((e) => {
    console.error(e)
    process.exitCode = 1
  })
  .finally(() => browser?.close())
