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
  assert.equal(await read('data.learned.join()'), 'j,l')
  await click('coach')
  assert.equal(await read("document.querySelectorAll('.course').length"), 5)
  const view = (name) => p.locator('[data-view="' + name + '"]')
  const beat = (name) => p.locator('[data-beat="' + name + '"]')
  await beat('hit').click()
  assert.equal(await view('phase').textContent(), '触球')
  assert.equal(await view('slider').inputValue(), '0')
  await view('rear').click()
  await view('rate').selectOption('0.25')
  await view('zoom').click()
  await view('prev').click()
  assert.equal(await view('time').textContent(), '-17 ms')
  await press('ArrowRight')
  assert.equal(await view('time').textContent(), '0 ms')
  await press('j')
  assert.equal(await read('course'), 'j')
  assert.equal(await view('rate').inputValue(), '0.25')
  assert.equal(await view('rear').getAttribute('aria-pressed'), 'true')
  assert.equal(await view('zoom').getAttribute('aria-expanded'), 'true')
  await beat('finish').click()
  await p.locator('[data-move="quick"]').click()
  assert.equal(await view('slider').inputValue(), String(await read("demoTiming('quick').finish")))
  assert((await beat('finish').textContent()).includes('小幅收拍'))
  await press('Escape')
  assert.equal(await read('screen'), 'coach')
  assert.equal(await view('zoom').getAttribute('aria-expanded'), 'false')
  await view('front').click()
  const previews = await p.evaluate(() => {
    const visited = []
    for (const k of courseKeys) {
      doAction('course:' + k)
      const moves = demoVariants[k] ? [k, demoVariants[k][1]] : [k]
      for (const move of moves) {
        document.querySelector('[data-move="' + move + '"]')?.click()
        for (const [name, ms] of Object.entries(demoTiming(move))) {
          document.querySelector('[data-beat="' + name + '"]').click()
          const shown = +document.querySelector('[data-view="slider"]').value
          if (shown !== ms) throw Error(move + ' ' + name + ' ' + shown)
        }
        visited.push(move)
      }
    }
    doAction('course:c')
    return visited
  })
  assert.equal(new Set(previews).size, 25)
  assert.equal(await read('data.learned.join()'), 'j,l')
  await view('play').click()
  await p.waitForFunction(
    () => +document.querySelector('[data-view="slider"]').value !== demoTiming('c').finish,
  )
  console.log('✓ 25 种动作示范、分解定格、换手法、正背视角、逐帧和放大')
  await click('listen')
  await p.waitForFunction(() => ctxAudio?.state === 'running')
  assert(await read("samples.has('c:反胶')"))
  // Exercise the same preview and output path as a real shot.
  assert.deepEqual(
    await p.evaluate(() => {
      const logged = []
      const play = AudioBufferSourceNode.prototype.start
      AudioBufferSourceNode.prototype.start = function (t) {
        const entry = [...samples.entries()].find(([, b]) => b === this.buffer)
        logged.push([entry[0].split(':').slice(0, 2).join(':'), t - ctxAudio.currentTime > 0.09])
        return play.call(this, t)
      }
      previewTechnique('j')
      previewTechnique('l')
      previewTechnique('f')
      racketSound(aiFeed('爆冲'), true, 0.5, 0.15)
      setSound(false)
      previewTechnique('c')
      setSound(true)
      AudioBufferSourceNode.prototype.start = play
      return logged
    }),
    [
      ['j:长胶', false],
      ['l:反胶', false],
      ['f:', false],
      ['l:', true],
    ],
  )
  await click('back')
  const soundCheck = await p.evaluate(() => {
    const state = []
    for (const name of ['clap', 'cheer', 'roar']) {
      playCrowd(name)
      state.push(audience?.source.buffer === samples.get('crowd:' + name))
    }
    setCrowd(false)
    playCrowd('roar')
    playImpact('table')
    state.push(!audience && samples.has('table:'))
    setCrowd(true)
    playCrowd('roar')
    setSound(false)
    playCrowd('cheer')
    state.push(!audience)
    setSound(true)
    return state
  })
  assert(soundCheck.every(Boolean))
  await click('settings', 'toggle:crowd', 'back')
  await p.reload()
  assert.deepEqual(await read('[data.crowd,data.sound]'), [false, true])
  await click('settings', 'toggle:crowd', 'back')
  console.log('✓ 周教练试听、两面音色、对手出拍延迟和静音')
  await p.evaluate(() => {
    const old = { ...fresh(), name: '上周选手', xp: 110, assist: true, matches: 8, kit: [0, 4, 5, 1, 0] }
    delete old.learned
    delete old.crowd
    delete old.phonePad
    localStorage.setItem(saveKey, JSON.stringify(old))
  })
  await p.reload()
  assert.deepEqual(
    await read('[data.name,data.xp,data.matches,data.kit[4],data.learned.join(),"assist" in data]'),
    ['上周选手', 110, 8, 0, 'j,l', false],
  )
  await click('settings')
  assert(await read('data.crowd'))
  assert.equal(await read('data.phonePad'), false)
  assert.equal(await p.locator('[data-do="toggle:assist"]').count(), 0)
  await click('back', 'quick', 'start:quick')
  assert.equal(await p.locator('[data-do^="move:"]').count(), 4)
  assert.equal(await p.locator('#controls .action').count(), 2)
  for (const k of ['f', 'o', 'i', 'k', '3']) await press(k)
  assert.deepEqual(await read('[game.phase,game.flip,game.x,game.z]'), ['ready', false, 0, 0])
  for (const [key, aim] of [
    ['q', -1],
    ['e', 1],
    ['r', 0],
    ['ArrowLeft', -1],
    ['ArrowRight', 1],
    ['ArrowDown', 0],
  ]) {
    await press(key)
    await p.waitForFunction(
      (aim) =>
        game.aim === aim &&
        controls.querySelector('.aim .active[aria-pressed=true]')?.dataset.do === 'aim:' + (aim + 1),
      aim,
      { timeout: 1800 },
    )
  }
  await press('Shift+q')
  assert.deepEqual(await read('[game.aim,game.hopState,game.x,game.stamina]'), [-1, 'ready', 0, 100])
  await p.keyboard.down('ShiftLeft')
  await press('d')
  await p.waitForFunction(() => controls.querySelector('.hop').dataset.state === 'recover')
  assert.deepEqual(await read('[game.x,game.z,game.balance,game.stamina]'), [1, 0, 64, 84])
  assert(await read("parseFloat(controls.style.getPropertyValue('--hop-progress'))>0"))
  await p.waitForFunction(() => !game.hop)
  await p.keyboard.down('ShiftLeft') // key repeat
  await p.keyboard.up('ShiftLeft')
  assert.equal(await read('game.hopState'), 'ready')
  await p.keyboard.down('a')
  await press('ShiftRight')
  await p.keyboard.up('a')
  await p.waitForFunction(() => game.hopState === 'recover')
  assert(await read('game.x <= 0 && !game.keys.size && !game.hopArmed'))
  await p.waitForFunction(() => !game.hop)
  await p.keyboard.down('Shift')
  assert(await read('game.hopArmed'))
  await press('Escape')
  await p.keyboard.up('Shift')
  assert.equal(await read('game.hopArmed'), false)
  await click('confirm', 'home')
  console.log('✓ 落点键、方向键兼容、左右 Shift、跳步还原与按住防连跳')
  // Work in a fresh save from here, leaving real user data untouched.
  await p.evaluate(() => localStorage.removeItem(saveKey))
  await p.reload()
  await click('career', 'train', 'drill:1')
  assert.equal(await read('course'), 'i')
  await click('study:i')
  await press('Space')
  await p.waitForFunction(() => game.phase === 'in' && game.f.t >= game.inputAt)
  assert.equal(await read('game.zone'), 1)
  assert(await read('game.guide.move[0].includes("上台")'))
  await btn('hop').tap()
  await btn('move:w').tap()
  await p.waitForFunction(() => game.hopState === 'recover', null, { timeout: 2500 })
  assert.deepEqual(await read('[game.z,game.guide.ready,game.stamina]'), [0, true, 84])
  await btn('aim:2').tap()
  assert.equal(await read('game.aim'), 1)
  await btn('aim:1').tap()
  assert.equal(await read('game.aim'), 0)
  await press('Escape')
  await click('confirm', 'backCoach')
  assert.equal(await read('data.learned.join()'), 'j,l')
  await click('back')
  console.log('✓ 旧档迁移、初始两招、键盘锁定、短球手动跑位、专项课前置与中退')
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
  await click('coach', 'group:3', 'study:f')
  await press('Space')
  for (let i = 0; i < 3; i++) {
    await p.waitForFunction(
      (i) => game.success === i && game.phase === 'in' && game.f.t >= game.inputAt - 0.07,
      i,
    )
    if (i === 0) {
      await press('j')
      assert.equal(await read('game.phase'), 'in')
      assert(!(await read('data.learned.includes("f")')))
    }
    await press('f')
    await press('j')
    await p.waitForFunction(() => game.phase === 'out')
    assert(!(await read('data.learned.includes("f")')))
    assert(await read('game.f.ball.flipUsed'))
  }
  await p.waitForFunction(() => screen === 'result')
  assert(await read('data.learned.includes("f")'))
  await click('backCoach')
  assert(await read("document.querySelector('[data-do=\"course:f\"]').classList.contains('known')"))
  await p.reload()
  assert.deepEqual(await read('[data.learned.join(),data.energy,data.matches,data.xp]'), ['j,l,f', 3, 0, 0])
  console.log('✓ 实时倒板课程，三球落台后写入，刷新后保留且不扣精力')
  await click('book', 'tab:1', 'select:6', 'zoom:1', 'rotate:1', 'tab:2', 'set:0', 'back')
  await click('settings', 'speed:0', 'back', 'quick', 'ai:1', 'venue:2', 'start:quick')
  assert.equal(await p.locator('#controls .action').count(), 3)
  await press('f')
  assert(await read('game.flip'))
  // The opponent can otherwise miss the twiddled serve before a return is possible.
  await p.evaluate(() => {
    game.rand = () => 0.8
  })
  await press('Space')
  // This side-topspin loop now kicks just beyond a stationary player's reach.
  await p.waitForFunction(() => game.phase === 'in')
  assert(await read('game.f.ball.side > 0 && game.guide.move?.[0].includes("右")'))
  await p.keyboard.down('d')
  await p.waitForFunction(() => game.x >= 0.16)
  await p.keyboard.up('d')
  await p.waitForFunction(() => game.phase === 'in' && game.receive('l').ready)
  assert.equal(await read('game.zone'), 0)
  assert(await read('game.receive("l").ready'))
  await press('l')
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
  for (const [step, k] of ['j', 'l', 'j', 'l'].entries()) {
    await p.waitForFunction(
      (index) => game.lesson === index && game.phase === 'in' && game.f.t >= game.inputAt,
      step,
    )
    if (step >= 2) {
      const moves = step === 2 ? ['a'] : ['d', 'w']
      for (const key of moves) await p.keyboard.down(key)
      await p.waitForFunction(() => game.guide.ready)
      for (const key of moves) await p.keyboard.up(key)
    }
    await press(k)
  }
  await p.waitForFunction(() => screen === 'result')
  await click('home')
  assert(await read('data.taught'))
  console.log('✓ 球体中心像素、四步实操教学与首次奖励')
  // Replay every course (including the two basics) through the DOM. Only
  // shorten real-time waits. No direct grants or modifications to a score.
  const courses = await p.evaluate(() => {
    const failures = []
    const choose = (a) => document.querySelector('[data-do="' + a + '"]').click()
    const input = (k) => document.dispatchEvent(new KeyboardEvent('keydown', { key: k }))
    for (const [index, [, keys]] of courseGroups.entries()) {
      for (const k of keys) {
        choose('coach')
        choose('group:' + index)
        choose('course:' + k)
        choose('study:' + k)
        cancelAnimationFrame(raf)
        const before = data.learned.join()
        for (let frame = 0; frame < 1200 && game.phase !== 'over'; frame++) {
          if (game.phase === 'ready') input(game.server ? ' ' : k)
          if (game.phase === 'in') {
            if (k === 'v' && game.x > -0.5) game.keys.add('a')
            else if (game.f.ball.depth < 0.44 && game.z > 0.1) game.keys.add('w')
            else game.keys.clear()
            if (game.f.t >= game.inputAt - 0.07 && !game.queue) {
              if (k === 'f' && !game.twiddled) input('f')
              input(k === 'f' ? 'j' : k)
            }
          }
          if (game.success < 3 && data.learned.join() !== before) failures.push('early ' + k)
          game.run(0.025)
        }
        if (screen !== 'result' || !data.learned.includes(k) || game.success !== 3 || game.trials !== 3)
          failures.push('course ' + k)
        choose('home')
      }
    }
    return { failures, total: data.learned.length, xp: data.xp, energy: data.energy }
  })
  assert.deepEqual(courses, { failures: [], total: 20, xp: 50, energy: 3 })
  await p.reload()
  assert.equal(await read('data.learned.length'), 20)
  console.log('✓ 已通过 20 门课程，复习不重复奖励，所有动作刷新后保留')
  await p.setViewportSize({ width: 390, height: 844 })
  const touch = await p.context().newCDPSession(p)
  const floorTap = async (x, z) => {
    const [px, py] = await p.evaluate(
      ([x, z]) => {
        const { feet, spacing } = courtCamera(z, data.motion)
        return [innerWidth / 2 + x * spacing, feet]
      },
      [x, z],
    )
    await p.touchscreen.tap(px, py)
  }
  const pad = p.locator('[data-do^="move:"]')
  await click('quick', 'start:quick')
  assert.equal(await pad.count(), 0)
  assert.equal(await p.locator('.aim button').count(), 3)
  for (const end of ['touchEnd', 'touchCancel']) {
    const point = (type, x) =>
      touch.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: x ? [{ x, y: 506, id: 0 }] : [],
      })
    await point('touchStart', 65)
    if (end === 'touchEnd') await point('touchMove', 318)
    await point(end)
    assert(await read('!courtPress && !game.pointer'))
  }
  await floorTap(-1.15, 1.8)
  await p.waitForFunction(() => !game.pointer && game.x < -1.1 && game.z > 1.75, null, { timeout: 2800 })
  await floorTap(1.1, 0.4)
  await floorTap(0.3, 1.3)
  await p.waitForFunction(() => !game.pointer && Math.abs(game.x - 0.3) < 0.03, null, { timeout: 2500 })
  assert(await read('Math.abs(game.z - 1.3) < 0.04'))
  await btn('hop').tap()
  await floorTap(-0.7, 0)
  await p.waitForFunction(() => game.hopState === 'recover', null, { timeout: 2500 })
  assert(await read('game.x < 0 && game.z < 0.65'))
  await p.setViewportSize({ width: 844, height: 390 })
  assert.equal(await pad.count(), 0)
  await floorTap(1.45, 2)
  await btn('pause').tap()
  assert(await read('!game.pointer && !courtPress'))
  await click('settings', 'toggle:phonePad')
  assert.equal(await btn('toggle:phonePad').getAttribute('aria-checked'), 'true')
  await click('back', 'resume')
  assert.equal(await pad.count(), 4)
  await p.reload()
  await p.setViewportSize({ width: 390, height: 844 })
  assert(await read('data.phonePad'))
  console.log('✓ 手机点地抬手后到位、改向、跳步、横竖屏默认隐藏方向键、暂停中恢复与刷新记忆')
  for (let key of ['lab', 'feed:2', 'start:lab', 'key: ']) await btn(key).tap()
  assert.equal(await p.locator('#controls .action').count(), 20)
  const pressTogether = async (...actions) => {
    const boxes = await Promise.all(actions.map((action) => btn(action).boundingBox()))
    await touch.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: boxes.map((box, id) => ({ id, x: box.x + box.width / 2, y: box.y + box.height / 2 })),
    })
  }
  const releaseAll = () => touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await pressTogether('move:w', 'hop')
  await p.waitForFunction(() => game.zone === 0)
  await releaseAll()
  assert(await read('!!game.hop && !game.keys.size && !fingers.size'))
  await p.waitForFunction(() => game.phase === 'in' && game.f.t > 0.64)
  await pressTogether('aim:0', 'key:i')
  assert.equal(await read('game.aim'), -1)
  await p.waitForFunction(() => game.phase === 'out', {}, { timeout: 3000 })
  assert.equal(await read('game.f.land.x'), -0.78)
  await releaseAll()
  assert((await p.locator('.readout').innerText()).includes('RPM'))
  await btn('pause').tap()
  await click('shop', 'part:0', 'equip:1', 'back', 'resume')
  assert.equal(await read('game.d.kit[0]'), 1)
  await press('Escape')
  await click('confirm', 'home')
  await click('settings', 'toggle:phonePad', 'back')
  assert.equal(await read('data.phonePad'), false)
  console.log('✓ 单指选向、竖屏多点触控跳步上台、定向爆挑、试拍数据显示、暂停调拍')
  await p.setViewportSize({ width: 1366, height: 768 })
  await click('quick', 'paris', 'diff:1', 'classic:0')
  assert.deepEqual(await read('[game.ai,game.final,game.need,game.diff, ...game.sets,...game.points]'), [
    6,
    true,
    4,
    1,
    0,
    0,
    0,
    0,
  ])
  assert(await read('victoryArt.decode().then(() => victoryArt.naturalWidth > 1000)'))
  await press('Escape')
  await click('confirm', 'home', 'challenges', 'paris', 'classic:1')
  assert.deepEqual(await read('[...game.sets,...game.points,game.history.length]'), [1, 2, 10, 7, 3])
  assert((await p.locator('.score small').innerText()).includes('我方局点'))
  await press('Escape')
  await click('confirm', 'home', 'quick', 'paris', 'classic:2')
  assert.deepEqual(await read('[...game.sets,...game.points,game.history.length]'), [2, 3, 9, 10, 5])
  assert((await p.locator('.score small').innerText()).includes('对手赛点'))
  const beforeLoss = await read('JSON.stringify(data)')
  await press('Space')
  await p.waitForFunction(() => screen === 'result')
  assert(await read('!outcome.win && !film && game.sets[1]===4'))
  assert.equal(await read('JSON.stringify(data)'), beforeLoss)
  assert.equal(await btn('watchEnding').count(), 0)
  await click('home')
  console.log('✓ 两个巴黎入口、三个开局、局点赛点和落败结算，练习不改战绩')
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
          game.pointer = {
            x: game.contactX + (game.contactX < 0 ? 0.26 : -0.26),
            z: game.f.ball.depth < 0.44 ? 0 : game.drill === 0 ? 2 : 1,
          }
          if (game.drill === 1) key(game.target < 0 ? 'q' : 'e')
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
      return { screen: film?.scene.id || screen, success: game.success, win: outcome?.win }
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
    if (i === 4) assert(await read("game.final && game.cfg.mode==='career' && game.need===4"))
    const r = await finish()
    assert(r.win)
    if (i !== 4) assert.equal(r.screen, 'result')
    else {
      assert.equal(r.screen, 'replay')
      const saved = await read('localStorage.getItem(saveKey)')
      assert.equal(JSON.parse(saved).season, 2)
      assert(await read('game.replay.shot.ball.key === game.last.key && game.replay.shot.t === 1'))
      await click('filmPause')
      assert(await read('film.paused'))
      assert.deepEqual(await read('film.scenes.map(s => s.id)'), ['replay', 'story', 'tribute'])
      await click('filmNext')
      assert(await read('film.node.querySelector("img") === victoryArt'))
      assert.equal(await p.locator('.captionLine strong').textContent(), '这一夜，削球登上了王座。')
      assert.equal(await p.locator('.captionLine').evaluate((el) => getComputedStyle(el).opacity), '1')
      await click('filmNext')
      assert.equal(await btn('filmNext').count(), 0)
      assert.equal(await p.locator('.dedication').textContent(), '致敬仍然在坚持的削球手，削球不死！')
      await click('filmPause')
      await p.waitForFunction(() => film?.clock > 1.3)
      assert.equal(await p.locator('.dedication strong').evaluate((el) => getComputedStyle(el).opacity), '1')
      await press('Escape')
      await click('watchEnding')
      assert(await read("film.scene.id==='replay' && paused"))
      await click('filmSkip')
      assert.equal(await read('localStorage.getItem(saveKey)'), saved)
      assert.equal(await read('screen'), 'result')
      console.log('✓ 制胜球慢放、举杯后直接致敬，重看和跳过均不重复结算')
    }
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
  assert.equal(await read('data.learned.length'), 20)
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
        const approach = leadFrame(game, leadIn.duration * 0.4)
        const expected = athletePose(game.time, false, game.footwork[0], {
          ...leadIn.stroke,
          time: -0.1 * leadIn.duration,
        })
        const bat = bladeCenter(approach.pose)
        const path = bladeCenter(expected)
        if (Math.hypot(bat[0] - path[0], bat[1] - path[1]) > 0.001) errors.push('stroke path')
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
      const saved = data.learned
      for (const n of [2, 3, 6, 7, 10, 11, 12, 13, 16, 20]) {
        data.learned = saved.slice(0, n)
        lastControls = ''
        ui(testGame)
        const active = [...controls.querySelectorAll('.action')]
        if (active.length !== n || controls.querySelector('[data-do="more"]')) issues.push('hidden ' + n)
        const panels = [...controls.children]
        for (let idx = 0; idx < panels.length; idx++)
          for (let j = 0; j < idx; j++)
            if (overlaps(panels[idx], panels[j])) issues.push('controls overlap ' + n)
        for (const action of controls.querySelectorAll('button'))
          if (action.scrollWidth > action.clientWidth + 2 || action.scrollHeight > action.clientHeight + 2)
            issues.push('text ' + n + ' ' + action.textContent)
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
            if (n === 2) {
              // The table long edge, floor seams, padded walls and running
              // lane must converge at the same point for every camera.
              const [left, front] = surface(-1, 1),
                [right, back] = surface(-1, -1)
              const projected = front + ((640 - left) * (back - front)) / (right - left)
              const vp = (a, b) => a[1] + ((640 - a[0]) * (b[1] - a[1])) / (b[0] - a[0])
              const same = (y, label) => {
                if (Math.abs(y - projected) > 1e-6) issues.push('perspective ' + label)
              }
              same(vp([640 + laneWidth(0), footY(0)], [640 + laneWidth(2), footY(2)]), 'lane')
              for (const [index, v] of venueStyles.entries()) {
                const art = venues[index]
                const frame = venueFrame(v, art, motion)
                const ratio = (frame.width * sx) / (frame.height * sy)
                if (Math.abs(ratio - art.naturalWidth / frame.cut) > 0.001) issues.push('audience stretched')
                const margin = (frame.width * sx - innerWidth) / 2 - courtLimit * Math.abs(spacing - half)
                if (margin < 0) issues.push('missing side ' + index)
                if (!v.tier && netY + (v.back - frame.height - 341) * sy > 0)
                  issues.push('missing top ' + index)
                if (netY + (v.back + frame.depth - 341) * sy < innerHeight)
                  issues.push('missing floor ' + index)
                for (const h of [0, 45])
                  same(vp(floorPoint(v, v.span, v.back, h), floorPoint(v, v.span, 900, h)), v.name)
              }
            }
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
      data.learned = saved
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
        for (const [feed, depth, side, key, hop] of [
          ['短球', 0, -0.3, 'i'],
          ['短球', 0, 0.3, 'i'],
          ['高吊', 1, 0.45, 'k'],
          ['平击', 2, -0.8, 'j'],
          ['爆冲', 1, 0.9, 'o'],
          ['机会球', 1, 0.32, 'l'],
          ['机会球', 1, 0.32, 'x'],
          ['爆冲', 1, 0.4, 'c'],
          ['爆冲', 1, -0.66, 'v'],
          ['短球', 0, -0.24, 'j', 'air'],
          ['高吊', 1, 0.32, 'l', 'recover'],
        ]) {
          game = new Match({ mode: 'quick' }, data, (type, arg) => sceneEvent(game, type, arg))
          game.z = depth
          game.launch(1, aiFeed(feed), side)
          game.x = game.contactX + (key === 'o' ? -1.4 : side < 0 ? 0.26 : -0.26)
          if (hop) {
            game.x += hop === 'air' ? 0.6 : 1
            game.keys.add('a')
            game.input('Shift')
            game.keys.clear()
            game.move(hop === 'air' ? game.hop.flight / 2 : game.hop.flight + 0.1)
            if (game.hopState !== hop) issues.push('hop phase ' + hop)
          }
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
          [6, 1, 'j'],
          [6, -1, 'j'],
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
        for (const reply of ['lob', 'counter', 'miss']) {
          game = new Match(
            { mode: 'quick', ai: 6, diff: 2 },
            data,
            (type, arg) => sceneEvent(game, type, arg),
            () => 0.5,
          )
          game.points = [9, 10]
          game.reset()
          game.botX = 0.48
          game.computer(false, true)
          game.f.t = game.inputAt
          game.x = game.contactX - 0.25
          game.time = 1.7
          game.input(reply === 'miss' ? 'q' : 'e')
          const rolls = [reply === 'miss' ? 0.999 : 0, reply === 'lob' ? 0.999 : 0]
          game.rand = () => rolls.shift() ?? 0.5
          game.input('l')
          ui(game)
          const tag = hud.querySelector('.coverage')
          if (!tag?.innerText.includes(Math.round(game.f.defense.rate * 100) + '%')) issues.push('rate')
          const name = tag.parentElement
          if (name.offsetHeight > 1.1 * parseFloat(getComputedStyle(name).lineHeight))
            issues.push('rate wrap')
          const f = game.f
          game.run(f.duration * 0.98)
          renderGame(game)
          const cue = strokeCue(game, true)
          if (cue.waiting !== (reply === 'miss')) issues.push('rival reach ' + reply)
          game.run(f.duration * 0.02 + 0.0001)
          if (reply === 'miss') {
            if (game.winner !== 0 || game.phase !== 'point') issues.push('miss')
            continue
          }
          if (!game.f.ball[reply] || cue.kind !== strokeStyle(game.f.ball)) issues.push('wrong defense')
          ballZ = game.f.from.z
          farPaddle = paddle = center = null
          renderGame(game)
          if (!center || !farPaddle || Math.hypot(farPaddle.x - center.x, farPaddle.y - center.y) > 0.5)
            issues.push('save contact ' + reply)
          game.x = game.contactX - 0.25
          ui(game)
          if (
            controls.querySelector('[data-do="key:x"]').classList.contains('inactive') ===
            (reply === 'lob')
          )
            issues.push('smash ' + reply)
        }
      }
      drawShirt = shirt
      drawHead = head
      c = screenContext
      game = null
      play.hidden = true
      for (const page of [
        'quick',
        'paris',
        'challenges',
        'coach',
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
  await p.goto(url + '#coach/j')
  await p.reload()
  assert.deepEqual(await read('[screen,course,!!game]'), ['coach', 'j', false])
  await p.goto(url + '#paris')
  await p.reload()
  assert.equal(await read('screen'), 'paris')
  console.log('✓ 九种尺寸下检查跑位、按键、准星、双方拍心、手臂遮挡、球体缩放与触台位置，无浏览器错误')
  if (!url.endsWith('TheChopper.html')) {
    await p.emulateMedia({ reducedMotion: 'reduce' })
    await p.goto(new URL('docs/strokes.html#twist', url).href)
    await p.evaluate(() => document.fonts.ready)
    assert.equal(await p.locator('#phase').textContent(), '触球')
    assert.equal(await p.locator('nav [aria-pressed=true]').getAttribute('data-key'), 'i')
    assert.equal(await p.locator('#variants [aria-pressed=true]').textContent(), '拧拉')
    const moves = await read('courseKeys.flatMap(k => demoVariants[k] ? [k,demoVariants[k][1]] : [k])')
    for (const key of moves) {
      await p
        .locator('nav [data-key="' + key + '"], #variants [data-move="' + key + '"]')
        .first()
        .click()
      await p.waitForFunction(
        (k) =>
          location.hash === '#' + k &&
          document.querySelector('#tip').textContent.startsWith(lessonBeats[k][0]),
        key,
      )
      for (const name of ['load', 'hit', 'finish']) {
        await p.locator('#' + name).click()
        const ms = await p.evaluate(([k, id]) => demoTiming(k)[id], [key, name])
        assert.equal(await p.locator('#scrub').inputValue(), String(ms))
      }
    }
    await p.locator('#hit').click()
    await p.locator('#prev').click()
    assert.equal(await p.locator('#time').textContent(), '-17 ms')
    await press('ArrowRight')
    assert.equal(await p.locator('#time').textContent(), '0 ms')
    await press('j')
    await p.waitForSelector('nav [data-key=j][aria-pressed=true]')
    await p.locator('#toggle').click()
    await p.waitForFunction(() => +document.querySelector('#scrub').value > 0)
    for (const [width, height] of [
      [320, 568],
      [390, 844],
      [812, 375],
      [1280, 720],
    ]) {
      await p.setViewportSize({ width, height })
      assert(await read('document.body.scrollWidth <= innerWidth'))
      assert(
        await read(
          '[...document.querySelectorAll("canvas")].every(el => el.clientWidth > 120 && el.clientHeight > 120)',
        ),
      )
    }
    await p.locator('[data-move="quick"]').click()
    await p.waitForSelector('#train[href="index.html#coach/quick"]')
    await p.locator('#train').click()
    await p.waitForSelector('#coachDemo')
    assert.equal(await read('course'), 'j')
    assert.equal(await p.locator('.variations [aria-pressed=true]').getAttribute('data-move'), 'quick')
    assert.equal(await view('phase').textContent(), '触球')
    console.log('✓ 双视角慢放页，25 种手法、视图尺寸、键盘切换及分解定格')
  }
  assert.deepEqual(errors, [])
}
check()
  .catch((e) => {
    console.error(e)
    process.exitCode = 1
  })
  .finally(() => browser?.close())
