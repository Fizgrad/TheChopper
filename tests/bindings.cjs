const { chromium } = require('playwright-core')
const assert = require('node:assert/strict')
const { pathToFileURL } = require('node:url')
const { resolve } = require('node:path')

// A disposable browser profile keeps the player's saves intact.
let browser
async function check() {
  const file = process.argv[2] || 'index.html'
  const url = file.startsWith('https://') ? file : pathToFileURL(resolve(file)).href
  browser = await chromium.launch({
    executablePath: process.env.CHROME || '/usr/bin/google-chrome',
    args: ['--no-sandbox'],
  })
  const p = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true })
  p.setDefaultTimeout(6000)
  const errors = []
  p.on('pageerror', (e) => {
    errors.push(e.message)
    console.error(e)
  })
  await p.goto(url, { timeout: 35000 })
  await p.evaluate(() => document.fonts.ready)
  const btn = (op) => p.locator('[data-do="' + op + '"]:visible').last()
  const click = async (...ops) => {
    for (const op of ops) await btn(op).click()
  }
  const read = (s) => p.evaluate(s)
  const press = (s) => p.keyboard.press(s)
  const bar = () =>
    p.locator('#controls .action').evaluateAll((els) => els.map((el) => el.dataset.do.slice(4)).join(''))
  const order = () => p.locator('[data-slot]').evaluateAll((els) => els.map((el) => el.dataset.slot).join(''))
  const key = async (k, slot = '[data-slot="' + k + '"]') => p.locator(slot + ' kbd').textContent()
  async function drag(a, b, touch) {
    const center = async (id) => {
      const r = await p.locator('[data-slot="' + id + '"]').boundingBox()
      return { x: r.x + r.width / 2, y: r.y + r.height / 2 }
    }
    await p.waitForTimeout(240)
    const from = await center(a),
      to = await center(b)
    if (touch) {
      const session = await p.context().newCDPSession(p)
      const send = (type, pt) =>
        session.send('Input.dispatchTouchEvent', { type, touchPoints: pt ? [pt] : [] })
      await send('touchStart', from)
      await send('touchMove', { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 })
      await send('touchMove', to)
      await send('touchEnd')
      await session.detach()
    } else {
      await p.mouse.move(from.x, from.y)
      await p.mouse.down()
      await p.mouse.move(to.x, to.y, { steps: 8 })
      await p.mouse.up()
    }
    assert.equal(await p.locator('.slotGhost,.dragging,.swapHere').count(), 0)
  }
  await click('settings', 'bindings')
  assert.equal(await order(), 'jl')
  await drag('j', 'l', true)
  assert.equal(await order(), 'lj')
  await click('edit:earlier')
  assert.equal(await order(), 'jl')
  await click('edit:later', 'edit:left', 'edit:key')
  assert(await btn('edit:bind-q').isDisabled())
  await press('w')
  assert(await read('layoutEditor.listening'))
  await click('edit:bind-l')
  assert.equal(await key('j'), 'L')
  assert.equal(await key('l'), 'J')
  await click('edit:key')
  await press('Escape')
  assert.equal(await read('screen'), 'bindings')
  await click('edit:key')
  await press('z')
  assert.equal(await key('j'), 'Z')
  await click('edit:l', 'edit:off')
  assert.equal(await order(), 'j')
  await click('edit:save')
  assert.equal(await read('screen'), 'settings')
  const config = await read('data.inputLayout')
  assert.deepEqual(config, { order: ['l', 'j'], hidden: ['l'], keys: { j: 'z', l: 'j' }, left: true })
  await p.reload()
  assert.deepEqual(await read('data.inputLayout'), config)
  await click('settings', 'bindings', 'edit:reset', 'back', 'back')
  assert.deepEqual(await read('data.inputLayout'), config)
  console.log('✓ 手机触屏拖动换位、前移后移、改键互换、保留键、取消修改和保存重载')

  await click('quick', 'start:quick')
  assert.equal(await bar(), 'j')
  assert.equal(await key('j', '#controls .act-j'), 'Z')
  assert(
    await read("controls.classList.contains('leftHand') && !controls.querySelector('[data-do^=\"move:\"]')"),
  )
  await press('j')
  assert((await p.locator('#toast').textContent()).includes('已关闭'))
  await press('q')
  assert.equal(await read('game.aim'), -1)
  await press('Escape')
  await click('bindings', 'edit:off', 'edit:save', 'resume')
  assert.equal(await bar(), '')
  await click('bindings')
  assert(await read("paused && screen==='bindings'"))
  await click('edit:enable-l', 'edit:enable-j', 'edit:save', 'resume')
  assert.equal(await bar(), 'lj')
  assert(await read('!paused && game.aim===-1'))
  await click('pause', 'bindings', 'edit:l', 'edit:off', 'edit:save', 'resume')
  assert.equal(await bar(), 'j')
  await click('pause', 'confirm', 'home')
  console.log('✓ 暂停改配置、全关后重新开启、禁用快捷键和保留落点，继续同一场比赛')

  await click('help')
  assert((await p.locator('.guide').textContent()).includes('Z反手削球'))
  await click('tutorial')
  assert.equal(await bar(), 'lj')
  await press('Space')
  await p.waitForFunction(() => game.phase === 'in' && game.f.t >= game.inputAt)
  assert((await p.locator('.lesson').textContent()).includes('Z'))
  await press('l')
  assert.equal(await read('game.phase'), 'in')
  await press('z')
  await p.waitForFunction(() => game.phase === 'out' || game.lesson > 0)
  await click('pause', 'confirm', 'home', 'coach')
  await press('j')
  assert.equal(await read('course'), 'l')
  await press('z')
  assert.equal(await read('course'), 'j')
  assert.deepEqual(await read('data.inputLayout'), config)
  console.log('✓ 教学临时启用招式，实按新键成功回球，操作指南和教练示范同步改键')

  await p.setViewportSize({ width: 1280, height: 720 })
  await click('back')
  await p.evaluate(() => {
    data.learned = [...courseKeys]
  })
  await click('settings', 'bindings', 'edit:reset')
  assert.equal((await order()).length, 20)
  await drag('j', '4', false)
  assert.equal((await order()).at(0), '4')
  await click('edit:4', 'edit:key')
  await press('Digit9')
  assert.equal(await key('4'), '9')
  await click('edit:left', 'edit:save', 'back', 'quick', 'start:quick')
  assert.equal((await bar()).length, 20)
  assert.equal(await key('4', '#controls .act-4'), '9')
  await press('4')
  assert.equal(await read('game.phase'), 'ready')
  await press('Digit9')
  assert(await read("game.phase!=='ready'"))
  await click('pause', 'bindings', 'edit:reset', 'edit:save', 'resume')
  assert(
    await read(
      "!controls.classList.contains('leftHand') && data.learned.length===20 && !Object.keys(data.inputLayout.keys).length",
    ),
  )
  console.log('✓ 鼠标跨行拖动、数字键发球、恢复默认配置，保留全部学习记录')

  await p.evaluate(() => {
    leave()
    data.inputLayout.left = true
  })
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [740, 360],
    [812, 375],
    [1024, 768],
    [1366, 768],
  ]) {
    await p.setViewportSize({ width, height })
    const problems = await p.evaluate(() => {
      const bad = []
      for (const phonePad of [true, false]) {
        data.phonePad = phonePad
        for (const n of [0, 1, 2, 6, 7, 10, 11, 12, 13, 20]) {
          data.inputLayout.hidden = data.learned.slice(n)
          start({ mode: 'quick' })
          const rect = (s) => controls.querySelector(s).getBoundingClientRect()
          const actions = rect('.actions')
          if (actions.right > rect('.movePad').left + 1 || actions.right > rect('.aim').left + 1)
            bad.push([n, phonePad, 'overlap'])
          for (const button of controls.querySelectorAll('button')) {
            const r = button.getBoundingClientRect()
            if (
              r.left < -1 ||
              r.right > innerWidth + 1 ||
              r.bottom > innerHeight + 1 ||
              !r.width ||
              !r.height
            )
              bad.push([n, phonePad, button.dataset.do, 'offscreen'])
          }
        }
      }
      leave()
      data.inputLayout.hidden = []
      show('settings')
      show('bindings')
      const fit = () => {
        const body = modal.querySelector('.body')
        return body.scrollWidth <= body.clientWidth + 1
      }
      if (!fit()) bad.push('panel')
      doAction('edit:key')
      if (!fit()) bad.push('keyboard')
      leave()
      return bad
    })
    assert.deepEqual(problems, [], width + '×' + height + ' ' + JSON.stringify(problems.slice(0, 5)))
  }
  assert.deepEqual(errors, [])
  console.log('✓ 六种横竖屏左手布局、方向键开关、0 至 20 招、配置与改键面板')
}
check()
  .catch((e) => {
    console.error(e)
    process.exitCode = 1
  })
  .finally(() => browser?.close())
