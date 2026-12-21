// npm run test:lan runs entirely offline, against a temporary loopback server.
// Pass a Pages URL or a bundled file explicitly to exercise WebRTC as two visitors.
const { chromium } = require('playwright-core')
const { createLanServer } = require('../lan-server.cjs')
const assert = require('node:assert/strict')
const { once } = require('node:events')
const { pathToFileURL } = require('node:url')
const { resolve } = require('node:path')
const input = process.argv[2]
const server = input ? null : createLanServer()
const browsers = [],
  pages = [],
  errors = []
const code = String(Math.floor(Math.random() * 1000000)).padStart(6, '0')
const wait = (p, fn, arg) => p.waitForFunction(fn, arg, { timeout: 20000 })
const action = (p, key) => p.locator('[data-do="' + key + '"]:visible').last()
const click = async (p, ...keys) => {
  for (const key of keys) await action(p, key).click()
}
const storage = (p) => p.evaluate(() => [JSON.stringify(data), localStorage.getItem(saveKey)])
const snapshot = async (p, name) => {
  if (process.env.LAN_SCREENS) {
    await p.waitForTimeout(290)
    await p.screenshot({ path: resolve(process.env.LAN_SCREENS, name + '.png') })
  }
}
async function playerPage(i, url) {
  const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome' })
  browsers.push(b)
  const phone = i === 1
  const p = await b.newPage({
    viewport: phone ? { width: 390, height: 844 } : { width: 1280, height: 760 },
    hasTouch: phone,
    isMobile: phone,
    locale: 'zh-CN',
  })
  pages[i] = p
  p.setDefaultTimeout(10000)
  p.on('pageerror', (e) => {
    errors.push(e.message)
    console.error(e.stack?.slice(0, 600))
  })
  if (!input) {
    p.on('request', (r) => {
      if (!r.url().startsWith(url)) errors.push('unexpected external resource')
    })
    p.on('websocket', (ws) => {
      if (!ws.url().startsWith(url.replace('http:', 'ws:'))) errors.push('unexpected external connection')
    })
  }
  await p.goto(url, { waitUntil: 'domcontentloaded', timeout: 100000 })
  await p.evaluate(() => document.fonts.ready)
  if (!url.endsWith('#lan')) await click(p, 'lan')
  await p.locator('#lanCode').waitFor()
  assert((await p.locator('#lanNetwork').innerText()).includes('同一局域网'))
  assert((await p.locator('.duelInfo').textContent()).includes('同一局域网'))
  assert(!/联网配对|需要联网|PeerJS/.test(await p.locator('.duelBody').textContent()))
  return p
}
async function playBall(p) {
  await wait(p, () => game.phase === 'in')
  const direction = await p.evaluate(() => Math.sign(game.contactX) || 1)
  const move = direction > 0 ? 'd' : 'a'
  const hit = direction > 0 ? 'l' : 'j'
  if (p === pages[1]) {
    const [x, y] = await p.evaluate((direction) => {
      const v = courtCamera(1, game.d.motion)
      return [innerWidth / 2 + direction * 0.88 * v.spacing, v.feet]
    }, direction)
    await p.touchscreen.tap(x, y)
  } else {
    await p.keyboard.down(move)
    await wait(p, (dir) => dir * game.x >= 0.83, direction)
    await p.keyboard.up(move)
  }
  await wait(
    p,
    (key) => game.phase === 'in' && game.receive(key).ready && game.f.t >= game.inputAt - 0.135,
    hit,
  )
  if (p === pages[1]) await action(p, 'key:' + hit).tap()
  else await p.keyboard.press(hit)
  await wait(p, () => game.phase === 'out' || game.phase === 'point' || game.phase === 'over')
}
async function ensureReady(pair, n) {
  await Promise.all(
    pair.map((p) =>
      wait(p, (total) => game?.phase === 'ready' && game.readyToServe && game.total === total, n),
    ),
  )
}
// Both players aim left, so from the other end of the table every ball
// arrives on the forehand. Only real keyboard and touch events control play.
async function driveRally([a, b]) {
  await Promise.all([a.keyboard.press('q'), b.keyboard.press('q')])
  await a.keyboard.down('d')
  await wait(a, () => game.x >= 0.85)
  await a.keyboard.up('d')
  await b.locator('.serve').tap()
  await wait(a, () => game.phase === 'in')
  const [x, y] = await b.evaluate(() => {
    const v = courtCamera(1, game.d.motion)
    return [innerWidth / 2 + 0.92 * v.spacing, v.feet]
  })
  await b.touchscreen.tap(x, y)
  const speeds = []
  for (let n = 1; n <= 8; n++) {
    const [player, other] = n % 2 ? [a, b] : [b, a]
    await wait(player, () => game.phase === 'in' && game.receive('l').ready && game.f.t >= game.inputAt - 0.1)
    if (n === 8) await player.keyboard.press('e')
    if (player === a) await player.keyboard.press('l')
    else await action(player, 'key:l').tap()
    await wait(other, () => game.phase === 'in')
    const [first, second] = await Promise.all(
      [a, b].map((p) =>
        p.evaluate(() => [game.f.ball.drives, game.f.ball.speed, game.f.duration, game.f.bounce]),
      ),
    )
    assert.deepEqual(first, second)
    assert.equal(first[0], n)
    speeds.push(first[1])
  }
  assert(speeds[7] > speeds[0] * 1.28)
  await a.keyboard.down('a')
  await a.keyboard.press('Shift')
  await a.keyboard.up('a')
  await wait(a, () => game.phase === 'in' && game.receive('j').ready)
  await a.keyboard.press('j')
  await wait(b, () => game.phase === 'in')
  for (const p of [a, b]) assert(await p.evaluate(() => game.f.ball.drives === 0 && game.f.ball.speed < 45))
  console.log('✓ 双端实际对拉 ' + speeds.join(' → ') + ' km/h，换线后跳步反手削球，两端同步降速')
}
async function play(pair, n) {
  await ensureReady(pair, n)
  const first = Math.floor(n / 2) % 2
  const [a, b] = pair
  for (const [i, p] of pair.entries()) {
    const seat = await p.evaluate(() => [game.cfg.seat, game.server, game.d.speed, game.actionKeys])
    assert.deepEqual(seat, [i, i ^ first, 1, ['j', 'l']])
  }
  const sender = pair[first],
    receiver = pair[1 - first]
  // Aim toward the opponent's right. A return to the left is mirrored too.
  await sender.keyboard.press('q')
  if (first) await sender.locator('.serve').tap()
  else await sender.keyboard.press('Space')
  await wait(receiver, () => game.phase === 'in')
  const info = await Promise.all(
    pair.map((p) => p.evaluate(() => [game.f.land.x, game.f.land.z, game.f.duration, game.rally])),
  )
  assert.equal(info[0][0], -info[1][0])
  assert.equal(info[0][1], -info[1][1])
  assert.equal(info[0][2], info[1][2])
  assert.equal(info[0][3], 1)
  if (n === 0) {
    await receiver.keyboard.press('e')
    await playBall(receiver)
    await playBall(sender)
  } else if (first === 1) await playBall(receiver)
  await Promise.all(pair.map((p) => wait(p, (n) => game.total === n + 1, n)))
  const result = await Promise.all(pair.map((p) => p.evaluate(() => [game.points, game.rally, game.winner])))
  assert.deepEqual(result[0][0], [n + 1, 0], JSON.stringify(result))
  assert.deepEqual(result[1][0], [0, n + 1])
  assert.equal(result[0][1], result[1][1])
  assert.equal(result[0][1], n === 0 ? 3 : 1 + first)
  assert.deepEqual(
    result.map((v) => v[2]),
    [0, 1],
  )
}
async function run() {
  let url = input
  if (server) {
    server.listen(0, '127.0.0.1')
    await once(server, 'listening')
    url = 'http://127.0.0.1:' + server.address().port + '/'
    for (const file of ['.git/config', 'package.json', 'lan-server.cjs', 'tests/lan.cjs']) {
      assert.equal((await fetch(url + file)).status, 404)
    }
  } else if (!/^https?:/.test(input)) url = pathToFileURL(resolve(input)).href
  const [a, b, extra] = await Promise.all([0, 1, 2].map((i) => playerPage(i, url)))
  const pair = [a, b]
  const before = await Promise.all(pair.map(storage))
  await snapshot(b, 'lobby')
  // Invalid or incomplete codes must not join any room.
  await b.fill('#lanCode', '00x3')
  assert.equal(await b.inputValue('#lanCode'), '003')
  await a.fill('#lanCode', code)
  await wait(a, () => document.querySelector('#pairStatus').textContent.includes('等待球友'))
  await snapshot(a, 'waiting')
  if (server) {
    await b.fill('#lanCode', code === '000007' ? '000008' : '000007')
    await wait(b, () => document.querySelector('#pairStatus').textContent.includes('等待球友'))
    assert(await a.locator('#lanCode').isVisible())
    await click(b, 'lanCancel', 'lanRandom')
    await wait(b, () => document.querySelector('#pairStatus').textContent.includes('等待球友'))
    assert.match(await b.inputValue('#lanCode'), /^\d{6}$/)
    await click(b, 'lanCancel', 'back', 'lan')
  }
  await b.fill('#lanCode', code)
  await ensureReady(pair, 0)
  await extra.fill('#lanCode', code)
  await wait(extra, () => document.querySelector('#pairStatus').textContent.includes('已有两人'))
  await click(extra, 'back')
  assert(!(await extra.evaluate(() => !!game)))
  assert.equal(await b.locator('#controls [data-do^="move:"]').count(), 0)
  assert.equal(await b.locator('.serve').count(), 0)
  assert.equal(await a.locator('.serve').count(), 1)
  await b.keyboard.press('Space')
  assert.equal(await b.evaluate(() => game.phase), 'ready')
  console.log('✓ 两台浏览器同码自动开局，第三人无法加入，接发方不能替对手发球')
  await a.keyboard.down('a')
  await a.keyboard.press('Shift')
  await a.keyboard.up('a')
  await wait(b, () => game.botX > 0.6 && game.rivalBalance < 99 && game.aiStamina < 99)
  await a.keyboard.down('d')
  await wait(a, () => game.x >= -0.05)
  await a.keyboard.up('d')
  await click(a, 'pause')
  await wait(b, () => paused && screen === 'pause')
  await click(a, 'settings')
  assert.equal(await a.locator('[data-do^="speed:"]').count(), 0)
  await click(a, 'back', 'resume')
  await wait(b, () => !paused)
  await snapshot(b, 'receiving')
  console.log('✓ 键盘跳步与体力、双方暂停、锁定 1× 球速与同步继续')
  for (let n = 0; n < 11; n++) {
    await play(pair, n)
    if (n === 0) console.log('✓ 从点击发球到手机点地、正手拉球和电脑反手削球，完成三板实战')
  }
  for (const p of pair) await p.locator('[data-page="result"]').waitFor()
  await snapshot(b, 'result')
  assert.deepEqual(await Promise.all(pair.map(storage)), before)
  console.log('✓ 真实时钟打完 11 比 0，双方轮流发球，比分、胜负与回合一致，存档及积分未变')
  await click(a, 'lanAgain')
  await wait(b, () => document.querySelector('[data-do="lanAgain"]')?.textContent === '接受再战')
  await click(b, 'lanAgain')
  await ensureReady(pair, 0)
  assert.equal(await a.evaluate(() => game.server), 1)
  assert.equal(await b.evaluate(() => game.server), 0)
  await driveRally(pair)
  await click(b, 'pause', 'confirm', 'home')
  await wait(a, () => screen === 'lanLost' && !game)
  await click(a, 'lanNew')
  await a.locator('#lanCode').waitFor()
  await click(a, 'back')
  if (server) {
    await click(a, 'lan')
    await click(b, 'lan')
    await a.fill('#lanCode', '000007')
    await b.fill('#lanCode', '000007')
    await ensureReady(pair, 0)
    await b.close()
    await wait(a, () => screen === 'lanLost' && !game)
  }
  assert.deepEqual(errors, [])
  console.log('✓ 双方同意再战、交换先发、退出通知与返回配对页')
}
run()
  .catch(async (e) => {
    console.error(e.message)
    for (const p of pages)
      if (p && !p.isClosed())
        console.log(
          await p
            .evaluate(() => [
              screen,
              document.querySelector('#pairStatus')?.textContent,
              game?.phase,
              game?.points,
              game?.reason,
              game?.rally,
              game?.x,
              game?.z,
              game?.notice,
            ])
            .catch(() => null),
        )
    console.error(e.stack)
    process.exitCode = 1
  })
  .finally(async () => {
    await Promise.all(browsers.map((b) => b.close()))
    server?.close()
  })
