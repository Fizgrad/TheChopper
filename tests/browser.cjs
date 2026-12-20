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
  // The opponent can otherwise miss the twiddled serve before a return is possible.
  await p.evaluate(() => {
    game.rand = () => 0.8
  })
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
      const [x, y] = ballProjector(g)(0, 1.33, 0.22)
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
  const transitions = await p.evaluate(() => {
    resize()
    const errors = []
    const d = { ...data, motion: true, sound: false }
    const reset = () => new Match({ mode: 'quick' }, d, (type, arg) => sceneEvent(game, type, arg))
    for (const server of [0, 1]) {
      game = reset()
      game.points = [server * 2, 0]
      game.reset()
      renderGame(game)
      if (poses[server].pose.palm !== 1) errors.push('open palm')
      game.input(' ')
      const lift = leadFrame(game, 0.08)
      if (!lift || +lift.front !== server || !lift.toss) errors.push('toss')
      renderGame(game, lift)
      if (leadFrame(game, 0.18) || leadIn) errors.push('toss end')
    }
    for (const motion of [true, false]) {
      game = reset()
      game.d.motion = motion
      game.z = 1
      game.launch(1, aiFeed('爆冲'), -0.65)
      game.x = game.contactX + 0.26
      game.time = 1.2
      game.f.t = game.inputAt
      renderGame(game)
      const previous = poses[0].pose
      game.input('v')
      if (game.phase !== 'out' || game.f.ball.back || game.stats.returns !== 1) errors.push('pivot')
      if (!!leadIn !== motion) errors.push('motion toggle')
      if (motion) {
        const mid = leadFrame(game, leadIn.duration / 2)
        if (!(mid.pose.rootX < previous.rootX && mid.pose.rootX > leadIn.target.rootX)) errors.push('step')
        renderGame(game, mid)
        if (leadFrame(game, 0.15) || game.f.t !== 0) errors.push('pivot end')
      }
      renderGame(game)
      if (poses[0].pose.cross !== 0) errors.push('forehand finish')
    }
    sceneEvent(null, 'reset')
    game = null
    return errors
  })
  assert.deepEqual(transitions, [])
  console.log('✓ 双方抛球、临时侧身换步、关闭动态效果，击球时机不变')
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
      // Inspect actual raster transforms for the sight, paddle and ball.
      // Use a fresh canvas so the normal render loop keeps its own context.
      const screenContext = c
      const isolated = document.createElement('canvas')
      isolated.width = canvas.width
      isolated.height = canvas.height
      c = isolated.getContext('2d')
      let paddle, farPaddle, center, ballZ, pixelRadius
      const drawOrder = []
      const shirt = drawShirt,
        head = drawHead
      drawShirt = (...args) => {
        drawOrder.push('shirt')
        shirt(...args)
      }
      drawHead = (...args) => {
        drawOrder.push('head')
        head(...args)
      }
      const ellipse = c.ellipse.bind(c)
      c.ellipse = function (x, y, rx, ry, ...args) {
        const location = () => new DOMPoint(x, y).matrixTransform(c.getTransform())
        if (x === 0 && y === -32 && rx === 19 && ry === 22) {
          drawOrder.push('bat')
          farPaddle = paddle
          paddle = location()
        }
        if (rx === ry && rx === ballRadius(ballZ) + 1) {
          center = location()
          const m = c.getTransform()
          pixelRadius = rx * Math.hypot(m.a, m.b)
        }
        ellipse(x, y, rx, ry, ...args)
      }
      for (const motion of [false, true]) {
        data.motion = motion
        let scale = null
        game = new Match({ mode: 'quick' }, data, (type, arg) => sceneEvent(game, type, arg))
        game.launch(1, aiFeed('高吊'), 0.6)
        game.f.t = game.f.bounce
        ballZ = position(game.f, game.f.t).z
        for (const depth of [0, 1, 2]) {
          game.z = depth
          pixelRadius = center = null
          renderGame(game)
          const { sx, sy, netY } = courtCamera(depth, motion)
          const ratio = pixelRadius / (sx * (surface(1, 1)[0] - surface(-1, 1)[0]))
          if (scale && Math.abs(scale - ratio) > 1e-7) issues.push('zoom')
          const mark = surface(game.f.land.x, game.f.land.z)
          if (
            !center ||
            Math.abs(center.y + pixelRadius - (netY + (mark[1] - 341) * sy) * viewport.dpr) > 0.5
          )
            issues.push('bounce mark')
          scale = ratio
        }
        for (const [feed, depth, side, key] of [
          ['短球', 0, -0.3, 'i'],
          ['短球', 0, 0.3, 'i'],
          ['高吊', 1, 0.45, 'k'],
          ['平击', 2, -0.8, 'j'],
          ['爆冲', 1, 0.9, 'o'],
          ['机会球', 1, 0.32, 'l'],
          ['爆冲', 1, -0.66, 'v'],
        ]) {
          game = new Match({ mode: 'quick' }, data, (type, arg) => sceneEvent(game, type, arg))
          game.z = depth
          game.launch(1, aiFeed(feed), side)
          game.x = game.contactX + (key === 'o' ? -1.4 : side < 0 ? 0.26 : -0.26)
          game.f.t = game.inputAt
          game.time = 1.1
          const guide = guideLayout(game, game.guide)
          game.input(key)
          if (game.phase !== 'out') issues.push('stroke ' + feed)
          ballZ = game.f.from.z
          paddle = center = null
          drawOrder.length = 0
          renderGame(game)
          if (drawOrder.join() !== 'shirt,head,bat,bat,shirt,head') issues.push('arm occlusion')
          if (
            !paddle ||
            !center ||
            Math.hypot(paddle.x - center.x, paddle.y - center.y) > 0.5 ||
            Math.hypot(guide.cx * viewport.dpr - center.x, guide.cy * viewport.dpr - center.y) > 0.5
          )
            issues.push('contact ' + feed)
        }
        for (const [ai, aim, key] of [
          [0, 1, 'j'],
          [3, 1, 'j'],
          [5, -1, 'k'],
          [5, 1, 'j'],
          [1, 1, 'o'],
        ]) {
          game = new Match(
            { mode: 'quick', ai },
            data,
            (type, arg) => sceneEvent(game, type, arg),
            () => 0.81,
          )
          game.z = 1
          game.launch(1, aiFeed('爆冲'), -0.5)
          game.x = game.contactX + 0.26
          game.f.t = game.inputAt
          game.time = 1.2
          game.aim = aim
          game.input(key)
          game.f.t = 1
          game.botX = game.f.botGoal
          game.time += game.f.duration
          const prep = strokeCue(game, true)
          game.reply()
          if (game.f.ball.back !== prep.back) issues.push('rival switch')
          ballZ = game.f.from.z
          farPaddle = paddle = center = null
          renderGame(game)
          if (!center || !farPaddle || Math.hypot(farPaddle.x - center.x, farPaddle.y - center.y) > 0.5)
            issues.push('far contact ' + ai)
        }
      }
      drawShirt = shirt
      drawHead = head
      c = screenContext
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
  console.log('✓ 九种尺寸下检查跑位、按键、准星、双方拍心、手臂遮挡、球体缩放与触台位置，无浏览器错误')
}
check()
  .catch((e) => {
    console.error(e)
    process.exitCode = 1
  })
  .finally(() => browser?.close())
