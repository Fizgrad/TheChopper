'use strict'
let c
const canvas = document.querySelector('#court')
c = canvas.getContext('2d')
const venues = ['assets/court.webp', 'assets/gym.webp', 'assets/arena.webp'].map((file) => {
  const img = new Image()
  img.fetchPriority = 'low'
  img.src = file
  return img
})
function path(d, fill, line = ink, w = 2.6) {
  const p = new Path2D(d)
  if (fill) {
    c.fillStyle = fill
    c.fill(p)
  }
  if (line) {
    c.lineWidth = w
    c.strokeStyle = line
    c.stroke(p)
  }
}
function line(a, b, color, w = 2) {
  c.beginPath()
  c.moveTo(...a)
  c.lineTo(...b)
  c.lineWidth = w
  c.strokeStyle = color
  c.stroke()
}
function oval(x, y, w, h, fill, border = null, lw = 2.5) {
  c.beginPath()
  c.ellipse(x, y, w, h, 0, 0, Math.PI * 2)
  if (fill) {
    c.fillStyle = fill
    c.fill()
  }
  if (border) {
    c.strokeStyle = border
    c.lineWidth = lw
    c.stroke()
  }
}
function rect(x, y, w, h, r, fill, border = null, lw = 2) {
  c.beginPath()
  c.roundRect(x, y, w, h, r)
  if (fill) {
    c.fillStyle = fill
    c.fill()
  }
  if (border) {
    c.strokeStyle = border
    c.lineWidth = lw
    c.stroke()
  }
}
function label(txt, x, y, size, color = 'white', stroke = ink, font = 'sans-serif') {
  c.font = '900 ' + size + 'px ' + font
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  if (stroke) {
    c.strokeStyle = stroke
    c.lineWidth = size * 0.2
    c.strokeText(txt, x, y)
  }
  c.fillStyle = color
  c.fillText(txt, x, y)
}
function grad(y, y2, ...colors) {
  const g = c.createLinearGradient(0, y, 0, y2)
  colors.forEach((s, i) => g.addColorStop(i / (colors.length - 1), s))
  return g
}
function racket(x, y, angle, flip, edge) {
  c.save()
  c.translate(x, y)
  c.rotate(angle)
  rect(-5, -18, 10, 30, 3, '#ffc367', ink, 2.5)
  rect(-4, -14, 3, 24, 1, '#c47639')
  oval(0, -32, 19, 22, '#ffcc78', ink, 3)
  oval(
    -1,
    -34,
    18,
    20,
    flip ? grad(-50, -15, '#425677', '#132042') : grad(-52, -20, '#ff5461', '#d31132'),
    ink,
    2,
  )
  if (edge) oval(-1, -34, 17, 19, null, '#ffdf30', 2)
  if (edge !== undefined && data.sticker >= 0)
    label('★', 0, -33, 21, ['#5ffaff', '#ffad24', '#df8aff'][data.sticker], '#fff')
  path('M-15 -36Q-12 -53 3 -50Q-10 -45 -15 -36', '#ffffff73', null)
  c.restore()
}
function player(t, front, id, move, swing, flip, exhaust, hand, edge) {
  const color = front ? rivals[id][3] : '#ed3240',
    hair = front ? rivals[id][4] : '#19233e'
  const step = move ? Math.sin(t * 22) : 0
  const bob = 2 * Math.sin(t * 5) + Math.abs(step) * 3
  const skin = '#ffcd9e',
    shadow = '#ef9268'
  const swingAmt = swing ? Math.sin(swing.t * Math.PI) : 0
  const lift = bob + swingAmt * 5
  const lean = step * 0.055 + (swing?.back ? 1 : -1) * swingAmt * 0.14
  c.save()
  oval(0, swing?.air || 0, 68, 12, '#64364c42')
  for (const s of [-1, 1]) {
    c.save()
    c.scale(s, 1)
    c.translate(step * s * 8, -Math.max(0, step * s) * 10)
    path('M10 -50L16 -20L33 -12L37 -41Z', skin)
    path('M16 -30L33 -27L35 -11L18 -16Z', 'white')
    line([18, -26], [32, -23], color, 3)
    path('M14 -13Q14 -20 22 -18L32 -21Q39 -14 47 -13Q53 -11 50 -3Q43 2 16 -3Z', '#f6fbff')
    path('M16 -7Q30 -3 49 -8L49 -3Q34 1 16 -3Z', color, ink, 1.7)
    path('M23 -14L33 -9L41 -13L33 -12Z', color, null)
    c.restore()
  }
  c.translate(0, lift)
  path('M-26 -65L27 -65L39 -35L8 -32L0 -41L-8 -32L-39 -35Z', '#1d3259')
  line([-29, -54], [-34, -38], '#fff', 3)
  line([29, -54], [34, -38], '#fff', 3)
  c.rotate(lean)
  for (let s of [-1, 1]) {
    if ((front ? -1 : 1) === s) continue
    c.save()
    c.scale(s, 1)
    path('M26 -84L50 -63L62 -71L70 -58Q48 -35 23 -62Z', skin)
    oval(64, -65, 10, 11, skin, ink)
    path('M23 -91L46 -76L35 -57L17 -65Z', color)
    line([38, -77], [31, -64], '#fff', 4)
    c.restore()
  }
  path('M-25 -93Q-40 -82 -31 -55L-34 -48Q0 -41 34 -48L31 -55Q40 -82 25 -93Z', color)
  path('M-31 -81L-14 -50L-27 -52L-31 -58M25 -85L29 -58L9 -51', '#1313374d', null)
  path('M-31 -62L-8 -53L-30 -56M30 -71L9 -54L31 -63', '#ffdd62', null)
  if (!front) label('7', 0, -66, 29, 'white', null, 'Title')
  else path('M-17 -89L0 -74L16 -89M-10 -82L0 -61L11 -83', '#fff8cd', null)
  c.save()
  c.translate(0, -124)
  c.rotate(Math.sin(t * 4) * 0.025)
  if (front && (id === 1 || id === 4)) {
    oval(40, -34, 20, 26, hair, ink)
    path('M42 -39Q71 -52 68 4L58 -3L57 18Q42 2 42 -39Z', hair)
  }
  oval(0, -3, 50, 49, hair, ink, 3.5)
  if (front) {
    for (let s of [-1, 1]) oval(s * 43, 11, 9, 11, skin, ink)
    oval(0, 6, 43, 39, skin, ink)
    for (let s of [-1, 1]) {
      c.save()
      c.scale(s, 1)
      oval(30, 24, 8, 4, '#fa957b')
      if (t % 4.5 > 0.14) {
        oval(19, 11, 10, 13, 'white')
        oval(17, 10, 7.8, 12, '#251d33')
        oval(17, 15, 5, 5, '#854a38')
        oval(15, 6, 3.3, 4, 'white')
        path('M8 5Q18 -1 31 0L29 4Q20 1 8 9', '#171929', null)
      } else line([10, 12], [28, 10], ink, 3)
      line([9, 0], [28, -8], ink, 3.4)
      c.restore()
    }
    path(exhaust ? 'M-6 32Q0 17 6 32Z' : 'M-6 29Q0 33 7 27', exhaust ? '#ac3741' : null, ink, 2.3)
  }
  const spikes =
    'M-42 10L-58 -9L-47 -10L-61 -34L-42 -29L-46 -51L-25 -45L-12 -63L-4 -48Q11 -64 35 -59L24 -50L53 -47L43 -34L60 -25L48 -17L54 -2L41 10'
  path(
    spikes +
      (front
        ? 'L35 -13Q27 -5 9 -6L20 -19Q5 -9 -15 -4L-13 -16L-35 0L-36 -9Z'
        : 'L42 17L31 13L28 29L19 24L10 36L3 29L-7 36L-15 27L-25 32L-31 21L-39 22Z'),
    hair,
    ink,
    3,
  )
  path(
    'M-43 -31L-26 -26L-34 -43L-15 -32L-10 -46L-3 -35L19 -50L14 -40L40 -42L24 -31L24 -35L4 -25L3 -31L-16 -24L-15 -28L-27 -22Z',
    '#ffffff35',
    null,
  )
  path('M-45 -12Q0 -26 45 -12L46 -3Q0 -14 -46 -2Z', color, ink, 2)
  path('M-44 -9Q0 -22 37 -11Q-6 -16 -44 -7', '#ffffff75', null)
  if (!front) {
    path(
      'M-41 -5L-32 6L-20 13L-24 5L-4 19L-4 11L13 18L26 7L27 13L41 3L36 21L31 17L27 26L19 21L10 31L5 25L-10 33L-23 22L-28 27L-31 17L-35 20Z',
      '#0d1630',
      null,
    )
    const flutter = 8 * Math.sin(t * 7)
    path(
      `M-34 -8Q-57 -4 -73 ${10 + flutter}L-98 ${7 + flutter}Q-87 ${30 + flutter} -66 20L-41 4Q-55 29 -79 ${35 + flutter}L-64 ${42 + flutter}Q-38 27 -34 -8Z`,
      color,
      ink,
      2,
    )
    oval(-36, -3, 10, 8, color, ink)
    oval(45, 11, 7, 10, skin, ink)
  }
  if (front && id === 2) {
    for (const s of [-1, 1]) rect(s * 19 - 13, 1, 26, 21, 6, '#b5f4ff33', ink, 3)
    line([-6, 9], [6, 9], ink, 3)
  }
  if (front && id === 3) path('M11 -43L14 -24L21 -33L24 -17L37 -42L25 -35L28 -46Z', '#ffc543', null)
  if (front && id === 4)
    for (let j = 0; j < 5; j++)
      oval(36 + Math.sin(j * 1.257) * 6, -17 + Math.cos(j * 1.257) * 6, 4, 4, 'white')
  if (front && id === 5) path('M-22 -54L-8 -34L5 -39L-2 -30L-11 -26Z', '#dceaff', null)
  if (exhaust) path('M48 -8Q30 17 47 17Q60 16 48 -8', '#83dfff', '#fff', 2)
  c.restore()
  // Arm follows the ball on contact and finishes across the body.
  const s = front ? -1 : 1
  let hx = s * 57,
    hy = -65,
    a = s * 0.86
  if (swing) {
    const f = Math.min(1, swing.t * 1.6),
      w = swing.weight
    const cut = !swing.attack
    const side = swing.back ? -1 : 1
    // Invert the torso animation before aiming the paddle center at the ball.
    const x = swing.dx * Math.cos(lean) + (swing.dy - lift) * Math.sin(lean)
    const y = (swing.dy - lift) * Math.cos(lean) - swing.dx * Math.sin(lean)
    const angle = Math.atan2(x - s * 26, -y - 82)
    a = mix(a, angle + side * s * (cut ? 1 : -1) * f, w)
    hx = mix(hx, x - Math.sin(a) * 32 - side * s * f * 44, w)
    hy = mix(hy, y + Math.cos(a) * 32 + (cut ? 38 : -42) * f, w)
  }
  // Bound the arm's reach during recovery, including a sprint after a wide save.
  const reach = Math.hypot(hx - 26 * s, hy + 82)
  if (reach > 88) {
    hx = 26 * s + ((hx - 26 * s) * 88) / reach
    hy = -82 + ((hy + 82) * 88) / reach
  }
  const elbow = [(hx + s * 29) / 2 + s * 9, (hy - 78) / 2 + 12]
  for (let [col, w] of [
    [ink, 20],
    [skin, 15],
  ]) {
    line([s * 26, -82], elbow, col, w)
    line(elbow, [hx, hy], col, w)
  }
  line([s * 26, -82], elbow, ink, 23)
  line([s * 26, -82], elbow, color, 18)
  line(
    [mix(elbow[0], hx, 0.63), mix(elbow[1], hy, 0.63)],
    [mix(elbow[0], hx, 0.76), mix(elbow[1], hy, 0.76)],
    '#fff',
    17,
  )
  if (hand && !swing) a += hand * Math.PI * 2
  racket(hx, hy, a, flip, edge)
  oval(hx, hy, 10, 10, skin, ink)
  c.restore()
}
function machine() {
  oval(0, 0, 67, 13, '#3c2f4644')
  rect(-36, -89, 72, 85, 10, '#2861a0', ink, 4)
  rect(-53, -123, 106, 83, 16, '#edfaff', ink, 4)
  for (let i = 0; i < 6; i++) oval(i * 15 - 38, -135 - (i % 2) * 5, 12, 12, '#fff', ink)
  path('M-57 -147H57L43 -116H-43Z', '#89ccff99', ink, 4)
  oval(0, -80, 32, 32, '#4f94cf', ink, 3)
  oval(0, -80, 21, 21, ink)
  oval(41, -105, 5, 5, '#26df88', ink, 1)
}
function surface(x, z, y = 0) {
  const scale = 1 / (1 - z * 0.21)
  return [640 + x * 239 * scale, 341 + z * 119 * scale - y * 125 * scale]
}
function table() {
  const [xl, yb] = surface(-1, 1),
    [xr] = surface(1, 1),
    [fl, yt] = surface(-1, -1),
    [fr] = surface(1, -1)
  path(
    `M${fl - 10} ${yt + 69}L${fr} ${yt + 68}L${xr + 42} ${yb + 122}L${xl + 25} ${yb + 128}Z`,
    '#5533514f',
    null,
  )
  for (let s of [-1, 1]) {
    const x = 640 + 248 * s
    line([x, yb], [x, yb + 103], ink, 17)
    line([x - 3, yb], [x - 3, yb + 97], '#5177a6', 5)
    line([x, yb + 85], [640 + s * 141, yb + 10], ink, 9)
    oval(x, yb + 107, 12, 11, ink)
    oval(x, yb + 107, 5, 5, '#91afd1')
  }
  rect(xl - 2, yb - 3, xr - xl + 4, 24, 3, '#123968', ink, 4)
  label('TheChopper', 640, yb + 10, 13, '#bcd4ef', null, 'Title')
  for (const s of [-1, 1]) line([640 + 207 * s, yb + 9], [640 + 291 * s, yb + 9], '#44c7ff', 4)
  const d = `M${fl} ${yt}H${fr}L${xr} ${yb}H${xl}Z`
  path(d, grad(yt, yb, '#1561b4', '#168ee0', '#186ec6'), ink, 10)
  path(d, null, '#f6ffff', 5)
  line([640, yt], [640, yb], '#fff', 2.5)
  line([xl + 4, yb - 5], [xr - 4, yb - 5], '#60c9ff', 2)
  path(`M${fl + 10} ${yt + 4}L${fl + 88} ${yt + 4}L${xl + 38} ${yb - 6}H${xl + 7}Z`, '#ffffff0d', null)
}
function net() {
  path('M397 341H884L892 354H391Z', '#061e5f55', null)
  rect(382, 301, 516, 40, 1, '#092750ca', ink)
  for (let x = 383; x < 899; x += 6) line([x, 301], [x, 340], '#aecafa94', 0.8)
  for (let y = 304; y < 341; y += 5) line([382, y], [898, y], '#b4ddff82', 0.8)
  line([382, 301], [898, 301], 'white', 4)
  for (let x of [381, 899]) {
    rect(x - 5, 295, 10, 58, 2, '#254575', ink)
    rect(x - 7, 296, 14, 6, 1, 'white')
  }
}
let viewport,
  fx = [],
  swings = {},
  shake = 0
