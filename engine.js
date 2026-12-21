'use strict'
// Table coordinates: x ±1 at sidelines, z ±1 at end lines. Positive z faces the player.
// X is measured in half-table widths. Include the run-out beyond both sidelines.
const courtLimit = 1.58
// Shared by the table projection and the serve's apparent heading.
const depthScale = 0.21
const aimKeys = { q: -1, e: 1, r: 0, ArrowLeft: -1, ArrowRight: 1, ArrowDown: 0, ArrowUp: 0 }
const namesByKey = (keys) => Object.fromEntries(keys.map((key) => [key, techniques[key].name]))
const shots = namesByKey(courseKeys.filter((key) => key !== 'f' && !serveKeys.includes(key)))
const serves = namesByKey(serveKeys)
const attackKeys = ['l', 'i', 'b', 'm', 'v', 'x']
const tableKeys = ['i', 'm', 'n', 'y']
const inputBuffer = 0.105
const lobBonus = 0.14
const netImpact = 0.76
const reachIssues = {
  short: ['↑ 短球上台', '短球没赶上 · 提前上台'],
  near: ['↑ 这招限近台', '这一招需要在近台使用'],
  passed: ['↓ 往后退', '球已过身 · 别急着上台'],
  left: ['← 向左移动', '左侧没跑到 · 请提前左移'],
  right: ['向右移动 →', '右侧没跑到 · 请提前右移'],
  forehand: ['← 左移打正手', '正手空间不足 · 向左让位或换反手'],
  backhand: ['右移打反手 →', '反手空间不足 · 向右让位或换正手'],
}
const mix = (a, b, t) => a + (b - a) * t
const distance = (a, b) => Math.abs(a - b)
function makeShot(label, speed, spin, side, arc, wobble, depth, extra = {}) {
  return { label, speed, spin, side, arc, wobble, depth, ...extra }
}
// Only consecutive attacking strokes carry pace. Calculate it from each new
// swing, never by multiplying a speed which already contains the last bonus.
const driveLimit = 8
function driveCount(ball, previous) {
  if (ball.serving || ball.fault || ball.chance) return 0
  const attacking = ball.key
    ? attackKeys.includes(ball.key)
    : ['drive', 'punch', 'flick', 'smash'].includes(ball.stroke)
  return attacking ? (previous?.drives || 0) + 1 : 0
}
function driveFactor(count = 0) {
  return 1 + 0.06 * clamp(count - 1, 0, driveLimit - 1)
}
function accelerate(ball, previous) {
  ball.drives = driveCount(ball, previous)
  if (ball.drives < 2) return
  const driven = ball.speed * driveFactor(ball.drives)
  // Carry some of the incoming pace through a counter. A weak swing or a
  // soft rubber still sets its own ceiling, even against a much faster bat.
  const carry = Math.min(previous.speed + (ball.drives <= driveLimit ? 2 : 0), driven * 1.15)
  ball.speed = Math.min(220, Math.round(Math.max(driven, carry)))
}
// dir = 0 is the shared clock of a two-player rally. Preserve time to the
// marked bounce: only the rebound kicks forward or checks up with spin.
function flightClock(ball, dir, diff = 0) {
  const bounce = ball.depth < 0.44 ? 0.56 : 0.62
  if (ball.fault) return { duration: ball.fault === 'net' ? 0.64 : 0.9, bounce }
  const pace = driveFactor(ball.drives)
  const speed = ball.speed / pace
  const base =
    dir === 0 ? 1.69 - 0.009 * speed : dir > 0 ? 1.84 - 0.009 * speed - 0.123 * diff : 1.18 - 0.006 * speed
  // Repeating a defensive stroke can trigger an AI rush. Never stack that
  // sudden speed-up on top of an already accelerating exchange.
  const rush = ball.rush && ball.drives < 2 ? 0.64 : 1
  const normal = clamp((base + (ball.arc > 0.8 ? 0.22 : 0)) * rush, dir === 0 ? 0.74 : 0.46, 2.2)
  const duration = Math.max(dir === 0 ? 0.54 : 0.43, normal / pace)
  const spin = clamp(ball.spin / 5500, -1, 1)
  const rebound = 1 - (spin > 0 ? 0.17 : 0.23) * spin
  const scale = bounce + (1 - bounce) * rebound
  return { duration: duration * scale, bounce: bounce / scale }
}
// Approach the same point on the rebound whatever its new duration. The
// receiver, remote camera, timing meter and reach test share this clock.
function contactTime(f, z) {
  const short = f?.ball.depth < 0.44
  const bounce = short ? 0.56 : 0.62
  const at = short ? 0.79 : 0.75 + 0.125 * z
  return at + (((f?.bounce ?? bounce) - bounce) * (1 - at)) / (1 - bounce)
}
// Resolve incoming rotation at the racket, in the hitter's screen coordinates.
// Good contact absorbs the kick. Pips are less sensitive to the incoming spin.
function spinContact(ball, incoming, quality, grip) {
  if (!incoming || ball.serving || ball.fault) return ball
  const top = clamp((incoming.spin - 450) / 5050, 0, 1)
  const cut = clamp((-incoming.spin - 450) / 5050, 0, 1)
  const loose = clamp((1.04 - quality) / 0.42, 0, 1)
  const attack = ball.offensive || ['drive', 'flick', 'punch', 'smash'].includes(ball.stroke)
  const lift = ball.key === 'p' || ball.stroke === 'loop'
  const chop = ['j', 'c', 'h'].includes(ball.key) || ['chop', 'side'].includes(ball.stroke)
  const lob = ball.key === 'o' || ball.lob
  const factor = grip * (0.68 + 0.32 * loose)
  if (attack || lift) {
    // Drive through topspin. Pulling a heavy cut up costs forward speed;
    // brushing a clean loop converts some of it into a higher, spinnier ball.
    const brush = lift || ['l', 'v'].includes(ball.key) || ball.stroke === 'drive'
    ball.speed *= 1 + 0.1 * top * grip - cut * factor * (brush ? 0.23 : 0.32)
    ball.arc += (-0.012 + 0.16 * loose) * grip * top + (brush ? 0.14 : -0.07) * cut * grip
    ball.depth += factor * (0.078 * top - (brush ? 0.125 : 0.17) * cut)
    if (brush && ball.spin > 0) ball.spin += 920 * cut * grip * (1 - loose)
  } else if (!lob) {
    ball.speed *= 1 + 0.07 * top - cut * factor * 0.18
    ball.depth += factor * (0.06 * top - 0.15 * cut)
    ball.arc += top * ((chop ? -0.066 : 0.05) + loose * 0.18) * grip - cut * factor * 0.06
  }
  // A sidespin serve pulls the return off the intended line. A firm, centred
  // contact limits the drift. Deliberate sideswipes keep their own spin.
  const side = Math.sign(incoming.side || 0) * clamp((Math.abs(incoming.side || 0) - 350) / 2850, 0, 1)
  ball.drift = -side * grip * (0.13 + loose * 0.12) * (ball.side ? 0.55 : 1)
  if (!ball.side) ball.side = Math.round(ball.drift * 5400)
  if (Math.abs(ball.drift) > 0.05) ball.response = ball.drift < 0 ? '侧旋偏左' : '侧旋偏右'
  else if (chop && top > 0.4 && ball.type === '长胶') ball.response = '长胶借转'
  else if (attack && top > 0.4) ball.response = '借力反击'
  else if ((attack || lift) && cut > 0.32)
    ball.response = ['i', 'm'].includes(ball.key) ? '挑起下旋' : '拉起下旋'
  ball.speed = Math.round(ball.speed)
  ball.spin = Math.round(ball.spin)
  ball.arc = clamp(ball.arc, 0.16, 2)
  ball.depth = clamp(ball.depth, 0.16, 0.97)
  return ball
}
function rubber(kit, flip, back) {
  const face = flip !== back ? 2 : 1
  const [name, , , control, power, type] = gear[kit[face]]
  const thick = kit[face + 2]
  return { name, control, power, type, thick, face }
}
// The renderer uses the same grip as the stroke calculation, including forced
// backhand flicks and forehand pivots on a ball to the player's left.
function backhand(key, left, serving = false) {
  return (
    !serving &&
    (['j', 'i', 'b', 'y', 'm', 'n'].includes(key) || (left && !['c', 'l', 'v', 'p', 'x'].includes(key)))
  )
}
function strike({ key, zone, back, kit, flip, incoming, skill, quality, aim, serving }) {
  const r = rubber(kit, flip, back),
    blade = kit[0],
    fh = !back
  const { power, type, thick } = r
  const long = type === '长胶',
    inverted = type === '反胶',
    raw = type === '生胶'
  const sponge = 0.78 + thick * 0.15,
    board = blade === 3 ? (r.face === 1 ? 0.91 : 1.26) : gear[blade][4]
  const old = incoming?.spin || 0,
    force = incoming?.speed || 0,
    cut = skill[fh ? 1 : 2]
  const bounce = long
    ? -(old * (0.89 + 0.063 * cut + (kit[r.face] === 10 ? 0.1 : 0))) - 510
    : inverted
      ? -5350 + old * 0.2
      : raw
        ? -2920
        : -1870
  const odd = (long ? 0.37 + force / 160 : inverted ? 0.03 : raw ? 0.47 : 0.26) * (1.25 - thick * 0.23)
  let label = shots[key],
    speed = 31,
    spin = bounce,
    side = 0,
    arc = 0.44,
    wobble = odd,
    depth = 0.82
  if (serving) {
    label = serves[key] || '基础开球'
    speed = key === '3' ? 62 : key === '2' ? 39 : 32
    spin = ({ 1: -3440, 2: 60, 3: 1550, 4: 3060 }[key] || 0) * (inverted ? 1 : long ? 0.33 : 0.6)
    // Both hook serves brush the same side of the ball.
    side = key === '1' || key === '4' ? -2550 : 0
    depth = key === '3' ? 0.9 : key === '2' ? 0.62 : key === ' ' ? 0.68 : 0.35
    arc = 0.46
    if (long && key === '2') label = '颗粒拱发'
  } else if (attackKeys.includes(key)) {
    const flick = key === 'i' || key === 'b',
      lv = skill[flick ? 4 : 3]
    const smash = key === 'x'
    label =
      key === 'i'
        ? inverted && flip
          ? '反手拧拉'
          : '反手爆挑'
        : key === 'b'
          ? inverted
            ? '反胶快撕'
            : '颗粒弹击'
          : key === 'm'
            ? inverted
              ? '台内挑打'
              : '刮打'
            : smash
              ? '正手扣杀'
              : key === 'v'
                ? '侧身抢攻'
                : '正手拉球'
    speed =
      (smash ? 91 : flick ? 69 : key === 'm' ? 55 : 64) * (1 + 0.047 * lv) * (flick && !inverted ? 1.1 : 1)
    spin = inverted ? (smash ? 1960 : 4150) : long ? -old * 0.24 : 1350
    arc = smash ? 0.23 : flick ? 0.28 : 0.42
    depth = 0.88
    wobble += flick ? 0.13 + 0.03 * lv : 0
  } else if (key === 'o') {
    speed = 21
    spin = 3100
    side = 1600 * aim
    arc = 1.85
    depth = 0.94
  } else if (key === 'p') {
    speed = 35
    spin = inverted ? 5300 : 2700
    arc = 0.94
    depth = 0.78
  } else if (key === 'u') {
    speed = 19
    spin = old > 2400 && !inverted ? bounce : -1410
    arc = 0.31
    depth = 0.21
    label = zone !== 0 ? '削短' : inverted ? '摆短' : '磕'
  } else if (key === 'y' || key === 'n') {
    speed = 42
    spin = inverted ? -3180 : old < 0 ? -old * 0.29 : 400
    label = key === 'n' ? '侧撇' : inverted ? '劈长' : '拱长'
    side = key === 'n' ? (aim || 1) * 3330 : 0
    arc = 0.36
    depth = 0.9
  } else {
    if (key === 'k') {
      spin = long ? -old * 0.04 : 80
      wobble += 0.24
      speed = 34
      arc = 0.49
    } else {
      if (key === 'h') {
        side = (aim || 1) * (2350 + cut * 300)
        spin *= 0.82
        label = '兜拐侧削'
      } else if (zone === 0) {
        label = fh ? '正手快削' : '反手快削'
        spin *= 0.74
        speed = 43
      } else if (incoming.body) {
        label = fh ? '正手顶削' : '反手顶削'
      } else label = (fh ? '正手' : '反手') + '加转削'
      spin *= (1 + cut * 0.056) * (zone === 2 ? 1.12 : 1)
      if (fh) arc -= 0.018 * cut
      if (long && Math.abs(old) < 800) arc += 0.24
    }
  }
  if (key === 'h' && fh && cut >= 4) side *= 1.36
  if (key === 'c' && fh && cut >= 2) arc -= 0.03
  const offensive = !serving && attackKeys.includes(key)
  speed *= offensive ? board * power * sponge : 0.77 + 0.23 * board * power * sponge
  spin *= quality * (0.88 + thick * 0.086)
  depth = clamp(depth + (board - 1) * 0.14 + (thick - 1) * 0.032, 0.16, 0.97)
  const ball = makeShot(label, Math.round(speed * quality), Math.round(spin), side, arc, wobble, depth, {
    key,
    back,
    type,
    thick,
    offensive,
    serving,
    quality,
  })
  return spinContact(ball, incoming, quality, inverted ? 1 : long ? 0.26 : raw ? 0.56 : 0.42)
}
const feedspec = {
  爆冲: [68, 5100, 0, 0.39, 0.05, 0.87],
  高吊: [37, 6300, 950, 0.92, 0.03, 0.72],
  短球: [23, -2500, 0, 0.34, 0.07, 0.25],
  平击: [70, 80, 0, 0.33, 0.1, 0.84],
  追身: [60, 3050, 0, 0.42, 0, 0.81],
  侧身: [78, 4510, -650, 0.4, 0.1, 0.89],
  削球: [33, -4500, 0, 0.48, 0.14, 0.73],
  飘球: [36, -70, 0, 0.52, 0.39, 0.71],
  机会球: [24, 320, 0, 1.03, 0.1, 0.67],
  劈长: [45, -3400, 940, 0.49, 0.12, 0.88],
  侧上: [39, 2150, 2440, 0.46, 0.08, 0.6],
  侧下: [34, -3000, -1650, 0.43, 0.07, 0.32],
  侧旋: [41, 260, 3340, 0.45, 0.06, 0.81],
  对拉: [65, 4170, 0, 0.4, 0.04, 0.86],
}
function aiFeed(name) {
  return makeShot(name, ...feedspec[name], { chance: name === '机会球', body: name === '追身' })
}
// Serve variations are actual two-bounce strokes, separate from machine feeds.
// Voice, speed, spin, sidespin, arc, wobble, depth.
const rivalServes = {
  侧下短球: ['1', 31, -3450, 1930, 0.42, 0.055, 0.29],
  不转短球: ['2', 31, 140, 90, 0.42, 0.055, 0.29],
  侧上短球: ['4', 31, 2570, 1930, 0.42, 0.055, 0.29],
  急长奔球: ['3', 52, 1430, -440, 0.4, 0.03, 0.92],
  追身奔球: ['3', 50, 220, 290, 0.36, 0.04, 0.89],
  下旋长球: ['1', 42, -3560, -860, 0.45, 0.07, 0.87],
  侧上长球: ['4', 46, 2600, -2180, 0.41, 0.05, 0.84],
}
function rivalServe(g) {
  let name, target
  if (g.paris) {
    // The three short serves have the same speed, depth and preparation.
    const first = (g.total + g.sets[0] + g.sets[1]) % 3
    const long = g.rand() < (g.zone === 0 ? 0.24 : 0.13)
    name = long ? '急长奔球' : ['侧下短球', '不转短球', '侧上短球'][first]
    target = long ? -0.67 : 0.29 + g.rand() * 0.21
  } else {
    const pool = g.style.serves
    const choice = Math.min(pool.length - 1, Math.floor(g.rand() * pool.length))
    name = pool[choice]
    // Change the second serve in a pair when the receiver has seen it.
    if (name === g.lastServe) name = pool[(choice + 1) % pool.length]
    const short = rivalServes[name][6] < 0.44
    const side = Math.abs(g.x) > 0.36 ? -Math.sign(g.x) : g.rand() < 0.5 ? -1 : 1
    target =
      name === '追身奔球' ? g.x * 0.88 : side * (short ? 0.23 + 0.24 * g.rand() : 0.58 + 0.15 * g.rand())
  }
  g.lastServe = name
  const [voice, ...spec] = rivalServes[name]
  g.feedback = name
  g.feedbackEnd = g.time + 0.85
  g.launch(1, makeShot(name, ...spec, { serving: true, voice, targetSide: Math.sign(target) }), target)
}
function replyPlan(back, target, label, stroke, speed, spin, side, arc, depth, extra) {
  return {
    back,
    target,
    ball: makeShot(label, speed, spin, side, arc, 0.055, depth, {
      stroke,
      targetSide: Math.sign(target),
      ...extra,
    }),
  }
}
function openSide(g) {
  if (Math.abs(g.x) > 0.39) return -Math.sign(g.x)
  // Against a centred server both wings are available. Later shots can
  // switch away from the previous target or go across the opponent's body.
  if (!g.f) return g.rand() < 0.5 ? -1 : 1
  return g.f.ball.targetSide ? -g.f.ball.targetSide : g.botX > 0 ? -1 : 1
}
function familiarShot(g, shot, x) {
  return (
    !shot.serving &&
    (shot.weak ||
      shot.quality < 0.78 ||
      (g.last &&
        !g.last.serving &&
        shot.key === g.last.key &&
        !shot.twiddle &&
        distance(g.last.x, x) < (g.repeat ? 1.22 : 0.42)))
  )
}
// Decide before the bounce so the opponent's footwork and backswing reveal
// the intended stroke. A misread can still interrupt it with a weak return.
function parisPlan(g, shot, x, contactX = x) {
  const last = g.f?.ball
  const critical = Math.max(...g.points) >= 9
  const risk = g.rand()
  const forced = familiarShot(g, shot, x)
  const pivot =
    shot.key === 'o' ||
    (shot.depth >= 0.44 && x > 0.12 && x < (critical ? 0.85 : 0.61) && (critical || forced) && risk < 0.46)
  const back = !pivot && contactX > g.botX * 0.32 + 0.035
  const open = openSide(g)
  const play = (label, stroke, target, ...spec) => replyPlan(back, target, label, stroke, ...spec)
  if (shot.key === 'o') return play('高压扣杀', 'smash', open * 0.74, 86, 2200, 0, 0.26, 0.89)
  if (shot.depth < 0.44 && !forced) {
    if (back && risk < 0.34) return play('反手拧拉', 'flick', open * 0.64, 59, 3510, -1020, 0.35, 0.76)
    if (risk < 0.54 && last?.depth >= 0.44) return play('摆短', 'touch', 0.33, 21, -2160, 300, 0.28, 0.23)
    return play('劈长', 'touch', -0.58, 48, -3370, 630, 0.42, 0.92)
  }
  // Pull the defender in after a deep loop. A well-timed drop or an
  // active counter from the player breaks the pattern.
  if (
    !forced &&
    !pivot &&
    !shot.offensive &&
    last?.depth >= 0.66 &&
    g.z > 1.34 &&
    risk < (last.stroke === 'loop' ? 0.77 : 0.49)
  )
    return play('卸力摆短', 'touch', open * 0.41, 22, -1390, 620, 0.29, 0.21)
  const strongCut = shot.spin < -2950 && shot.depth > 0.69
  if (
    !forced &&
    !pivot &&
    !shot.offensive &&
    last?.stroke !== 'loop' &&
    (strongCut || risk < (critical ? 0.21 : 0.52))
  )
    return play('加转高吊', 'loop', -0.55, 36, 6250, -650, 0.91, 0.84)
  if (pivot)
    return play('侧身反带', 'drive', open * 0.83, 79, 4310, 750 * open, 0.35, 0.89, {
      pivot: true,
      voice: 'v',
    })
  if (shot.offensive && risk < 0.56)
    return play(
      back ? '反手快撕' : '正手快带',
      'punch',
      -Math.sign(x || 1) * 0.77,
      72,
      3380,
      480 * open,
      0.34,
      0.86,
    )
  if (back) return play('反手变线', 'punch', open * 0.82, 73, 2350, 350 * open, 0.31, 0.88)
  if ((critical || forced) && Math.abs(g.x) < 0.47 && risk < 0.46)
    return play('快冲追身', 'drive', g.x * 0.8, 79, 4820, 0, 0.34, 0.91)
  return play('正手爆冲', 'drive', open * (forced ? 0.85 : 0.72), 76, 4970, 390 * open, 0.375, 0.9)
}
// Each pattern reads the previous ball the opponent actually played, including
// its depth and side. A short return or a change of spin can break the pattern.
function rallyPlan(g, shot, x, contactX = x) {
  if (g.paris) return parisPlan(g, shot, x, contactX)
  const prev = g.f?.ball
  const short = shot.depth < 0.44
  const heavy = shot.spin < -2800
  const loose = familiarShot(g, shot, x)
  const read = loose && g.repeat >= 1 && shot.key === g.last?.key
  const high = shot.key === 'o'
  const pivot = g.ai === 3 && !short && x > 0.14 && g.botX > -0.46 && g.aiStamina > 20
  const back = !high && !pivot && contactX > g.botX * 0.32 + 0.035
  const open = openSide(g)
  const wide = open * (loose ? 0.88 : 0.68 + g.rand() * 0.12)
  const body = clamp(g.x * 0.84, -0.68, 0.68)
  const pick = g.rand()
  const play = (label, stroke, target, ...spec) => replyPlan(back, target, label, stroke, ...spec)
  const drop = () => play('卸力摆短', 'touch', open * 0.38, 21, -2140, 320 * open, 0.29, 0.22)
  const push = () => play('劈长变线', 'touch', wide, 47, -3630, -740 * open, 0.4, 0.93)
  const flick = () => play(back ? '反手拧拉' : '正手挑打', 'flick', wide, 60, 2850, 920 * open, 0.32, 0.8)
  const lift = () => play('加转起板', 'loop', wide * 0.82, 44, 5830, -610 * open, 0.78, 0.83)
  if (high) return play('高压扣杀', 'smash', wide, 85, 2040, 0, 0.26, 0.9)
  if (read && short) return flick()
  switch (g.ai) {
    case 0: // 林焰 builds the attack with spin, then drives off either wing.
      if (short) return heavy && !loose ? push() : flick()
      if (read) return play('抢冲大角', 'drive', open * 0.93, 79, 5070, 1040 * open, 0.37, 0.92)
      if ((heavy && prev?.stroke !== 'loop' && !loose) || (g.aiStamina < 30 && pick < 0.6)) return lift()
      if (Math.abs(g.x) < 0.7 && (prev?.stroke === 'loop' || pick < 0.29))
        return play('快冲追身', 'drive', body, 72, 4960, 0, 0.38, 0.91, { body: true })
      return play(back ? '反手爆冲' : '正手爆冲', 'drive', wide, back ? 68 : 74, 5230, 480 * open, 0.4, 0.88)
    case 1: // 夏澄 watches the defender's depth before pulling them forward.
      if (short) return g.z > 1.1 && pick < 0.68 ? drop() : pick < 0.72 ? push() : flick()
      if (read) return play('变速抢冲', 'drive', open * 0.93, 72, 4560, 1320 * open, 0.39, 0.92)
      if (prev?.depth < 0.44 && !heavy) return play('突击底线', 'drive', wide, 66, 3650, 0, 0.4, 0.95)
      if (!shot.offensive && (g.z > 1.35 || (g.z > 0.53 && prev?.stroke === 'loop' && pick < 0.73)))
        return drop()
      if (loose || (prev?.stroke === 'loop' && g.z < 0.55)) return push()
      return play('侧旋高吊', 'loop', wide * 0.86, 37, 6370, 1820 * open, 0.98, 0.86)
    case 2: // 陆飞 takes the ball early, borrowing speed instead of spin.
      if (short) return play('台内弹挑', 'flick', wide, 64, 910, 0, 0.26, 0.69)
      if (heavy && !loose) return play('快搓压底线', 'touch', wide, 50, -1920, 0, 0.36, 0.94)
      if (shot.spin > 1700) return play('借力快带', 'punch', wide, 75, 1080, 0, 0.29, 0.8)
      if (!prev?.body && Math.abs(g.x) < 0.66 && pick < 0.43)
        return play('弹击追身', 'punch', body, 71, 85, 0, 0.27, 0.83, { body: true })
      return play(back ? '反手弹击' : '正手平打', 'punch', wide, 73, 170, 0, 0.29, 0.86)
    case 3: // 雷震 steps around his backhand and leaves the other wing exposed.
      if (short) return heavy || pick < 0.48 ? push() : flick()
      if (pivot)
        return play('侧身抢冲', 'drive', open * 0.9, 80, 4650, -840 * open, 0.36, 0.93, {
          pivot: true,
          voice: 'v',
        })
      if (back) return play('反手快挡', 'block', wide, 51, 810, 0, 0.36, 0.74)
      if (read || (prev?.label === '正手冲直线' && g.x < -0.33))
        return play('正手冲斜线', 'drive', 0.93, 78, 4690, 1260, 0.35, 0.88)
      if (heavy && !loose) return lift()
      return play('正手冲直线', 'drive', -0.77, 73, 4420, 0, 0.39, 0.9)
    case 4: // 苏棠 sets up the third ball, or keeps the exchange over the table.
      if (prev?.serving && (!heavy || loose))
        return short ? flick() : play('第三板抢攻', 'drive', wide, 72, 3610, 510 * open, 0.36, 0.89)
      if (shot.offensive) return play('推挡变线', 'block', wide, 61, 1080, 0, 0.33, 0.8)
      if (read) return play('迎前抢打', 'punch', open * 0.94, 74, 2670, 890 * open, 0.31, 0.9)
      if (short && pick < 0.56)
        return play('侧撇大角', 'touch', open * 0.83, 44, -1040, 2810 * open, 0.38, 0.73, { voice: 'n' })
      if (prev?.depth < 0.44 || g.z < 0.45 || loose) return push()
      return pick < 0.76 ? drop() : push()
    case 5: {
      // 白川 alternates heavy and floating chops; force the issue on the clock.
      if (short) return prev?.depth < 0.44 || g.z < 0.52 ? push() : drop()
      if ((g.exp && g.server === 1 && g.receives >= 10) || (loose && !heavy && pick < 0.6))
        return play('削中反拉', 'drive', wide, 62, 4350, 430 * open, 0.47, 0.86)
      if (prev?.spin < -2400 && !shot.offensive && pick < 0.75)
        return play('不转飘削', 'chop', wide * 0.73, 34, -95, 0, 0.53, 0.7, { voice: 'k', wobble: 0.39 })
      if (pick < 0.33)
        return play('兜拐侧削', 'side', wide, 32, -3840, 2630 * open, 0.54, 0.84, { voice: 'h' })
      const spin = -Math.min(6800, 4190 + Math.max(0, shot.spin) * 0.48)
      return play('加转深削', 'chop', wide, 33, spin, 0, 0.46, 0.9, { wobble: 0.14 })
    }
  }
}
// A run starts from the feet at impact. Depth is in stance units, not
// half-table widths. Both the reach calculation and the visible steps use
// the same distance and the same reaction delay.
function rivalRun(g, f, x, z, delay, speed) {
  const travel = Math.hypot(x - g.botX, (z - g.botZ) * 0.58)
  return {
    startX: g.botX,
    startZ: g.botZ,
    x,
    z,
    travel,
    delay,
    speed,
    range: Math.max(0, f.duration - delay) * speed,
  }
}
function rivalProgress(run, t) {
  return run.travel ? clamp(((t - run.delay) * run.speed) / run.travel, 0, 1) : 1
}
function recoverRival(g, f) {
  const b = f.ball
  const slow = b.chance && !b.lob
  // A misread leaves the rival leaning the wrong way. A pivot is slower
  // to unwind than a compact stroke. A lob buys time to retreat and cover.
  const pivot = b.pivot
  const x = g.botX * (slow ? 0.84 : pivot ? 0.79 : b.lob ? 0.24 : 0.52)
  const z = b.lob ? 1.78 : slow ? Math.min(1.65, g.botZ + 0.27) : g.style.depth
  const delay = slow ? 0.61 : pivot ? 0.37 : 0.22
  return rivalRun(g, f, x, z, delay, g.style.pace * (slow ? 0.3 : 0.62))
}
// Probabilities are evaluated once from the player's actual placement. The
// second is conditional on reaching the ball, never a second chance to miss.
function defenseOdds(g, f, misread) {
  const { ball, land, run } = f
  const gap = distance(land.x, run.startX)
  const jam = clamp(1 - gap / 0.29, 0, 1)
  const stretch = run.travel / Math.max(0.1, run.range)
  const energy = g.aiStamina / 100
  const smash = ball.key === 'x'
  const pressure =
    (ball.speed - 65) * 0.004 +
    (ball.quality - 1) * 0.35 +
    (Math.abs(ball.spin) - 3600) / 50000 +
    (ball.depth - 0.8) * 0.32 +
    (smash ? 0.24 : 0)
  // A ball at the elbow jams the swing. A full cross-step costs much more
  // than a small adjustment; beyond one last lunge there is no lottery.
  const difficulty = 0.33 * stretch ** 2 + 0.22 * jam + 0.21 * Math.max(0, gap - 0.6)
  const ability = 0.64 + g.diff * 0.055 + (energy - 0.75) * 0.32 + (misread ? -0.055 : 0.035)
  const reach = clamp((run.range + 0.28 - run.travel) / 0.45, 0, 1)
  const rate = smash && g.d.skills[3] >= 4 ? 0 : clamp(ability - pressure - difficulty, 0, 0.95) * reach
  const planted = clamp((run.range - run.travel) / 0.24, 0, 1)
  const counter =
    clamp(
      g.style.counter + g.diff * 0.045 + (energy - 0.75) * 0.31 - 0.62 * stretch - 0.36 * jam - pressure,
      0,
      0.94,
    ) * planted
  const space = jam > 0.4 ? '追身' : gap > 0.92 ? '空当' : stretch > 0.66 ? '调动' : '顺手'
  return { rate: Math.round(rate * 100) / 100, counter, space }
}
function defendChance(g, f, misread) {
  const back = f.botBack,
    target = openSide(g)
  const odds = defenseOdds(g, f, misread)
  f.defense = odds
  f.botMiss = g.rand() >= odds.rate
  // Choose a real backswing before contact, including when the attempt fails.
  if (g.rand() < odds.counter) {
    const fast = g.ai === 2 || g.paris
    const speed = (fast ? 70 : 62) + 2 * g.diff
    const spin = g.ai === 2 ? 2900 : 4620
    return replyPlan(
      back,
      target * (fast ? 0.8 : 0.71),
      back ? '反手对拉' : '正手对拉',
      'drive',
      speed,
      spin,
      target * 610,
      fast ? 0.35 : 0.46,
      0.88,
      { counter: true },
    )
  }
  // A deep defensive lob is smashable, but the rival is already recovering.
  return replyPlan(back, target * 0.55, '放高球', 'lob', 24, 3150, target * 1650, 1.83, 0.93, {
    lob: true,
    chance: true,
  })
}
function prepareRival(g, f) {
  const { ball, land } = f
  const live = !g.practice && !g.coaching && !g.tutorial
  const attack = live && ball.chanceHit
  const misread = attack && !g.f?.ball.lob
  const short = ball.depth < 0.44
  const z = short ? 0 : attack ? clamp(ball.depth * 1.42 - 0.28, 0.45, 1.2) : g.style.depth
  if (live && !short) {
    // Early contact at the table shortens only the rebound. Keep the ball's
    // first flight, net clearance and actual bounce time independent of the AI.
    const untilBounce = f.duration * f.bounce
    f.to.z = -1.28 - z * 0.4
    f.duration += (z - 1) * 0.083
    f.bounce = untilBounce / f.duration
  }
  // Meet extreme cross-court serves earlier along the same line instead of
  // stretching the receiver beyond the sideline or bending the ball back.
  if (ball.serving) {
    const endX = serveX(f, f.to.z)
    if (Math.abs(endX) > 1.4) f.to.z = mix(land.z, f.to.z, (1.4 - Math.abs(land.x)) / distance(endX, land.x))
  }
  const contact = position(f, 1)
  const plan = live && !attack ? rallyPlan(g, ball, land.x, contact.x) : null
  // The right-handed opponent faces the camera. Do not force a pivot
  // when scrambling to defend a chance ball.
  const back = plan?.back ?? (ball.key !== 'o' && contact.x * 0.84 > g.botX + 0.025)
  f.botBack = back
  f.botGoal = clamp(contact.x * (short ? 0.95 : 0.84) + (back ? -0.36 : 0.36), -1.32, 1.32)
  const delay = (misread ? 0.29 : attack ? 0.18 : 0.13) - g.diff * 0.018
  const pace = g.style.pace * (1 + 0.068 * g.diff) * (0.78 + 0.0022 * g.aiStamina)
  f.run = rivalRun(g, f, f.botGoal, z, delay, pace)
  if (attack) f.plan = defendChance(g, f, misread)
  else if (live) {
    f.plan = plan
    f.botMiss = f.run.travel > f.run.range + 0.28
  }
}
// A serve bounces on both halves. Other shots have one bounce and a spin-dependent rebound.
function servePoint(g, front = false) {
  if (front && g.duel) return { x: g.botX - 0.24, y: 0.22, z: -1.33 - 0.48 * g.botZ }
  if (front) return { x: g.botX - 0.22, y: 0.52, z: -1.13 }
  return { x: g.x + 0.24, y: 0.22, z: 1.33 + 0.48 * g.z }
}
// One horizontal curve through both bounces. p measures distance along the
// table (0 at release, 1 at the chosen landing), independent of the bounce clock.
function serveX(f, z) {
  const { from, land, to, ball, firstBounce: first = 0.28 } = f
  const span = land.z - from.z
  const p = (z - from.z) / span
  const end = (to.z - from.z) / span
  // x'(p) = dx + bend * (2p - 1). Limit the spin on narrow lines so the
  // initial heading or a late rebound cannot turn back across the target.
  const origin = clamp(from.x, -0.96, 0.96)
  const dx = land.x - origin
  // The same test in perspective. For x / (1 - depthScale * z), the
  // derivative has the sign of dx + r*origin + bend*(2p - 1 - r*p²).
  const r = (depthScale * span) / (1 - depthScale * from.z)
  const room = (v, factor) => Math.abs(v) / (v * ball.side < 0 ? factor : 1)
  let limit = 0.85 * Math.min(room(dx, 2 * end - 1), room(dx + r * origin, 2 * end - 1 - r * end * end))
  if (f.duel) {
    const other = (-depthScale * span) / (1 + depthScale * from.z)
    limit = Math.min(limit, 0.85 * room(dx + other * origin, 2 * end - 1 - other * end * end))
  }
  const bend = clamp(ball.side / 9000, -limit, limit)
  // From outside the sideline, ease onto a legal line before the first
  // bounce. The correction and its slope both vanish at table contact.
  const raw = mix(from.x, land.x, first) + bend * first * (first - 1)
  const extra = (raw - clamp(raw, -0.96, 0.96)) / (1 - first)
  const x = mix(from.x - extra, land.x, p) + bend * p * (p - 1)
  return x + extra * Math.max(0, 1 - p / first) ** 2
}
// Both cameras sample the striker's curve. Rebuilding a reversed path would
// also reverse the time-dependent wobble and the serve's perspective limit.
function opposite(p) {
  return { x: -p.x, y: p.y, z: -p.z }
}
function position(f, t, intercept = f.intercept) {
  if (f.mirror) return opposite(position(f.mirror, t, intercept))
  const { from, to, ball, dir, land, bounce } = f
  // A misread by the opponent has its own flight, without a legal table bounce.
  if (ball.fault) {
    const net = ball.fault === 'net'
    const u = net ? Math.min(1, t / netImpact) : t
    const drop = net ? Math.max(0, t - netImpact) * 0.7 : 0
    return {
      x: mix(from.x, to.x, u),
      z: mix(from.z, to.z, u),
      y: mix(from.y, net ? 0.17 : -0.28, u) + 4 * u * (1 - u) * ball.arc - drop,
    }
  }
  // Ease through the contact plane so late input stays close to the racket.
  if (intercept != null && t > intercept) t = intercept + 0.072 * (1 - Math.exp(-(t - intercept) / 0.072))
  // Slow the last part of the rebound near the player, without discontinuities on a late return.
  if ((dir === 1 || f.duel) && t > 0.9) t = 0.9 + 0.18 * (1 - Math.exp(-5.56 * (t - 0.9)))
  const first = f.firstBounce ?? 0.28
  const q = t / bounce,
    u = (t - bounce) / (1 - bounce)
  let y, z
  if (q <= 1) {
    z = mix(from.z, land.z, q)
    if (ball.serving && q < first) {
      const a = q / first
      y = from.y * (1 - a) + a * (1 - a) * 0.48
    } else {
      const a = ball.serving ? (q - first) / (1 - first) : q
      const height = ball.serving ? 0 : from.y
      // Raise a short touch just enough to clear the tape at z=0.
      const cross = from.z / (from.z - land.z)
      const net = ball.serving ? (cross - first) / (1 - first) : cross
      const clearance = (0.355 - height * (1 - net)) / (4 * net * (1 - net))
      y = height * (1 - a) + 4 * a * (1 - a) * Math.max(clearance, ball.arc)
    }
  } else {
    z = mix(land.z, to.z, u)
    y =
      (ball.chance ? 1 : ball.arc * 0.43 + 0.21 + ball.spin / 37000) *
      (u * 2 - u * u * 1.22) *
      (1 - ball.wobble * 0.27 * u)
  }
  if (ball.serving) return { x: serveX(f, z), y, z }
  const x =
    q <= 1
      ? mix(from.x, land.x, q) + (ball.side / 6800) * q * (q - 1)
      : mix(land.x, to.x, u) + (ball.side / 11300) * u * (0.65 + 0.35 * u)
  // Wobble dies away at table contact, exactly at the marked landing point.
  const drift = Math.sin(Math.PI * (q <= 1 ? q : u))
  return { x: x + ball.wobble * 0.032 * Math.sin(t * 19) * drift, y, z }
}
class Match {
  constructor(cfg, d, event = () => {}, random = Math.random) {
    this.cfg = cfg
    this.d = d
    this.emit = event
    this.rand = random
    this.ai = cfg.ai ?? 0
    this.style = rivals[this.ai][5]
    this.diff = cfg.diff ?? 0
    this.need = ((cfg.games || 1) + 1) / 2
    this.tutorial = cfg.mode === 'tutorial'
    this.coaching = cfg.mode === 'coach'
    this.course = this.coaching ? cfg.course : null
    this.lesson = 0
    this.practice = ['lab', 'train'].includes(cfg.mode)
    this.rallyDrill = cfg.mode === 'lab' && feeds[cfg.feed] === '对拉'
    this.drill = cfg.mode === 'train' ? cfg.drill : -1
    this.sets = cfg.challenge === 1 ? [0, 2] : [0, 0]
    this.points = cfg.challenge === 0 ? [9, 9] : cfg.challenge === 2 ? [10, 10] : [0, 0]
    this.time = 0
    this.elapsed = 0
    this.exp = cfg.challenge === 2
    this.expStart = 0
    this.trials = 0
    this.success = 0
    this.flip = false
    this.lastFlip = -1
    this.aim = 0
    this.keys = new Set()
    this.stats = { rpmByItem: {}, max: 0, rpm: 0, attacks: 0, tricks: 0, short: 0, returns: 0 }
    this.badges = []
    this.netCount = 0
    this.dropCount = 0
    this.history = []
    this.paris = this.ai === parisRival && !this.practice && !this.coaching && !this.tutorial
    this.final = this.paris && cfg.venue === parisFinal.venue && this.need === 4
    if (this.final && cfg.mode === 'classic') {
      const entry = parisStarts[cfg.chapter] || parisStarts[0]
      for (const [p, a] of parisScores.slice(0, entry.games)) {
        this.sets[+(a > p)]++
        this.history.push(p + ' : ' + a)
      }
      this.points = [...entry.points]
    }
    this.aiStamina = 100
    this.stamina = 100
    this.balance = 100
    this.reset()
  }
  get zone() {
    return Math.round(this.z)
  }
  get total() {
    return this.points[0] + this.points[1]
  }
  get gamePoint() {
    if (this.points[0] === this.points[1] || Math.max(...this.points) < 10) return -1
    return +(this.points[1] > this.points[0])
  }
  get server() {
    if (this.tutorial) return 1
    if (this.coaching) return serveKeys.includes(this.course) ? 0 : 1
    if (this.practice) return this.drill === 2 ? 0 : 1
    const n = this.total
    return (
      (+this.final +
        this.sets[0] +
        this.sets[1] +
        (this.exp
          ? Math.floor(this.expStart / 2) + n - this.expStart
          : n >= 20
            ? n - 10
            : Math.floor(n / 2))) %
      2
    )
  }
  // Lessons temporarily include their required moves without changing the
  // player's normal bar or granting a technique that has not been learned.
  required(key) {
    if (this.tutorial || this.drill === 0) return starterKeys.includes(key)
    if (this.coaching) return key === this.course || (this.course === 'f' && key === 'j')
    return !!drillNeeds[this.drill]?.includes(key) || (this.drill === 4 && key === 'j')
  }
  canUse(key) {
    return (
      this.course === key ||
      (this.d.learned.includes(key) && (!this.d.inputLayout.hidden.includes(key) || this.required(key)))
    )
  }
  get actionKeys() {
    const keys = orderedMoves(this.d).filter((key) => this.canUse(key))
    if (this.course && !keys.includes(this.course)) keys.push(this.course)
    return keys
  }
  // Only the current lesson's action advances the drill. Loaned keys never
  // change the save until the third successful ball has actually landed.
  get lessonKey() {
    if (this.tutorial) return lessons[this.lesson]?.[1]
    return this.course === 'f' && this.twiddled ? 'j' : this.course
  }
  get inputAt() {
    return this.f?.intercept ?? contactTime(this.f, this.z)
  }
  get contact() {
    return position(this.f, Math.max(this.f.t, this.inputAt))
  }
  get contactX() {
    return this.contact.x
  }
  get window() {
    if (!this.f) return 0.2
    const back = this.contactX < this.x
    const r = rubber(this.d.kit, this.flip, back)
    const pressure = this.f.ball.punish ? 0.66 : 1
    const spinTax = Math.max(0, this.f.ball.spin - 2500) * (r.type === '反胶' ? 0.000041 : 0.00001)
    return (
      pressure *
      (1 - spinTax) *
      (0.213 -
        0.021 * this.diff +
        0.018 * this.zone +
        0.012 * this.d.skills[back ? 2 : 1] +
        (this.f.ball.chance ? 0.07 + 0.018 * this.d.skills[3] : 0)) *
      gear[this.d.kit[0]][3] *
      r.control *
      (1.08 - r.thick * 0.07) *
      (this.balance * 0.003 + 0.7)
    )
  }
  // A little overlap through the middle permits body shots. Beyond that
  // the user must make space for the chosen hand. V is an explicit pivot.
  stanceIssue(key, x) {
    if (!shots[key] || distance(this.x, x) <= (key === 'v' ? 0.46 : 0.3)) return null
    const left = x < this.x
    if (backhand(key, left) === left) return null
    return left ? reachIssues.forehand : reachIssues.backhand
  }
  // One clock and one reach test for the on-court guide, buttons and actual swing.
  receive(key = '') {
    const f = this.f
    const at = this.inputAt
    const point = this.contact
    const gap = distance(this.x, point.x)
    const win = this.window
    const open = Math.max(f.bounce, at - win)
    const extra = key === 'o' ? lobBonus : key === 'i' ? 0.017 * this.d.skills[4] : 0
    const close = at + win + extra
    const end = at + win + (this.canUse('o') ? lobBonus : this.canUse('i') ? 0.017 * this.d.skills[4] : 0)
    let move = null
    if (f.ball.depth < 0.44 && this.zone !== 0) move = reachIssues.short
    else if (f.interceptDepth != null && this.z < f.interceptDepth - 0.6) move = reachIssues.passed
    else if (tableKeys.includes(key) && this.zone !== 0) move = reachIssues.near
    else if (gap > (key === 'o' ? 1.65 : 0.68) + 0.049 * this.d.skills[0])
      move = point.x < this.x ? reachIssues.left : reachIssues.right
    else move = this.stanceIssue(key, point.x)
    const early = f.t < open
    const late = f.t > close
    return { key, at, point, gap, win, open, close, end, move, early, late, ready: !move && !early && !late }
  }
  get guide() {
    if (this.queue) return this.receive(this.queue.key)
    if (this.drill === 1) return this.receive('i')
    if (this.drill === 3) return this.receive('o')
    if (this.drill === 4 && this.lastFeed !== '平击') return this.receive('j')
    if (this.lessonKey) return this.receive(this.lessonKey)
    const s = this.receive()
    if (this.canUse('i') && s.late && this.f.ball.depth < 0.44 && this.receive('i').ready)
      return { ...this.receive('i'), only: true }
    if (this.canUse('o') && (s.late || s.move) && this.receive('o').ready)
      return { ...this.receive('o'), only: true }
    return s
  }
  reset() {
    this.phase = 'ready'
    this.timer = 0
    this.feedback = ''
    this.stunned = false
    this.rally = 0
    this.approach = this.replay = null
    this.rescue = false
    this.applause = null
    this.rhythm = 100
    this.receives = 0
    this.queue = null
    this.missed = ''
    this.f = null
    this.last = null
    this.repeat = 0
    this.twiddled = false
    this.stamina = clamp(this.stamina + 34, 48, 100)
    this.aiStamina = clamp(this.aiStamina + 38, 52, 100)
    this.balance = 100
    this.hop = null
    this.hopArmUntil = 0
    this.pointer = null
    this.botZ = 1
    this.botX = 0.2
    this.footwork = [
      { stride: 0, lateral: 0, forward: 0 },
      { stride: 0, lateral: 0, forward: 0 },
    ]
    // Start a new point at its service position. Repeated feeds are one
    // continuous exercise, so leave the player wherever the last ball ended.
    if (!this.trials) {
      this.x = 0
      this.z = this.drill === 1 || this.server === 0 ? 0 : 1
    }
    this.aim = 0
    this.taskSpin = serveKeys[this.trials % serveKeys.length]
    this.target = this.trials % 2 ? -0.75 : 0.75
    this.notice = ''
    this.emit('reset')
  }
  start(key = ' ') {
    if (this.phase !== 'ready') return
    if (this.server === 1) {
      if (key === ' ') this.computer(true)
      return
    }
    if (key !== ' ' && (!serves[key] || !this.canUse(key))) return
    if (this.coaching && this.course !== key) return
    if (key === '3') {
      this.phase = 'toss'
      this.timer = 0.62
      this.emit('toss')
    } else this.hit(key, 1, true)
  }
  input(key) {
    if (this.phase === 'over' || this.phase === 'point') return
    if (Object.hasOwn(aimKeys, key)) {
      this.aim = aimKeys[key]
      return
    }
    if (key === 'Shift') {
      this.armHop()
      return
    }
    if (key === 'Enter') key = ' '
    if (key !== ' ' && !this.canUse(key)) {
      if (Object.hasOwn(techniques, key)) this.emit(this.d.learned.includes(key) ? 'disabled' : 'locked', key)
      return
    }
    if (this.phase === 'ready' && key === ' ' && this.server) {
      this.start()
      return
    }
    if (this.lessonKey) {
      if (this.phase !== (this.server ? 'in' : 'ready')) return
      if (key !== this.lessonKey) {
        this.message('请按 ' + keyLabel(this.d, this.lessonKey) + ' ' + techniques[this.lessonKey].short)
        return
      }
    }
    if (key === 'f') {
      if (this.time - this.lastFlip < (this.d.skills[2] >= 2 ? 0.14 : 0.3)) return
      this.lastFlip = this.time
      this.flip = !this.flip
      this.twiddled = !this.twiddled
      this.emit('flip')
      return
    }
    if (this.phase === 'ready') {
      if (serves[key] || key === ' ') this.start(key)
      return
    }
    if (this.phase !== 'in' || !shots[key]) return
    if (key === 'x' && !this.f.ball.chance) {
      this.message('扣杀需要机会球')
      return
    }
    const state = this.receive(key)
    if (this.f.t < state.open - inputBuffer) {
      this.missed = '按键过早 · 等回球点变绿'
      this.message('稍早，再等一下')
      return
    }
    if (state.late) {
      this.missed ||= '挥拍过晚 · 提前一点按键'
      this.message('挥拍过晚')
      return
    }
    this.notice = this.missed = ''
    this.queue = { key, early: Math.max(0, state.at - this.f.t) }
    // Sample a late stroke on the frame the user saw, before the next physics tick.
    if (this.f.t >= state.at) this.returnQueued(state)
  }
  returnQueued(state) {
    const { key, early } = this.queue
    if (state.move || state.late) {
      if (state.move) this.missed = state.move[1]
      if (state.late) this.queue = null
      return
    }
    this.queue = null
    const err = Math.max(0, this.f.t - state.at, early - state.win * 0.72)
    const quality = clamp(
      1.08 - (0.29 * err) / state.win - (100 - this.balance) / 330 - (100 - this.stamina) / 510,
      0.59,
      1.06,
    )
    if (state.gap > 0.5) {
      this.balance = Math.max(0, this.balance - (this.d.skills[0] >= 4 ? 6 : 25))
      this.stamina = Math.max(0, this.stamina - 7)
    }
    if (key === 'o') this.balance = 100
    this.hit(key, quality, false)
  }
  message(t) {
    this.notice = t
    this.noticeEnd = this.time + 0.58
    this.emit('notice', t)
  }
  run(dt) {
    if (this.phase === 'over') return
    this.time += dt
    if (this.time > this.noticeEnd) this.notice = ''
    if (this.phase === 'point') {
      this.timer -= dt
      if (this.timer <= 0) {
        this.reset()
        if ((this.practice || this.coaching) && this.server) this.start()
      }
      return
    }
    this.move(dt)
    if (this.phase === 'ready') return
    if (this.phase === 'toss') {
      this.timer -= dt
      if (this.timer <= 0) this.hit('3', 1, true)
      return
    }
    this.elapsed += dt
    const f = this.f,
      before = f.t
    f.t += dt / f.duration
    if (this.phase === 'fault') {
      if (before < netImpact && f.t >= netImpact && f.ball.fault === 'net')
        this.emit('net', position(f, netImpact))
      if (f.t >= 1) {
        f.t = 1
        this.finish(0, f.ball.fault === 'net' ? '对手拉球下网' : '对手回球出界')
      }
      return
    }
    // Hold the demonstration ball for the first success only. The player
    // still has to move into range, including stepping in for a short feed.
    if ((this.tutorial || (this.coaching && !this.success)) && this.phase === 'in')
      f.t = Math.min(f.t, this.inputAt)
    if (f.ball.serving && before < f.bounce * f.firstBounce && f.t >= f.bounce * f.firstBounce)
      this.emit('bounce', position(f, f.bounce * f.firstBounce))
    if (before < f.bounce && f.t >= f.bounce) {
      this.emit('bounce', f.land)
      if (!f.ball.serving && this.checkExp(f.dir > 0 ? 1 : 0)) return
    }
    if (this.phase === 'out') {
      if (f.t >= 1) {
        f.t = 1
        this.reply()
      }
      return
    }
    const at = this.inputAt
    if (f.t >= at && f.intercept == null) {
      // Freeze the passing instant once, never rewind the ball when the player moves.
      f.intercept = Math.max(before, at)
      if (f.ball.depth >= 0.44) f.interceptDepth = this.z
      if (this.queue && !this.receive(this.queue.key).move) f.t = f.intercept
    }
    if (this.queue && f.t >= this.inputAt) {
      this.returnQueued(this.receive(this.queue.key))
      if (this.phase !== 'in') return
    }
    const state = this.receive()
    if (f.t > state.end) this.finish(1, this.missed || state.move?.[1] || '漏接来球 · 回球点变绿时按键')
  }
  get hopCost() {
    return 16 - this.d.skills[0]
  }
  get hopArmed() {
    return this.hopArmUntil > this.time
  }
  get hopState() {
    if (this.hop) return this.hop.age < this.hop.flight ? 'air' : 'recover'
    if (this.stamina < this.hopCost) return 'tired'
    return this.hopArmed ? 'armed' : 'ready'
  }
  armHop() {
    if (this.hop || this.stamina < this.hopCost || this.phase === 'fault') return
    this.hopArmUntil = Infinity
    this.tryHop()
  }
  releaseHop(tap = false) {
    if (!this.hopArmed) return
    this.tryHop()
    // A touch player can also tap the hop button and then a direction
    // with the same thumb. Releasing Shift alone cancels immediately.
    if (this.hopArmed) this.hopArmUntil = tap ? this.time + 0.65 : 0
  }
  tryHop() {
    if (!this.hopArmed) return
    // The direction comes exclusively from player input. Resolve both axes
    // together so a diagonal costs the same and cannot travel farther.
    let dx = +this.keys.has('d') - this.keys.has('a')
    let dz = +this.keys.has('s') - this.keys.has('w')
    if (!dx && !dz && this.pointer) {
      dx = this.pointer.x - this.x
      dz = this.pointer.z - this.z
    }
    if (!dx && !dz) return
    this.hopArmUntil = 0
    if (this.phase === 'fault' || this.hop || this.stamina < this.hopCost) return
    const norm = Math.max(1, Math.hypot(dx, dz))
    const endX = clamp(this.x + dx / norm, -courtLimit, courtLimit)
    const endZ = clamp(this.z + dz / norm, 0, 2)
    const span = Math.hypot(endX - this.x, endZ - this.z)
    if (span < 0.08) return
    const foot = this.d.skills[0]
    this.hop = {
      x: this.x,
      z: this.z,
      endX,
      endZ,
      age: 0,
      flight: (0.16 - 0.008 * foot) * (0.65 + 0.35 * span),
      recovery: 0.5 - 0.04 * foot,
    }
    this.stamina -= this.hopCost
    this.balance = Math.max(0, this.balance - (36 - 2 * foot))
  }
  move(dt) {
    if (this.hopArmed) this.tryHop()
    const hop = this.hop
    const beforeX = this.x,
      beforeZ = this.z
    const feet = this.footwork[0]
    feet.air = feet.landing = 0
    let remaining = dt
    if (hop) {
      if (hop.age < hop.flight) {
        const used = Math.min(remaining, hop.flight - hop.age)
        hop.age += used
        remaining -= used
        const t = Math.min(1, hop.age / hop.flight)
        const travel = t * (1 + 0.42 * (1 - t))
        this.x = mix(hop.x, hop.endX, travel)
        this.z = mix(hop.z, hop.endZ, travel)
        feet.air = 4 * t * (1 - t)
      }
      if (remaining > 0) {
        const elapsed = Math.max(0, hop.age - hop.flight)
        const used = Math.min(remaining, hop.recovery - elapsed)
        // Ramp walking speed up from 45%. No automatic return to centre,
        // passive regeneration or second jump during the landing phase.
        const progress = (elapsed + used / 2) / hop.recovery
        this.walk(used, 0.45 + 0.55 * progress, false)
        hop.age += used
        remaining -= used
        const landing = (elapsed + used) / 0.21
        feet.landing = landing < 1 ? Math.sin(Math.PI * landing) : 0
        if (hop.age >= hop.flight + hop.recovery - 1e-9) this.hop = null
      }
    }
    if (remaining > 0) this.walk(remaining, 1, true)
    this.moving = Math.abs(this.x - beforeX) + Math.abs(this.z - beforeZ) > 0.002
    this.step(0, this.x - beforeX, beforeZ - this.z, dt)
    this.moveRival(dt)
  }
  moveRival(dt) {
    const oldX = this.botX,
      oldZ = this.botZ
    const run = this.f?.run
    if (run && run.travel > 0) {
      const elapsed = Math.min(this.f.duration, this.f.t * this.f.duration + dt)
      const progress = rivalProgress(run, elapsed)
      this.botX = progress === 1 ? run.x : mix(run.startX, run.x, progress)
      this.botZ = progress === 1 ? run.z : mix(run.startZ, run.z, progress)
    }
    this.step(1, oldX - this.botX, oldZ - this.botZ, dt)
  }
  walk(dt, speed, regenerate) {
    const k = this.keys,
      lr = +k.has('d') - k.has('a'),
      dz = +k.has('s') - k.has('w')
    const short = this.phase === 'in' && this.f.ball.depth < 0.44
    const foot = this.d.skills[0]
    const v = speed * (3.22 + 0.23 * foot) * (0.72 + 0.0028 * this.stamina)
    // A court tap sets a fixed destination. Never follow the ball or
    // re-centre the player, even during lessons.
    const goal = this.pointer?.x ?? this.x
    const near = this.pointer?.z ?? this.z
    const dx = lr ? v * dt * lr : clamp(goal - this.x, -v * dt, v * dt)
    const step = v * dt * (short && foot >= 2 ? 1.65 : 1.1)
    const diff = dz ? dz * step : clamp(near - this.z, -step, step)
    const x = clamp(this.x + dx, -courtLimit, courtLimit),
      z = clamp(this.z + diff, 0, 2)
    const travel = distance(x, this.x) + distance(z, this.z) * 0.72
    this.x = x
    this.z = z
    if (this.pointer && Math.hypot(goal - x, near - z) < 0.0001) this.pointer = null
    const rest = regenerate && travel <= 0.002 ? dt : 0
    this.stamina = clamp(this.stamina + 4 * rest - travel * (6 - foot * 0.7), 0, 100)
    this.balance = clamp(this.balance + (30 + 5 * foot) * rest - travel * (14 - 1.6 * foot), 0, 100)
  }
  // Animate actual travel in each athlete's own frame. Decelerate into a
  // planted stance when the feet stop, independently of the ball's clock.
  step(index, lateral, forward, dt) {
    if (dt <= 0) return
    const feet = this.footwork[index]
    feet.stride += Math.hypot(lateral, forward) * 8.5
    const t = 1 - Math.exp(-dt * 19)
    feet.lateral = mix(feet.lateral, clamp(lateral / (dt * 2.4), -1, 1), t)
    feet.forward = mix(feet.forward, clamp(forward / (dt * 3), -1, 1), t)
  }
  launch(dir, ball, x) {
    if (this.rallyDrill || (!this.practice && !this.coaching && !this.tutorial))
      accelerate(ball, this.f?.ball)
    if (dir > 0) {
      ball.back = this.f?.botBack ?? false
      ball.overhead = this.f?.ball.key === 'o' && ball.speed > 50
    }
    const from = this.f ? position(this.f, this.f.t) : servePoint(this, dir > 0)
    const short = ball.depth < 0.44
    const land = { x: clamp(x, -0.95, 0.95), y: 0, z: dir * ball.depth }
    // Wide cross-court loops keep travelling sideways after the bounce.
    const runout = dir > 0 && !short
    const to = ball.fault
      ? { x: land.x, z: ball.fault === 'net' ? -0.04 : 1.6 }
      : runout
        ? { x: clamp(land.x + 0.43 * (land.x - from.x), -1.48, 1.48), z: 2.32 }
        : { x: land.x * 1.11, z: dir * (short ? (dir === 1 ? 1.36 : 0.92) : 1.68) }
    const flight = {
      from,
      to,
      ball,
      dir,
      t: 0,
      land,
      ...flightClock(ball, dir, this.diff),
      firstBounce: ball.serving ? Math.max(0.28, (Math.abs(from.z) - 0.82) / Math.abs(from.z - land.z)) : 0,
    }
    if (dir < 0) {
      if (ball.chanceHit) to.x = clamp(land.x + 0.21 * (land.x - from.x), -1.34, 1.34)
      prepareRival(this, flight)
    } else if (!ball.fault && !this.practice && !this.tutorial && !this.coaching) {
      flight.run = recoverRival(this, flight)
      if (ball.lob || ball.counter) flight.saved = this.f?.defense
    }
    this.f = flight
    this.phase = ball.fault ? 'fault' : dir > 0 ? 'in' : 'out'
    this.queue = null
    this.rally++
    this.missed = this.notice = ''
    this.stats.max = Math.max(this.stats.max, this.rally)
    this.emit('shot', this.f)
  }
  hit(key, quality, serving) {
    if (serving ? key !== ' ' && !serves[key] : !shots[key]) return
    if (key !== ' ' && !this.canUse(key)) return
    if (this.lessonKey && key !== this.lessonKey) return
    if (key === 'x' && !this.f?.ball.chance) return
    const inc = this.f?.ball,
      kit = this.d.kit
    const back = backhand(key, !serving && this.contactX < this.x, serving)
    const wide = key === 'n' || key === 'h'
    // A sideswipe always goes wide. Random aim must choose the spin and
    // the landing side together, without changing the selected aim mode.
    const aim = wide && !this.aim ? (this.rand() < 0.5 ? -1 : 1) : this.aim
    const b = strike({
      key,
      zone: this.zone,
      back,
      kit,
      flip: this.flip,
      incoming: this.f?.mirror ? { ...inc, side: -inc.side } : inc,
      skill: this.d.skills,
      quality,
      aim,
      serving,
    })
    if (!serving) {
      // Instantaneous vertical velocity includes the effect of wobble on the rebound.
      const f = this.f
      const vy = (position(f, f.t + 0.002).y - position(f, f.t - 0.002).y) / 0.004
      b.timing = Math.abs(vy) < 0.24 ? '高点期' : vy > 0 ? '上升期' : '下降期'
      if (['j', 'c', 'h'].includes(key))
        b.spin = Math.round(b.spin * (b.timing === '下降期' ? 1.14 : b.timing === '高点期' ? 1 : 0.91))
      if (key === 'i' && b.timing === '高点期') b.speed = Math.round(b.speed * 1.13)
    }
    b.twiddle =
      this.twiddled && kit[1] !== kit[2] && this.rand() > 0.07 + this.diff * 0.16 - this.d.skills[2] * 0.03
    b.flipUsed = this.twiddled
    this.twiddled = false
    b.chanceHit = inc?.chance && b.offensive
    b.shortHit = inc?.depth < 0.44 && ['i', 'm'].includes(key)
    b.danger = b.offensive && !b.chanceHit && !b.shortHit
    b.hard = inc?.spin < -2000 && key === 'i' && this.d.skills[4] < 2
    if (!serving) {
      this.stats.returns++
      if (this.hop || (key === 'o' && Math.abs(this.x) > 0.84)) this.rescue = true
    }
    this.stats.rpm = Math.max(this.stats.rpm, Math.abs(b.spin))
    for (const id of [kit[0], kit[rubber(kit, this.flip, back).face]]) {
      this.stats.rpmByItem[id] = Math.max(this.stats.rpmByItem[id] || 0, Math.abs(b.spin))
    }
    this.stamina = clamp(this.stamina - (b.offensive ? 12 : key === 'o' ? 6 : 2), 0, 100)
    const width = wide ? 0.84 : key === 'i' && this.d.skills[4] >= 4 ? 0.94 : 0.78
    const x = aim ? aim * width : (this.rand() - 0.5) * 1.15
    b.zone = this.zone
    b.aim = this.aim
    b.pressured = !!inc?.punish
    b.weak =
      inc &&
      !b.offensive &&
      ((key === 'k' && this.zone === 0 && inc.speed > 54) ||
        (b.type === '长胶' && Math.abs(inc.spin) < 900 && ['j', 'c'].includes(key)))

    this.botStartZ = this.botZ
    if (this.stunned && !this.tutorial) {
      this.rhythm = 50
      this.stunned = false
    }
    this.launch(-1, b, clamp(x + (b.drift || 0), -0.95, 0.95))
  }
  checkExp(hitter) {
    if (this.exp && hitter !== this.server && ++this.receives >= 13) {
      this.finish(hitter, '轮换发球 · 接发方完成 13 次回击')
      return true
    }
    return false
  }
  reply() {
    const { ball: b, land } = this.f
    if (this.coaching) {
      const valid = this.course === 'f' ? b.key === 'j' && b.flipUsed : b.key === this.course
      this.finish(valid ? 0 : 1, valid ? techniques[this.course].name + ' · 落台' : '再试一次')
      return
    }
    if (this.tutorial) {
      this.lesson++
      if (this.lesson === lessons.length) {
        this.phase = 'over'
        this.emit('end', true)
        return
      }
      this.twiddled = false
      this.computer()
      return
    }
    if (this.practice) {
      if (this.rallyDrill) {
        this.trials++
        this.success++
        this.computer()
        return
      }
      const zone = this.trials % 2 ? 2 : 0
      const readSpin = this.lastFeed === '平击' ? 'k' : 'j'
      const unmet = [
        b.zone !== zone && (zone ? '请退到远台回击' : '请在近台回击'),
        b.key !== 'i'
          ? '需用 ' + keyLabel(this.d, 'i') + ' 爆挑'
          : distance(land.x, this.target) >= 0.23 && '未命中金色靶区',
        !b.flipUsed ? '发球前先倒板' : b.key !== this.taskSpin && '需发' + serves[this.taskSpin],
        b.key !== 'o' && '需用 ' + keyLabel(this.d, 'o') + ' 放高球',
        b.key !== readSpin && '需用' + shots[readSpin],
      ][this.drill]
      this.finish(unmet ? 1 : 0, unmet ? '已落台 · ' + unmet : b.label)
      return
    }
    const diff = this.diff
    const side = distance(land.x, this.last?.x || 0)
    const delta = this.last ? Math.abs(b.spin - this.last.spin) : 0
    const variation = this.last && (this.last.key !== b.key || b.twiddle || side > 1.22)
    this.repeat = variation || !this.last || this.last.serving ? 0 : this.repeat + 1
    const length = this.last && Math.abs(b.depth - this.last.depth) > 0.4
    const fatigue = 1 - this.aiStamina / 100
    let impact =
      (8 + Math.abs(b.spin) / 720 + Math.abs(b.side) / 450 + 9 * b.wobble + fatigue * 12) * b.quality
    if (variation) impact += Math.min(35, delta / 137) + 9
    if (length) impact += 20
    if (!variation && this.last) impact *= 0.42
    if (side > 1.22) impact += 14
    if (b.weak) impact *= 0.52
    if (b.twiddle) impact += this.d.kit[0] === 3 ? 45 : 28
    if (b.key === 'k' && this.d.skills[2] >= 4) impact += 14
    if (b.key === 'o') impact = 2
    // Mirror play rewards legal defensive returns. Attrition is slower under expedite.
    const mirror = this.exp && this.ai === 5
    if (mirror && !b.offensive) impact *= 0.33
    if (this.repeat > 0) impact -= this.repeat * 5
    const punish = !b.serving && (this.repeat > 0 || b.weak || b.quality < 0.78)
    if (this.ai === 3 && this.last?.x > 0.48 && land.x < -0.5) impact += 50
    if (this.paris) {
      if (b.depth > 0.78 && delta > 2400 && variation) impact += 9
      else if (!variation) impact *= 0.72
    }
    const before = this.rhythm
    this.rhythm = clamp(this.rhythm - impact * (1.24 - diff * 0.15), 0, 100)
    const damage = Math.round(before - this.rhythm)
    this.feedback = punish
      ? '预判抢攻！'
      : b.twiddle
        ? '倒板骗转'
        : length
          ? '长短变化'
          : delta > 2600 && variation
            ? '旋转落差'
            : side > 1.22
              ? '大角变线'
              : ''
    if (this.feedback && !punish) this.feedback += ' −' + damage
    this.feedbackEnd = this.time + 0.85
    this.aiStamina = clamp(
      this.aiStamina -
        ((this.ai === 0 ? 14 : this.ai === 5 ? 5 : 9) + side * 5 + (length ? 7 : 0)) * (mirror ? 0.24 : 1),
      0,
      100,
    )
    this.last = { ...b, x: land.x }
    // Settle only after the legal bounce and the opponent's attempted
    // approach. A successful save has already passed its single reach roll.
    if (this.f.botMiss) {
      if (b.offensive) this.stats.attacks++
      if (b.key === 'u') this.stats.short++
      const where = this.f.defense?.space
      const reason = where === '空当' ? '打穿空当' : where === '追身' ? '追身得分' : '对手未接到'
      this.finish(0, b.key === 'u' ? '放短得分' : b.label + ' · ' + reason)
      return
    }
    if (this.f.defense) {
      const answer = this.f.plan.ball
      this.rhythm = Math.max(this.rhythm, answer.lob ? 32 : 58)
      this.feedback = answer.lob ? '放高球救险' : answer.label
      this.computer()
      return
    }
    if (b.offensive) {
      const lv = this.d.skills[['i', 'b'].includes(b.key) ? 4 : 3]
      const risk = b.danger
        ? 0.25 + 0.052 * diff + (b.zone === 2 ? 0.1 : 0) - lv * 0.044 - (b.key === 'v' && lv >= 2 ? 0.12 : 0)
        : b.hard
          ? 0.09
          : 0
      // A legal bounce is final. Risky attacks give the rival a playable counter.
      if (
        this.aiStamina > 0 &&
        this.rhythm > 0 &&
        (this.repeat > 0 || this.rand() < risk + (1 - b.quality) * 0.36)
      ) {
        this.feedback = '强攻被反击'
        this.computer(false, false, true)
        return
      }
      const lethal = b.shortHit ? 0.7 : 0.1
      if (
        this.rand() <
        lethal +
          (b.speed - 70) / 185 +
          lv * 0.045 +
          side * 0.08 +
          fatigue * 0.17 -
          diff * 0.067 +
          (100 - this.rhythm) * 0.0015
      ) {
        this.stats.attacks++
        this.finish(0, b.label + '得分')
        return
      }
    }
    if (
      b.key === 'u' &&
      this.botStartZ > 0.6 &&
      this.rand() < 0.08 + fatigue * 0.27 + (length ? 0.13 : 0) - diff * 0.035
    ) {
      this.stats.short++
      this.finish(0, '放短得分')
      return
    }
    if (this.rhythm <= 0 || this.aiStamina <= 0 || this.rand() < (100 - this.rhythm) * 0.00072) {
      this.stats.tricks++
      if (this.aiStamina <= 0 || this.rand() < 0.18) {
        const fault = b.spin < -1800 ? 'net' : 'long'
        const missed = this.f.plan ? { ...this.f.plan.ball } : aiFeed('爆冲')
        missed.fault = fault
        missed.arc = fault === 'net' ? 0.1 : 0.56
        this.launch(1, missed, this.x > 0 ? -0.64 : 0.64)
        return
      }
      this.rhythm = 0
      this.computer(false, true)
      return
    }
    this.computer(false, false, punish)
  }
  computer(serving = false, chance = false, punish = false) {
    const live = !this.practice && !this.tutorial && !this.coaching
    if (live && serving) return rivalServe(this)
    if (chance) {
      this.stunned = true
      this.feedback = '对手误判！'
      this.feedbackEnd = this.time + 1.1
      const popup = aiFeed('机会球')
      // A mistimed block off the wide ball drifts back towards the middle.
      // Preserve a forehand opportunity without feeding the exact same spot.
      popup.depth = 0.56 + this.rand() * 0.2
      const x = clamp(0.28 + this.botX * 0.14 + (this.rand() - 0.5) * 0.3, 0.08, 0.54)
      this.launch(1, popup, x)
      return
    }
    if (live && this.f?.plan) {
      const { ball, target } = this.f.plan
      const quality = 0.78 + 0.04 * this.diff + 0.001 * this.aiStamina
      spinContact(ball, this.f.ball, quality, this.ai === 2 || this.ai === 5 ? 0.45 : 0.84)
      this.stunned = false
      if (punish) {
        ball.punish = true
        if (['punch', 'drive', 'smash', 'flick'].includes(ball.stroke)) {
          ball.speed += 3 + this.diff
          ball.rush = this.repeat >= 2
        }
      }
      if (!this.feedback || punish) this.feedback = ball.label
      this.feedbackEnd = this.time + 0.85
      this.launch(1, ball, target + ball.drift)
      return
    }
    // Keep drills, lessons and the machine independent of match tactics.
    const coin = this.rand()
    let type
    if (this.practice)
      type =
        [this.trials % 2 ? '爆冲' : '短球', '短球', '高吊', '爆冲', coin < 0.5 ? '平击' : '高吊'][
          this.drill
        ] || feeds[this.cfg.feed || 0]
    if (this.tutorial) type = lessons[this.lesson][0]
    if (this.coaching) type = techniques[this.course].feed
    const b = aiFeed(type)
    let x = b.body ? this.x * 0.9 : (this.rand() - 0.5) * (1.46 + this.diff * 0.1)
    if (this.tutorial) x = lessons[this.lesson][2]
    if (this.coaching) x = techniques[this.course].x + [0, 0.04, -0.05][this.success]
    if (this.drill === 3) x = this.trials % 2 ? 0.94 : -0.94
    if (this.cfg.mode === 'lab' && !b.body) x = [-0.68, 0.68, 0][this.trials % 3]
    if (this.rallyDrill) {
      // Repeat to the forehand lane so the player can feel the acceleration
      // without chasing random placements. A cut breaks the attack sequence.
      b.stroke = 'drive'
      x = 0.16
    } else if (type === '侧旋') {
      x = 0
      if (this.trials % 2) b.side *= -1
    }
    this.lastFeed = type
    this.launch(1, b, x)
  }
  crowdReaction(winner) {
    if (this.practice || this.coaching || this.tutorial) return null
    // Judge the score before the point. A saved match point matters as
    // much as a converted one, including when the game goes to deuce.
    const leader = this.gamePoint
    const matchPoint = leader >= 0 && this.sets[leader] === this.need - 1
    const finish =
      winner === 0
        ? this.last?.chanceHit || this.last?.shortHit || this.last?.key === 'u'
        : this.f?.ball.overhead || this.f?.ball.punish
    if (matchPoint || this.rally >= 14) return 'roar'
    if (leader >= 0 || this.rally >= 9 || (finish && (this.rescue || this.rally >= 5))) return 'cheer'
    if (finish || this.rescue || this.rally >= 6) return 'clap'
    return null
  }
  finish(winner, reason) {
    this.phase = 'point'
    this.pointer = null
    this.hop = null
    this.hopArmUntil = 0
    this.footwork[0].air = this.footwork[0].landing = 0
    this.timer = this.practice || this.coaching ? 0.85 : 1.35
    this.reason = reason
    this.winner = winner
    this.applause = this.crowdReaction(winner)
    if (this.applause) this.emit('crowd', this.applause)
    if (this.practice || this.coaching) {
      this.trials++
      this.success += winner === 0 ? 1 : 0
      if (this.coaching && this.success >= courseGoal) {
        this.phase = 'over'
        this.emit('end', true)
        return
      }
      if (this.drill >= 0 && this.trials >= 8) {
        this.phase = 'over'
        this.emit('end', this.success >= 5)
        return
      }
    } else {
      if (!winner) {
        if (reason === '放短得分') this.dropCount++
        if (reason === '对手拉球下网' && this.last?.type === '长胶') this.netCount++
        const badge = [
          this.dropCount >= 3,
          this.netCount >= 5,
          this.rally >= 15 && this.last?.zone === 2 && this.last?.offensive,
        ]
        badge.forEach((yes, i) => {
          if (yes && !this.badges.includes(i)) this.badges.push(i)
        })
      }
      this.points[winner]++
      if (this.points[winner] >= 11 && Math.abs(this.points[0] - this.points[1]) >= 2) {
        this.sets[winner]++
        this.history.push(this.points.join(' : '))
        if (this.sets[winner] === this.need) {
          this.phase = 'over'
          this.emit('end', winner === 0)
          return
        }
        this.reason = '本局 ' + this.history.at(-1) + ' · ' + reason
        this.dropCount = 0
        this.netCount = 0
        this.points = [0, 0]
        this.elapsed = 0
        this.expStart = 0
        this.timer = 2.3
      }
      if (!this.exp && this.ai === 5 && this.elapsed >= 90 && this.total < 18) {
        this.exp = true
        this.expStart = this.total
        this.reason += ' · 进入轮换发球'
      }
    }
    this.emit('point', winner)
  }
}