function resize() {
  const w = innerWidth,
    h = innerHeight,
    dpr = Math.min(devicePixelRatio || 1, 2)
  canvas.width = w * dpr
  canvas.height = h * dpr
  const portrait = w / h <= 1.08
  viewport = { w, h, dpr, portrait }
}
// The three lanes, player, camera and drag input share one ground projection.
// The near stance is behind the front wheels (world y=609).
const footY = (depth) => 630 + 137 * depth
const laneWidth = (depth) => 312 + 62 * depth
const playerScale = (depth) => 1.08 + 0.16 * depth
function courtCamera(depth, motion) {
  const { w, h, portrait } = viewport
  const zoom = motion ? 0.8 - 0.08 * depth : 0.64
  const netY = h * (portrait ? 0.385 : 0.371)
  const widthCap = motion ? Infinity : w / (2 * (laneWidth(2) * courtLimit + playerScale(2) * 118))
  const sx = Math.min(
    widthCap,
    portrait ? Math.min(w / 797, h / 1100) * zoom : Math.min(w / 1120, h / 720) * zoom,
  )
  const sy = portrait ? Math.min((w / 797) * 1.46, h / 1070) * zoom : Math.min(sx * 1.18, (h / 720) * zoom)
  // Pan on narrow screens, reserving room for the player's paddle at both edges.
  const half = laneWidth(depth) * sx
  const spacing = motion ? Math.min(half, (w / 2 - 118 * playerScale(depth) * sx) / courtLimit) : half
  return { sx, sy, netY, half, spacing, feet: netY + sy * (footY(depth) - 341) }
}
function courtPoint(x, y) {
  const motion = game?.d.motion
  // Invert the camera's nonlinear depth curve rather than chasing a moving view.
  let a = 0,
    b = 2
  for (let i = 0; i < 14; i++) {
    const mid = (a + b) / 2
    if (courtCamera(mid, motion).feet < y) a = mid
    else b = mid
  }
  const z = (a + b) / 2
  return { x: clamp((x - viewport.w / 2) / courtCamera(z, motion).spacing, -courtLimit, courtLimit), z }
}
function sceneEvent(g, type, arg) {
  if (type === 'reset') {
    fx = []
    swings = {}
    shake = 0
  }
  if (type === 'shot') {
    const b = arg.ball,
      front = arg.dir === 1
    const xy = ballProjector(g)(arg.from.x, arg.from.z, arg.from.y)
    swings[front ? 1 : 0] = {
      start: g.time,
      point: arg.from,
      attack: b.offensive || (front && b.speed > 50),
      back: !!b.back,
    }
    if (b.chanceHit && g.d.motion) shake = g.time + 0.15
    if (!g.practice || !front)
      fx.push({ start: g.time, xy, big: b.chanceHit, hit: true, color: b.offensive ? '#ffb000' : '#caffff' })
    tone(b.offensive ? 530 : 840, 0.09, 0.12, 180, 'triangle')
    tone(1330, 0.045, 0.06, 680)
    if (b.chance) {
      tone(780, 0.12, 0.09, 1060, 'sine', 0.08)
      tone(1340, 0.23, 0.06, 1340, 'sine', 0.18)
    }
  }
  if (type === 'bounce') {
    const confirmed = g.phase === 'out' && arg.z < 0
    fx.push({ start: g.time, xy: surface(arg.x, arg.z), confirmed, color: confirmed ? '#7affc5' : '#fff' })
    tone(600, 0.07, 0.061, 350)
  }
  if (type === 'net') {
    fx.push({ start: g.time, xy: ballProjector(g)(arg.x, arg.z, arg.y), hit: true, color: '#ff9863' })
    tone(230, 0.1, 0.07, 105, 'triangle')
  }
  if (type === 'toss') tone(340, 0.24, 0.034, 880, 'triangle')
  if (type === 'flip') tone(380, 0.13, 0.08, 1250, 'triangle')
  if (type === 'point') {
    for (let i = 0; i < 3; i++)
      tone(arg === 0 ? [523, 660, 784][i] : [390, 330, 261][i], 0.24, 0.064, undefined, 'sine', i * 0.09)
  }
}
function actor(g, front) {
  const x = front ? 640 + g.botX * 210 : 640 + g.x * laneWidth(g.z)
  const y = front ? (viewport.portrait ? 269 : 304 - 12 * (g.d.motion ? g.z : 2)) - g.botZ * 16 : footY(g.z)
  const sc = front ? (0.84 - g.botZ * 0.03) * (viewport.portrait ? 1.18 : 1) : playerScale(g.z)
  const { sx, sy } = courtCamera(g.z, g.d.motion)
  const heightScale = (sc * sx) / sy
  let sw = swings[front ? 1 : 0]
  let t = sw ? (g.time - sw.start) / 0.38 : 10
  let weight = 1 - t * t
  let prep = 0
  if (!front && g.phase === 'in' && t >= 1) {
    const state = g.guide
    const left = (state.at - g.f.t) * g.f.duration
    if (!state.move && !state.late && left < 0.28 && (!state.only || state.key !== 'o')) {
      const a = clamp(1 - left / 0.28, 0, 1)
      t = 0
      weight = a * a * (3 - 2 * a)
      prep = g.queue ? clamp(left / 0.13, 0, 1) : 1
      sw = { point: state.point, back: state.point.x < g.x, attack: g.f.ball.chance || g.f.ball.depth < 0.44 }
    }
  }
  let swing = null,
    stepX = 0,
    stepY = 0
  if (t < 1) {
    const { x: bx, z, y: by } = sw.point
    const [u, v] = ballProjector(g)(bx, z, by)
    const dx = (u - x) / sc,
      dy = (v - y) / heightScale
    const shoulder = front ? -26 : 26
    // Close long reaches with a side step or jump instead of stretching the arm.
    const reach = Math.hypot(dx - shoulder, dy + 82)
    const step = weight * Math.max(0, 1 - 106 / Math.max(reach, 1))
    stepX = (dx - shoulder) * step
    stepY = (dy + 82) * step
    swing = {
      ...sw,
      t,
      weight,
      air: Math.max(0, -stepY),
      dx: dx - stepX + (sw.back ? -1 : 1) * 35 * prep,
      dy: dy - stepY + (sw.attack ? 1 : -1) * 28 * prep,
    }
  }
  c.save()
  c.translate(x + stepX * sc, y + stepY * heightScale)
  c.scale(sc, heightScale)
  if (front && g.practice) machine()
  else
    player(
      g.time,
      front,
      g.ai,
      front ? g.phase === 'out' : g.moving,
      swing,
      !front && g.flip,
      front ? g.aiStamina < 26 || g.stunned : g.stamina < 25,
      !front && g.time - g.lastFlip < 0.27 ? (g.time - g.lastFlip) / 0.27 : 0,
      front ? undefined : g.d.edge,
    )
  c.restore()
}
function targetRing(x, z, s, color, t) {
  const xy = surface(x, z)
  c.save()
  c.translate(...xy)
  c.scale(1, 0.39)
  oval(0, 0, s + Math.sin(t * 6) * 4, s + Math.sin(t * 6) * 4, color + '37', color, 4)
  oval(0, 0, s * 0.52, s * 0.52, null, color, 3)
  oval(0, 0, 5, 5, color)
  c.restore()
}
// The camera scales the ball with the court. Only the ball's own depth and
// screen format affect its world radius, never the player's stance.
function ballRadius(z) {
  return (14 + 2.5 * z) * (viewport.portrait ? 1.12 : 1)
}
function guideScale() {
  const { w, h, portrait } = viewport
  return portrait ? clamp(w / 545, 0.67, 1.25) : clamp(Math.min(w / 1100, h / 720), 0.62, 1.9)
}
// Preserve the full trajectory on narrow screens when the player and ball
// are at opposite edges. Table coordinates are unchanged inside the sidelines.
function ballProjector(g) {
  const { w, h, portrait } = viewport
  const { sx, sy, half, spacing, netY } = courtCamera(g.z ?? 1, g.d?.motion)
  const center = w / 2 + g.x * (spacing - half)
  const k = guideScale()
  const margin = Math.max(22 * k, (ballRadius(2.7) + 12) * sx + 4 * k)
  const left = 640 + (margin - center) / sx,
    right = 640 + (w - margin - center) / sx
  const bottom = 341 + ((portrait ? 0.775 : 0.89) * h - margin - netY) / sy
  const soften = (t, hi, width) =>
    t <= hi - width ? t : hi - width + width * Math.tanh((t - hi + width) / width)
  const leftWidth = clamp(surface(-1, 1)[0] - left, 1, 70)
  const rightWidth = clamp(right - surface(1, 1)[0], 1, 70)
  return (x, z, y = 0, shadow = false) => {
    const [u, v] = surface(x, z, y)
    const lift = shadow ? 0 : ((ballRadius(z) + 1) * sx) / sy
    const px = -soften(-soften(u, right, rightWidth), -left, leftWidth)
    return [px, soften(v - lift, bottom, 75)]
  }
}
function drawBall(g, f) {
  const project = ballProjector(g)
  let x,
    y,
    z,
    col = '#ffe338'
  if (!f) {
    const hold = g.server ? { x: g.botX - 0.22, z: -1.09, y: 0.54 } : servePoint(g)
    x = hold.x
    z = hold.z
    y = hold.y + 0.046 * Math.sin(g.time * 5)
    if (g.phase === 'toss') {
      const t = 1 - g.timer / 0.62
      y = hold.y + 4 * t * (1 - t) * 1.47
    }
  } else {
    const b = f.ball,
      t = f.t
    col = b.chance ? '#ffac16' : b.spin > 800 ? '#ff6539' : b.spin < -800 ? '#5ffaff' : '#fff5a0'
    if (f.dir < 0 && g.d.trail) col = ['', '#ff6afb', '#6bff9d'][g.d.trail]
    ;({ x, y, z } = position(f, t))
    if (!g.d.motion && g.drill !== 4) col = '#fff7ac'
    const len = b.offensive ? 17 : 10
    for (let i = len; i > 0; i--) {
      const a = position(f, Math.max(0, t - i * 0.009)),
        q = position(f, Math.max(0, t - (i - 1) * 0.009))
      c.globalAlpha = (1 - i / len) * 0.8
      line(project(a.x, a.z, a.y), project(q.x, q.z, q.y), col, 18 * (1 - i / len) + 1)
    }
    c.globalAlpha = 1
  }
  const [u, v] = project(x, z, y),
    r = ballRadius(z)
  if (y >= 0) oval(...project(x, z, 0, true), r + 3, r * 0.48, '#03296266')
  c.save()
  c.translate(u, v)
  const { sx, sy } = courtCamera(g.z ?? 1, g.d?.motion)
  c.scale(1, sx / sy)
  c.save()
  c.shadowColor = col
  c.shadowBlur = 13
  oval(0, 0, r + 1, r + 1, '#fff', ink, 2)
  c.restore()
  oval(0, 0, r, r, grad(-r, r, '#fff', '#fffcdf', col))
  if (f) {
    c.save()
    c.rotate(-Math.sign(f.ball.spin) * g.time * 9)
    if (Math.abs(f.ball.spin) > 800) {
      c.beginPath()
      c.arc(0, 0, r + 4, 0.15, 4.4)
      c.strokeStyle = col
      c.lineWidth = 3
      c.stroke()
      const s = Math.sign(f.ball.spin)
      if (s > 0) path(`M${r - 1} 8L${r + 4} -1L${r + 10} 8Z`, col, null)
      else path(`M${r - 1} 0L${r + 4} 9L${r + 10} 0Z`, col, null)
    }
    c.restore()
  }
  c.restore()
}
// The flat oval on the table marks a bounce. The upright reticle marks the
// actual ball center at contact, from the same sample used for reach and timing.
function guideLayout(g, s) {
  const { w, h, portrait } = viewport
  const { sx, sy, netY, spacing, half } = courtCamera(g.z, g.d.motion)
  const { x, y, z } = s.point
  const [u, v] = ballProjector(g)(x, z, y)
  const cx = w / 2 + g.x * (spacing - half) + (u - 640) * sx
  const cy = netY + (v - 341) * sy
  const k = guideScale()
  const radius = Math.max(18 * k, (ballRadius(z) + 12) * sx)
  const width = 198 * k
  const room = radius + width + 32 * k
  const playerX = w / 2 + g.x * spacing
  let side = g.f.land.x < 0 ? -1 : 1
  if ((side < 0 ? cx : w - cx) < room) side *= -1
  const px = clamp(cx + side * (radius + width / 2 + 24 * k), width / 2 + 6, w - width / 2 - 6)
  const clearance = Math.abs(px - playerX) - width / 2 - 60 * playerScale(g.z) * sx
  const offset = clamp(1 - clearance / (35 * k), 0, 1)
  const py = clamp(cy + (4 - 70 * offset) * k, h * 0.28, h * (portrait ? 0.72 : 0.88) - 30 * k)
  return { cx, cy, px, py, radius, side, k }
}
function guideText(g, s) {
  if (g.notice && (s.early || g.tutorial)) return g.notice
  if (s.move) return s.move[0]
  if (s.late) return '已错过'
  if (s.only) return s.key === 'i' ? '仅 I 爆挑' : '仅 O 救险'
  if (g.queue) return '已备 ' + shots[g.queue.key]
  if (g.tutorial && s.ready) {
    if (g.lesson === 1 && !g.twiddled) return 'F 倒板'
    return s.key.toUpperCase() + ' ' + shots[s.key]
  }
  if (g.drill === 4) return s.ready ? '判断旋转' : '看拖尾'
  if (g.drill === 3) return 'O 放高球'
  if (g.f.ball.chance) return s.ready ? 'L 反攻！' : '机会球'
  if (g.f.ball.depth < 0.44) return s.ready ? 'I 爆挑！' : '短球'
  return s.ready ? '击球！' : g.f.ball.label
}
function drawGuide(g, s, layout) {
  const { cx, cy, px, py, radius, side, k } = layout
  const color = s.late ? '#ff856f' : s.move || s.only ? '#ffcf51' : s.ready ? '#51ffb4' : '#fff'
  const r = radius / k
  c.save()
  c.setTransform(viewport.dpr, 0, 0, viewport.dpr, 0, 0)
  c.translate(cx, cy)
  c.scale(k, k)
  const dx = (px - cx) / k,
    dy = (py - cy) / k
  const edge = dx - side * 96
  line([side * (r + 3), 0], [edge, dy], ink, 5)
  line([side * (r + 3), 0], [edge, dy], color, 2.5)
  // High-contrast segmented sights stay clear of the ball and its spin arrow.
  if (s.early) {
    line([-5, 0], [5, 0], ink, 4)
    line([0, -5], [0, 5], ink, 4)
    line([-5, 0], [5, 0], color, 2)
    line([0, -5], [0, 5], color, 2)
  }
  c.save()
  for (let i = 0; i < 4; i++) {
    c.rotate(Math.PI / 2)
    for (const [width, stroke] of [
      [7, ink],
      [4, color],
    ]) {
      c.beginPath()
      c.arc(0, 0, r, -0.56, 0.56)
      c.lineWidth = width
      c.strokeStyle = stroke
      c.stroke()
    }
  }
  c.restore()
  c.translate(dx, dy)
  rect(-99, -26, 198, 55, 15, '#102b50f7', color, 2.7)
  label('回球点', -63, -6, 16, '#daebff', null)
  line([-30, -16], [-30, 4], '#8fb7db97', 2)
  const hint = guideText(g, s)
  label(hint, 34, -6, Math.min(21, 116 / hint.length), color, null)
  const x = (t) => -84 + 168 * clamp(t / s.end, 0, 1)
  rect(-84, 11, 168, 7, 3, '#49627e')
  rect(x(s.open), 11, x(s.close) - x(s.open), 7, 3, s.move || s.only ? '#ffcf51' : '#3de99f')
  line([x(s.at), 9], [x(s.at), 20], '#fff', 2)
  oval(x(g.f.t), 14.5, 6, 6, s.late ? '#ff704e' : '#fff', ink, 1.8)
  c.restore()
}
function renderGame(g) {
  const { w, h, dpr, portrait } = viewport
  c.setTransform(dpr, 0, 0, dpr, 0, 0)
  const bgWidth = Math.max(w, h * 1.778)
  const scenery = venues[g.cfg.venue || 0]
  c.fillStyle = '#fab39a'
  c.fillRect(0, 0, w, h)
  if (scenery.naturalWidth) c.drawImage(scenery, (w - bgWidth) / 2, -h * 0.1, bgWidth, h * 1.102)
  if (g.cfg.venue === 2 && g.d.motion) {
    for (let i = 0; i < 42; i++) {
      const a = Math.max(0, Math.sin(g.time * 3 + i * 7.4) - 0.8) * 4
      if (!a) continue
      const x = ((i * 0.618) % 1) * w,
        y = h * (0.14 + 0.108 * ((i * 0.173) % 1) - (portrait ? 0.08 : 0))
      c.globalAlpha = a
      oval(x, y, 2, 2, 'white')
      line([x - 6, y], [x + 6, y], 'white', 1)
      line([x, y - 5], [x, y + 5], 'white', 1)
    }
    c.globalAlpha = 1
  }
  c.save()
  const { sx, sy, netY, half, spacing } = courtCamera(g.z, g.d.motion)
  const origin = w / 2 + g.x * (spacing - half)
  const guide = g.phase === 'in' ? g.guide : null
  const layout = guide && guideLayout(g, guide)
  c.translate(origin, netY)
  c.scale(sx, sy)
  c.translate(-640, -341)
  if (g.time < shake) {
    const elapsed = g.time - shake + 0.15
    const strength = 5 * (1 - elapsed / 0.15)
    c.translate(Math.sin(elapsed * 267) * strength, Math.sin(elapsed * 233) * strength)
  }
  c.lineJoin = 'round'
  c.lineCap = 'round'
  for (const dir of [-1, 1]) {
    line(
      [640 + dir * laneWidth(0) * courtLimit, footY(0)],
      [640 + dir * laneWidth(2) * courtLimit, footY(2)],
      '#fffbe15c',
      2,
    )
  }
  for (let i = 0; i < 3; i++) {
    const y = footY(i),
      span = laneWidth(i) * courtLimit
    c.setLineDash([15, 12])
    line([640 - span, y], [640 + span, y], i === g.zone ? '#fffbe1cc' : '#fff6dc80', 2.6)
    c.setLineDash([])
    const tagX = 640 - span - ((50 / sx) * viewport.h) / 720
    const tagLeft = origin + (tagX - 640) * sx
    const tagY = netY + (y - 341) * sy
    if (
      !portrait &&
      tagLeft > h * 0.054 &&
      tagY < h * 0.879 &&
      (!layout ||
        Math.abs(tagLeft - layout.px) > 103 * layout.k + h * 0.044 ||
        Math.abs(tagY - layout.py) > 32 * layout.k + h * 0.02)
    ) {
      c.save()
      c.translate(tagX, y)
      c.scale(h / (720 * sx), h / (720 * sy))
      const active = i === g.zone
      rect(-31, -14, 62, 28, 14, active ? '#11294d' : '#793b355c')
      label(['近台', '中台', '远台'][i], 0, 0, 16, active ? '#ffdf41' : '#fff', null)
      c.restore()
    }
    for (const side of [-1, 1]) {
      const x = 640 + side * span
      line([x, y - 9], [x, y + 9], '#fffbe1cc', 3)
    }
  }
  oval(640 + g.x * laneWidth(g.z), footY(g.z), 81 * playerScale(g.z), 15, '#fff4a05e', '#fffcaf', 3)
  actor(g, true)
  table()
  if (g.phase === 'in' && g.feedback && g.feedbackEnd > g.time && !g.practice) {
    const sign = g.botX < 0 ? 1 : -1
    const x = 640 + g.botX * 210 + sign * 160
    const y = 190 - 13 * (g.time - swings[1].start)
    rect(x - 93, y - 20, 186, 40, 14, g.stunned ? '#be2942' : '#092750ed', 'white', 2)
    label(g.feedback, x, y, 21, '#fff49f', null)
  }
  if (g.drill === 1) targetRing(g.target, -0.86, 46, '#ffdc22', g.time)
  else if (g.aim && ['ready', 'toss', 'in'].includes(g.phase))
    targetRing(g.aim * 0.78, -0.8, 32, '#fff799', g.time)
  net()
  const f = g.f
  if (f && g.phase === 'in' && f.t < f.bounce + 0.09) targetRing(f.land.x, f.land.z, 30, '#9cffff', g.time)
  actor(g, false)
  if (guide) drawGuide(g, guide, layout)
  fx = fx.filter((e) => g.time - e.start < 0.34)
  for (const e of fx) {
    const t = (g.time - e.start) / 0.34
    c.save()
    c.translate(...e.xy)
    c.globalAlpha = 1 - t
    if (!e.hit) c.scale(1, 0.4)
    oval(0, 0, 10 + 42 * t, 10 + 42 * t, null, e.color, 5 - t * 4)
    if (e.confirmed) {
      c.scale(1, 2.5)
      c.translate(e.xy[0] < 640 ? 32 : -32, 14)
      for (const [color, width] of [
        [ink, 9],
        [e.color, 5],
      ]) {
        line([-10, -21], [-2, -13], color, width)
        line([-2, -13], [14, -31], color, width)
      }
    }
    if (e.hit && g.d.motion)
      for (let j = 0; j < 11; j++) {
        c.rotate((2 * Math.PI) / 11)
        const r = (e.big ? 120 : 68) * (t + 0.13) * (j % 3 ? 0.78 : 1)
        line([r * 0.63, 0], [r, 0], e.color, 5 - t * 4)
      }
    c.restore()
  }
  if (g.phase === 'fault') {
    const netBall = f.ball.fault === 'net'
    if (f.t >= (netBall ? netImpact : 0.8)) label(netBall ? '对手下网' : '对手出界', 640, 386, 24, '#ffdf40')
  } else if (g.phase === 'out') {
    label(
      (f.ball.twiddle ? '倒板 · ' : '') + f.ball.label,
      640,
      385,
      portrait ? 28 : 26,
      f.ball.offensive ? '#ffdf40' : 'white',
    )
    if (!f.ball.serving)
      label(f.ball.type + '  ' + f.ball.spin + ' RPM', 640, 414, portrait ? 20 : 17, '#dcffff')
  } else if (g.phase === 'toss') {
    label('高抛急长', 410, 382, 26, '#ffdc22')
  } else if (g.phase === 'ready' && g.drill === 2) {
    label(g.twiddled ? '已倒板' : 'F 倒板', 640, 230, 26, '#ffe94a')
  }
  // Stroke names and impact effects should never hide the ball in flight.
  if (g.phase !== 'point' && g.phase !== 'over') drawBall(g, f)
  c.restore()
}
