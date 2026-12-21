'use strict'
let c
const canvas = document.querySelector('#court')
c = canvas.getContext('2d')
const venues = ['assets/court.webp', 'assets/gym.webp', 'assets/arena.webp', 'assets/paris.webp'].map(
  (file) => {
    const img = new Image()
    img.fetchPriority = 'low'
    img.src = file
    return img
  },
)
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
function racket(x, y, angle, flip, edge, face = 1) {
  c.save()
  c.translate(x, y)
  c.rotate(angle)
  rect(-5, -18, 10, 30, 3, '#ffc367', ink, 2.5)
  rect(-4, -14, 3, 24, 1, '#c47639')
  // Keep the wooden edge visible when the blade turns nearly edge-on.
  c.save()
  c.scale(0.14 + 0.9 * face, 1)
  oval(0, -32, 19, 22, '#ffcc78', ink, 2.5)
  c.restore()
  c.scale(face, 1)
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
const skin = '#ffcd9e'
function drawLegs(p, color) {
  const [hx, hy] = p.hip
  for (const s of [-1, 1]) {
    const [fx, fy] = p.shoes[s > 0 ? 1 : 0]
    const thigh = [hx + s * 17, hy + 5]
    const knee = p.knees[s > 0 ? 1 : 0]
    const ankle = [fx, fy - 11]
    for (const [tint, w] of [
      [ink, 21],
      [skin, 16],
    ]) {
      line(thigh, knee, tint, w)
      line(knee, ankle, tint, w)
    }
    line(knee, ankle, '#fff', 16)
    line(knee, [mix(knee[0], fx, 0.25), mix(knee[1], fy - 11, 0.25)], color, 16)
    line(thigh, [mix(thigh[0], knee[0], 0.49), hy + 9], ink, 31)
    line(thigh, [mix(thigh[0], knee[0], 0.49), hy + 9], '#1d3259', 26)
    line([hx + s * 25, hy], [mix(thigh[0], knee[0], 0.45) + 8 * s, hy + 12], '#fff', 3)
    c.save()
    c.translate(fx, fy)
    c.rotate(p.ankles[s > 0 ? 1 : 0])
    c.scale(s, 1)
    c.rotate(clamp((hx * s - 5) * -0.011, -0.1, 0.24))
    path('M-12 -4L-12 -13Q-9 -18 0 -15L6 -17Q8 -12 19 -10Q25 -9 24 -3Q14 2 -12 -1Z', '#f6fbff')
    path('M-11 -6Q1 -3 24 -6L24 -2Q6 2 -11 -1Z', color, ink, 1.7)
    path('M-6 -13L4 -8L15 -11L5 -11L1 -14Z', color, null)
    c.restore()
  }
  c.save()
  c.translate(hx, hy)
  path('M-24 -10L23 -10L26 7L0 12L-26 7Z', '#1d3259', null)
  c.restore()
}
function drawShirt(p, front, color) {
  const [hx, hy] = p.hip
  const [cx, cy] = p.chest
  const width = 29 - Math.abs(p.turn) * 6
  c.save()
  c.translate(hx, hy)
  // Shear the shoulder line independently of the planted hips.
  c.transform(width / 29, p.slope / 30, (hx - cx) / 30, (hy - cy) / 30, 0, 0)
  path('M-24 -41Q-37 -32 -29 -7L-31 3Q0 11 31 3L29 -7Q37 -32 24 -41Z', color)
  path('M-31 -29L-14 2L-27 0L-31 -6M25 -33L29 -6L9 1', '#1313374d', null)
  path('M-31 -10L-8 -1L-30 -4M30 -19L9 -2L31 -11', '#ffdd62', null)
  c.translate((front ? 1 : -1) * p.turn * 10, 0)
  c.scale(1 - Math.abs(p.turn) * 0.24, 1)
  if (!front) label('7', 0, -13, 27, 'white', null, 'Title')
  else path('M-17 -37L0 -22L16 -37M-10 -30L0 -9L11 -31', '#fff8cd', null)
  c.restore()
}
function drawArm(shoulder, elbow, hand, color, bat, palm = 0) {
  const sleeve = [mix(shoulder[0], elbow[0], 0.74), mix(shoulder[1], elbow[1], 0.74)]
  for (const [tint, w] of [
    [ink, 20],
    [skin, 15],
  ]) {
    line(shoulder, elbow, tint, w)
    line(elbow, hand, tint, w)
  }
  line(shoulder, sleeve, ink, 25)
  line(shoulder, sleeve, color, 20)
  const dir = Math.atan2(elbow[1] - shoulder[1], elbow[0] - shoulder[0])
  const cuff = (s) => [sleeve[0] - Math.sin(dir) * s, sleeve[1] + Math.cos(dir) * s]
  line(cuff(-8), cuff(8), '#fff8cd', 3)
  if (bat) {
    const band = (k) => [mix(elbow[0], hand[0], k), mix(elbow[1], hand[1], k)]
    line(band(0.59), band(0.72), '#fff', 16)
    racket(...hand, bat.angle, bat.flip, bat.edge, bat.face)
  }
  oval(...hand, 10 + palm * 6, 10 - palm * 3, skin, ink)
  if (bat) {
    c.save()
    c.translate(...hand)
    c.rotate(bat.angle)
    path('M-6 -5Q-4 -12 1 -9L5 -6', skin, '#bd683e', 1.7)
    c.restore()
  }
}
function player(t, front, id, p, flip, exhaust, twiddle, edge, uniform) {
  const rival = id === rivals.length ? coach : rivals[id]
  const color = uniform?.[1] ?? (front ? rival[3] : '#ed3240')
  const hair = uniform?.[2] ?? (front ? rival[4] : '#19233e')
  const twist = Math.cos(twiddle * Math.PI)
  const backFace = p.cross > 0.5 ? !flip : flip
  const bat = {
    angle: p.angle,
    flip: twist > 0 ? !backFace : backFace,
    edge,
    face: Math.max(0.14, p.blade * Math.abs(twist * (1 - 0.76 * Math.sin(p.cross * Math.PI)))),
  }
  c.save()
  if (front) c.scale(-1, 1)
  c.translate(p.rootX, p.rootY)
  if (!front) oval(0, p.jump, 81, 14, '#fff4a05e', '#fffcaf', 2.5)
  oval(0, p.jump, 69, 12, '#64364c42')
  drawLegs(p, color)
  const freeArm = () => drawArm(p.freeShoulder, p.freeElbow, p.freeHand, color, null, p.palm)
  if (!front || p.palm < 0.5) freeArm()
  const playingArm = () => drawArm(p.shoulder, p.elbow, p.wrist, color, bat)
  // The playing arm passes in front of the chest on BOTH sides of the net.
  // From the rear it disappears behind the shirt and head, never over the 7.
  if (!front) playingArm()
  drawShirt(p, front, color)
  if (front && rival === coach) {
    c.save()
    c.translate(...p.chest)
    path('M-16 -6L2 21L16 -6', null, '#ffb71d', 3.2)
    path('M-6 19L8 19L9 24H4Q-2 33 -6 24Z', '#ffe653', ink, 1.7)
    c.restore()
  }
  drawHead(t, front, id, color, hair, exhaust, p)
  if (front && p.palm >= 0.5) freeArm()
  if (front) playingArm()
  c.restore()
}
function drawHead(t, front, id, color, hair, exhaust, p) {
  c.save()
  c.translate(...p.head)
  c.rotate(p.tilt)
  c.scale(0.94, 0.94)
  if (front) c.scale(-1, 1)
  if (front && (id === 1 || id === 4)) {
    oval(40, -34, 20, 26, hair, ink)
    path('M42 -39Q71 -52 68 4L58 -3L57 18Q42 2 42 -39Z', hair)
  }
  oval(0, -3, 50, 49, hair, ink, 3.5)
  if (front) {
    for (let s of [-1, 1]) oval(s * 43, 11, 9, 11, skin, ink)
    c.save()
    c.translate(-p.gaze * 5, 0)
    oval(0, 6, 43, 39, skin, ink)
    for (let s of [-1, 1]) {
      c.save()
      c.scale(s, 1)
      oval(30, 24, 8, 4, '#fa957b')
      if (p.set > 0.45 || t % 4.5 > 0.14) {
        oval(19, 11, 10, 13, 'white')
        const look = 17 - s * p.gaze * 2.2
        oval(look, 10 + p.look * 2.5, 7.8, 11.4, '#251d33')
        oval(look, 15 + p.look * 2.5, 5, 5, '#854a38')
        oval(look - 2, 6 + p.look * 2.5, 3.3, 4, 'white')
        path('M8 5Q18 -1 31 0L29 4Q20 1 8 9', '#171929', null)
      } else line([10, 12], [28, 10], ink, 3)
      line([9, 0], [28, -8], ink, 3.4)
      c.restore()
    }
    path(exhaust ? 'M-6 32Q0 17 6 32Z' : 'M-6 29Q0 33 7 27', exhaust ? '#ac3741' : null, ink, 2.3)
    c.restore()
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
  if (front && id === parisRival) {
    path('M-46 -27Q-32 -53 5 -54L-10 -34L19 -43L-6 -24L-15 -33L-30 -21Z', '#ae91ff', ink, 2)
    path('M-11 -20L6 -23L-1 -16L10 -16L-8 -3L-3 -12L-16 -12Z', '#ffdc5d', ink, 1.6)
  }
  if (!front) {
    path(
      'M-41 -5L-32 6L-20 13L-24 5L-4 19L-4 11L13 18L26 7L27 13L41 3L36 21L31 17L27 26L19 21L10 31L5 25L-10 33L-23 22L-28 27L-31 17L-35 20Z',
      '#0d1630',
      null,
    )
    c.save()
    c.translate(-21 + 39 * p.cross, 0)
    c.scale(1 - 2 * p.cross, 1)
    c.rotate(0.19 * p.turn - 0.24 * p.tilt + 0.05 * Math.sin(t * 6))
    c.translate(36, 0)
    const flutter = 6 * Math.sin(t * 7) + 10 * p.turn
    path(
      `M-34 -8Q-57 -4 -73 ${10 + flutter}L-98 ${7 + flutter}Q-87 ${30 + flutter} -66 20L-41 4Q-55 29 -79 ${35 + flutter}L-64 ${42 + flutter}Q-38 27 -34 -8Z`,
      color,
      ink,
      2,
    )
    oval(-36, -3, 10, 8, color, ink)
    c.restore()
    c.save()
    if (p.gaze < 0) c.scale(-1, 1)
    if (p.set > 0) {
      c.save()
      c.globalAlpha = Math.abs(p.gaze)
      path('M40 -2Q56 -5 52 14L55 18L50 20Q48 32 27 35L35 22L36 11Z', skin, ink, 2)
      oval(49, 10, 2.5, 6, ink)
      line([46, 1], [51, 4], ink, 2.5)
      c.restore()
    }
    c.restore()
    c.save()
    c.globalAlpha = 1 - p.cross
    oval(45 - 8 * p.set, 12, 7, 10, skin, ink)
    c.globalAlpha = p.cross
    oval(-45 + 8 * p.set, 12, 7, 10, skin, ink)
    c.restore()
  }
  if (front && id === rivals.length) {
    // Coach Zhou's silver hair, reading glasses and moustache.
    path(
      'M-46 -4L-51 -24Q-56 -50 -18 -51L-26 -62Q-11 -65 0 -57Q27 -67 48 -45L39 -45Q58 -30 44 -2L40 6L33 -20Q5 -33 -28 -21L-39 7Z',
      '#94aaba',
      ink,
      3,
    )
    path('M-45 -38Q-29 -54 -7 -48L-14 -56Q16 -50 27 -39Q7 -47 -29 -33L-18 -41Z', '#e2f6ff', null)
    path('M-41 -25Q-19 -8 19 -27Q-8 -5 -41 -18Z', '#56728b', null)
    c.save()
    c.translate(-p.gaze * 5, 0)
    for (const s of [-1, 1]) {
      oval(s * 20, 11, 15, 14, '#9adfff27', ink, 3.3)
      line([s * 20 - 8, 12], [s * 20, 3], '#ffffffab', 2.1)
    }
    line([-5, 10], [5, 10], ink, 3.2)
    path('M-17 30Q-9 20 0 24Q10 20 17 30Q7 33 0 29Q-6 33 -17 30Z', hair, ink, 1.5)
    c.restore()
  }
  if (front && id === 2) {
    c.save()
    c.translate(-p.gaze * 5, 0)
    for (const s of [-1, 1]) rect(s * 19 - 13, 1, 26, 21, 6, '#b5f4ff33', ink, 3)
    line([-6, 9], [6, 9], ink, 3)
    c.restore()
  }
  if (front && id === 3) path('M11 -43L14 -24L21 -33L24 -17L37 -42L25 -35L28 -46Z', '#ffc543', null)
  if (front && id === 4)
    for (let j = 0; j < 5; j++)
      oval(36 + Math.sin(j * 1.257) * 6, -17 + Math.cos(j * 1.257) * 6, 4, 4, 'white')
  if (front && id === 5) path('M-22 -54L-8 -34L5 -39L-2 -30L-11 -26Z', '#dceaff', null)
  if (exhaust) path('M48 -8Q30 17 47 17Q60 16 48 -8', '#83dfff', '#fff', 2)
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
  const scale = 1 / (1 - z * depthScale)
  return [640 + x * 239 * scale, 341 + z * tableLength * scale - y * 125 * scale]
}
function table() {
  const [xl, yb] = surface(-1, 1),
    [xr] = surface(1, 1),
    [fl, yt] = surface(-1, -1),
    [fr] = surface(1, -1)
  const rear = surface(0, -1, -0.75)[1],
    front = surface(0, 1, -0.75)[1]
  path(`M${fl} ${rear}H${fr}L${xr} ${front}H${xl}Z`, '#4223424f', null)
  for (let s of [-1, 1]) {
    const x = 640 + 248 * s
    oval(x, front, 22, 5, '#35173752')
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
  poses = [],
  leadIn = null,
  shake = 0
function resize() {
  const w = innerWidth,
    h = innerHeight,
    dpr = Math.min(devicePixelRatio || 1, 2)
  canvas.width = w * dpr
  canvas.height = h * dpr
  const portrait = w / h <= 1.08
  viewport = { w, h, dpr, portrait, fit: 1 }
  fitCourt()
}
// Measure only when the controls or viewport change. Use the same scale at
// all three distances so dragging along the ground stays invertible.
function fitCourt() {
  viewport.fit = 1
  const pads = document.querySelectorAll('#controls > div')
  if (!pads.length) return
  const limit = Math.min(...Array.from(pads, (pad) => pad.getBoundingClientRect().top))
  if (!limit) return
  const { netY, sy } = courtCamera(2, true)
  viewport.fit = clamp((limit - netY - 2) / (sy * (footY(2) - 341 + 16 * playerScale(2))), 0.6, 1)
}
// The three lanes, player, camera and drag input share one ground projection.
// The near stance is behind the front wheels (world y=609).
const footY = (depth) => 630 + 137 * depth
const laneWidth = (depth) => (374 * (footY(depth) - horizonY)) / (footY(1) - horizonY)
const playerScale = (depth) => 1.08 + 0.16 * depth
function courtCamera(depth, motion) {
  const { w, h, portrait } = viewport
  const zoom = (motion ? 0.8 - 0.08 * depth : 0.64) * viewport.fit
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
  const z = a === 0 ? 0 : b === 2 ? 2 : (a + b) / 2
  return { x: clamp((x - viewport.w / 2) / courtCamera(z, motion).spacing, -courtLimit, courtLimit), z }
}
function sceneEvent(g, type, arg) {
  if (type === 'reset') {
    fx = []
    swings = {}
    poses = []
    leadIn = null
    shake = 0
  }
  if (type === 'shot') {
    if (g.rally === 1) stopCrowd()
    const b = arg.ball,
      front = arg.dir === 1
    const xy = ballProjector(g)(arg.from.x, arg.from.z, arg.from.y)
    swings[front ? 1 : 0] = {
      start: g.time,
      ...strokeTarget(g, front, arg.from),
      kind: strokeStyle(b),
      action: strokeAction(b, g.duel && (front ? g.remoteFlip : g.flip)),
      back: !!b.back,
    }
    const delay = prepareStroke(g, front, swings[+front])
    if (b.chanceHit && g.d.motion) shake = g.time + 0.15
    if (!g.practice || !front) fx.push({ start: g.time, xy, big: b.chanceHit, hit: true, ...ballEffects(b) })
    racketSound(b, front, arg.from.x, delay)
  }
  if (type === 'bounce') {
    const confirmed = g.phase === 'out' && arg.z < 0
    fx.push({ start: g.time, xy: surface(arg.x, arg.z), confirmed, ...ballEffects(g.f.ball) })
    playImpact('table', {
      level: (arg.z < 0 ? 0.66 : 0.8) + Math.min(0.17, g.f.ball.speed / 450),
      pitch: 0.892 + g.f.ball.speed / 460 + Math.abs(arg.x) * 0.055,
      pan: arg.x * 0.39,
    })
  }
  if (type === 'net') {
    fx.push({ start: g.time, xy: ballProjector(g)(arg.x, arg.z, arg.y), hit: true, ...ballEffects(g.f.ball) })
    playImpact('net', { pan: arg.x * 0.32 })
  }
  if (type === 'toss') playImpact('toss')
  if (type === 'flip') playImpact('f', { pan: g.x * 0.3 })
  if (type === 'crowd' && !(g.replay && g.winner === 0)) playCrowd(arg)
  if (type === 'point' && !g.practice && !g.coaching && !(g.applause && g.d.crowd)) {
    for (let i = 0; i < 3; i++)
      tone(arg === 0 ? [523, 660, 784][i] : [390, 330, 261][i], 0.24, 0.064, undefined, 'sine', i * 0.09)
  }
}
// The camera can pan or zoom during a rally. Only the instant of impact
// needs a world-space target. Follow-through travels with the athlete.
function actorFrame(g, front) {
  const x = front ? 640 + g.botX * 210 : 640 + g.x * laneWidth(g.z)
  const y = front ? (viewport.portrait ? 269 : 304 - 12 * (g.d.motion ? g.z : 2)) - g.botZ * 16 : footY(g.z)
  const sc = front ? (0.84 - g.botZ * 0.03) * (viewport.portrait ? 1.18 : 1) : playerScale(g.z)
  const { sx, sy } = courtCamera(g.z, g.d.motion)
  return { x, y, sc, heightScale: (sc * sx) / sy }
}
function strokeTarget(g, front, point) {
  const { x, y, sc, heightScale } = actorFrame(g, front)
  const [u, v] = ballProjector(g)(point.x, point.z, point.y)
  const { sy, netY } = courtCamera(g.z, g.d.motion)
  const hud = 341 + (viewport.h * 0.135 - netY) / sy
  const minFeet = front ? Math.max(234, hud + heightScale * 182) : Math.min(550, 511 + 37 * heightScale)
  return {
    dx: ((u - x) / sc) * (front ? -1 : 1),
    dy: (v - y) / heightScale,
    advance: Math.max(0, (y - minFeet) / heightScale),
  }
}
function suggestedKey(g, s) {
  if (s.key && g.canUse(s.key)) return s.key === 'f' ? 'j' : s.key
  const preferred = s.point.x < g.x ? 'j' : 'l'
  const available = (k) => g.canUse(k) && !g.stanceIssue(k, s.point.x)
  if (g.f.ball.chance && available('x')) return 'x'
  if (g.f.ball.chance && available('l')) return 'l'
  if (g.f.ball.depth < 0.44 && available('i')) return 'i'
  if (available(preferred)) return preferred
  return g.actionKeys.find(
    (k) => shots[k] && k !== 'x' && (!tableKeys.includes(k) || g.zone === 0) && available(k),
  )
}
function strokeCue(g, front) {
  const last = swings[+front]
  if (last && g.time - last.start < 0.52) return { ...last, time: g.time - last.start }
  if (front && g.phase === 'out') {
    const f = g.f
    if (g.duel) {
      const at = f.intercept ?? g.rivalContactTime
      const point = position(f, at)
      if (Math.abs(point.x - g.botX) > 0.8) return null
      const back = point.x > g.botX
      return {
        ...strokeTarget(g, true, point),
        time: Math.min(0, (f.t - at) * f.duration),
        kind: back ? 'chop' : 'drive',
        back,
        waiting: true,
      }
    }
    // Aim the backswing relative to the final step. Otherwise the pose
    // solver can drag a still-running opponent across the court to the ball.
    const run = f.run
    const p = rivalProgress(run, f.duration)
    const atContact = {
      d: g.d,
      x: g.x,
      z: g.z,
      botX: mix(run.startX, run.x, p),
      botZ: mix(run.startZ, run.z, p),
    }
    return {
      ...strokeTarget(atContact, true, position(f, 1)),
      time: (f.t - 1) * f.duration,
      kind: rivalStyle(g),
      action: f.plan ? strokeAction(f.plan.ball) : '',
      back: f.botBack,
      waiting: !!f.botMiss,
    }
  }
  if (!front && g.phase === 'in') {
    const s = g.guide
    if (s.move || s.late) return null
    const key = suggestedKey(g, s)
    if (!key) return null
    const back = backhand(key, s.point.x < g.x)
    const { type } = rubber(g.d.kit, g.flip, back)
    return {
      ...strokeTarget(g, false, s.point),
      time: Math.min(0, (g.f.t - s.at) * g.f.duration),
      kind: plannedStroke(key, g.zone, type),
      action: strokeAction({ key, type, zone: g.zone }, g.flip),
      back,
      waiting: !g.queue,
    }
  }
  if ((g.phase === 'ready' || g.phase === 'toss') && g.server === +front && !g.tutorial) {
    const point = servePoint(g, front)
    return {
      ...strokeTarget(g, front, point),
      action: g.phase === 'toss' ? '3' : '',
      time: g.phase === 'toss' ? -g.timer : -0.16,
      kind: 'serve',
      toss: g.phase === 'toss' ? 1 - g.timer / 0.62 : 0,
    }
  }
  return null
}
// Input and scoring resolve immediately. Present a quick toss, or finish the
// last step of a sudden change of side before starting the outgoing flight.
function prepareStroke(g, front, stroke) {
  const last = poses[+front]
  // A remote stroke has already taken place. Never stall the receiver's
  // timing window to finish a speculative backswing on the other device.
  if (g.duel && stroke.kind !== 'serve') return 0
  if (!g.d.motion || !last || g.time - last.at > 0.09) return 0
  if (stroke.kind === 'serve' && last.name === 'ready') {
    leadIn = { elapsed: 0, duration: 0.24, front, stroke }
  } else if (last.receiving) {
    const target = athletePose(g.time, front, g.footwork[+front], { ...stroke, time: 0 })
    const step = Math.hypot(target.rootX - last.pose.rootX, target.rootY - last.pose.rootY)
    const arm = Math.hypot(target.wrist[0] - last.pose.wrist[0], target.wrist[1] - last.pose.wrist[1])
    if (step < 28 && arm < 23) return 0
    const duration = clamp(Math.max(step * 0.0008, arm * 0.00098), 0.042, 0.14)
    leadIn = { from: last.pose, stroke, target, elapsed: 0, duration, front }
  } else return 0
  return leadIn.duration / g.d.speed
}
function leadFrame(g, dt) {
  if (!leadIn) return null
  const { front, stroke, from, duration } = leadIn
  leadIn.elapsed += dt
  const k = leadIn.elapsed / duration
  if (k >= 1) {
    leadIn = null
    return null
  }
  if (stroke.kind === 'serve') {
    const cue = { ...stroke, time: Math.max(-0.34, (k - 1) * 0.37), toss: k }
    return { front, pose: athletePose(g.time, front, g.footwork[+front], cue), toss: k }
  }
  // Join the real swing a little before impact so a late pivot does not
  // straighten the racket path or come to a stop as the ball arrives.
  const cue = { ...stroke, time: (k - 1) * duration }
  const swing = athletePose(g.time, front, g.footwork[+front], cue)
  return { front, pose: k >= 0.8 ? swing : changeStance(from, swing, k / 0.8) }
}
function matchPose(g, front) {
  const index = +front
  const previous = poses[index]
  const cue = strokeCue(g, front)
  const receiving = g.phase === (front ? 'out' : 'in')
  const name = receiving ? cue?.kind + '/' + !!cue?.back + '/' + !!cue?.waiting : g.phase
  const flippedAt = front ? g.remoteFlipAt : g.lastFlip
  const twiddle = g.time - flippedAt < 0.2 ? (g.time - flippedAt) / 0.2 : 0
  const pose = athletePose(g.time, front, g.footwork[index], twiddle ? { ...cue, twiddle } : cue)
  let blend = previous?.blend
  if (previous?.name !== name) {
    blend = null
    if (previous?.receiving && (receiving || g.phase === 'point')) {
      const duration = clamp(-(cue?.time || 0), 0.11, 0.2)
      blend = { start: previous.at, from: previous.pose, duration }
    }
  }
  const phase = blend ? (g.time - blend.start) / blend.duration : 1
  const shown = phase < 1 ? changeStance(blend.from, pose, phase) : pose
  poses[index] = { at: g.time, name, receiving, pose: shown, blend: phase < 1 ? blend : null }
  return shown
}
function hopEffect(g, pose) {
  const { air, landing } = g.footwork[0]
  if (!air && !landing) return
  const h = g.hop
  c.save()
  c.translate(pose.rootX, pose.rootY)
  if (air) {
    const dx = (h.endX - h.x) * laneWidth(g.z)
    const dy = (h.endZ - h.z) * 137
    c.translate(0, -24)
    c.rotate(Math.atan2(dy, dx))
    c.scale(Math.min(1, Math.hypot(dx, dy) / 285), 1)
    c.globalAlpha = 0.8 * air
    path('M-38 -20L-144 -16L-38 -14Z M-50 -5L-181 0L-50 1Z M-35 9L-119 14L-35 14Z', '#fff9cd', null)
  } else {
    const t = (h.age - h.flight) / 0.21
    c.globalAlpha = 0.72 * landing
    for (const s of [-1, 1]) {
      oval(s * (53 + t * 37), -3 - t * 8, 11, 5, '#fff5cc')
      oval(s * (52 + t * 51), -8 - t * 15, 5, 3, '#fff5cc')
    }
  }
  c.restore()
}
function actor(g, front, override) {
  const { x, y, sc, heightScale } = actorFrame(g, front)
  c.save()
  c.translate(x, y)
  c.scale(sc, heightScale)
  if (front && g.practice) machine()
  else {
    const pose = override || matchPose(g, front)
    if (!front && g.d.motion && g.hop) hopEffect(g, pose)
    player(
      g.time,
      front,
      g.coaching || g.tutorial ? rivals.length : g.ai,
      pose,
      front ? !!g.remoteFlip : g.flip,
      front ? g.aiStamina < 26 || g.stunned : g.stamina < 25,
      Math.min(1, (g.time - ((front ? g.remoteFlipAt : g.lastFlip) ?? -1)) / 0.2),
      front ? undefined : g.d.edge,
      g.duel ? (front ? g.rivalColor : g.color) : undefined,
    )
  }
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
  const top = 341 + ((portrait ? 0.16 : 0.135) * h + margin - netY) / sy
  const bottom = 341 + ((portrait ? 0.775 : 0.89) * h - margin - netY) / sy
  const soften = (t, hi, width) =>
    t <= hi - width ? t : hi - width + width * Math.tanh((t - hi + width) / width)
  const leftWidth = clamp(surface(-1, 1)[0] - left, 1, 70)
  const rightWidth = clamp(right - surface(1, 1)[0], 1, 70)
  return (x, z, y = 0, shadow = false) => {
    const [u, v] = surface(x, z, y)
    const lift = shadow ? 0 : ((ballRadius(z) + 1) * sx) / sy
    const px = -soften(-soften(u, right, rightWidth), -left, leftWidth)
    // Leave the far-side racket and the apex of lobs below the scoreboard.
    // Ground positions and table bounces stay on the original projection.
    const py = shadow ? v : -soften(lift - v, -top, clamp(surface(0, -1)[1] - top - 20, 1, 53))
    return [px, soften(py, bottom, 75)]
  }
}
// Speed determines the wake, rotation determines the orbit. Neither changes
// the size of the ball, its shadow or the centre used by the contact guide.
function ballEffects(b) {
  const speed = 1 - (1 - clamp((b.speed - 12) / 208, 0, 1)) ** 2.65
  const spin = 1 - (1 - clamp((Math.hypot(b.spin, b.side * 1.25) - 360) / 10000, 0, 1)) ** 1.68
  const side = clamp(Math.abs(b.side) / 3600, 0, 1)
  const color = b.chance ? '#ffb225' : b.spin > 800 ? '#ff552c' : b.spin < -800 ? '#44edff' : '#ffe568'
  return { speed, spin, side, color }
}
// Draw a tapered ribbon following the actual sampled curve. Build the strip
// in screen proportions, even on a narrow phone with a steep court projection.
function drawWake(f, project, ratio, color, fx) {
  const { speed: power, spin } = fx
  const len = 7 + Math.round(power * 16 + spin * 8)
  const span = Math.min(f.t, 0.042 + 0.262 * power + 0.042 * spin)
  if (span <= 0) return
  const points = []
  for (let i = 0; i <= len; i++) {
    const p = position(f, f.t - span * (1 - i / len))
    const [x, y] = project(p.x, p.z, p.y)
    points.push({ x, y, radius: ballRadius(p.z) })
  }
  const head = points[len],
    tail = points[0]
  if (Math.hypot(head.x - tail.x, head.y - tail.y) < 3) return
  for (let i = 0; i <= len; i++) {
    const a = points[Math.max(0, i - 1)],
      b = points[Math.min(len, i + 1)]
    const dx = b.x - a.x,
      dy = (b.y - a.y) / ratio
    const scale = points[i].radius / Math.max(0.001, Math.hypot(dx, dy))
    points[i].nx = -dy * scale
    points[i].ny = dx * scale * ratio
  }
  c.save()
  const strip = (tint, width, alpha, offset = 0, end = len) => {
    const paint = c.createLinearGradient(tail.x, tail.y, head.x, head.y)
    paint.addColorStop(0, tint + '00')
    paint.addColorStop(0.6, tint + 'a0')
    paint.addColorStop(1, tint)
    c.fillStyle = paint
    c.globalAlpha = alpha
    c.beginPath()
    for (let j = 0; j <= 2 * end; j++) {
      const i = j <= end ? j : 2 * end - j
      const p = points[i],
        t = i / end
      const w = (j <= end ? 1 : -1) * width * t * (offset ? 4 * (1 - t) : 1)
      const d = w + offset * (1.25 - t * 0.54)
      c.lineTo(p.x + p.nx * d, p.y + p.ny * d)
    }
    c.closePath()
    c.fill()
  }
  strip(color, 0.72 + 0.95 * power, 0.2 + 0.21 * power)
  strip(color, 0.46 + 0.48 * power, 0.58 + 0.42 * power)
  strip('#ffffff', 0.12 + 0.23 * power, 0.54 + 0.42 * power)
  if (spin > 0.29) {
    // A corkscrew remains visible on slow, very spinny balls. Its pitch and
    // handedness follow the shot even when an unlocked trail colour is used.
    const phase = -Math.sign(f.ball.spin || f.ball.side) * f.t * f.duration * (6 + spin * 11)
    c.beginPath()
    for (let i = 0; i <= len; i++) {
      const p = points[i]
      const t = i / len
      const h = Math.sin(phase + t * (6 + spin * 6)) * (0.8 + 1.1 * spin) * (0.42 + t * 0.58)
      c.lineTo(p.x + h * p.nx, p.y + h * p.ny)
    }
    c.globalAlpha = Math.min(0.96, (spin - 0.29) * 1.96)
    c.strokeStyle = fx.color
    c.lineWidth = 3.2 + spin * 3.4
    c.stroke()
    c.strokeStyle = '#fffde9'
    c.lineWidth = 1 + spin
    c.stroke()
  }
  if (power > 0.5) {
    strip('#ffffff', 0.12, (power - 0.5) * 1.75, -1.26, len - 2)
    strip(color, 0.18, (power - 0.5) * 1.95, 1.26, len - 4)
  }
  c.restore()
}
function spinOrbit(f, r, fx) {
  const { spin, side, color } = fx
  if (spin < 0.055) return
  const time = f.t * f.duration
  const signedSide = f.mirror ? -f.ball.side : f.ball.side
  const turn = -Math.sign(f.ball.spin || signedSide)
  const angle = time * (5 + 12 * spin)
  const radius = r + 4 + 3 * spin
  c.save()
  c.lineCap = 'round'
  c.rotate(turn * angle)
  c.scale(1, turn)
  // A dark rim separates the coloured arc from a sunlit court or white lines.
  const sweep = 1.12 + spin * 2.65
  c.globalAlpha = Math.min(1, spin * 3.2)
  c.beginPath()
  c.arc(0, 0, radius, -sweep, 0)
  c.strokeStyle = '#102f54bd'
  c.lineWidth = 4.6 + 3.5 * spin
  c.stroke()
  c.strokeStyle = color
  c.lineWidth = 2.1 + 3.7 * spin
  c.stroke()
  c.beginPath()
  c.moveTo(radius - 5.4, -2)
  c.lineTo(radius + 5.4, -2)
  c.lineTo(radius, 6 + 4 * spin)
  c.closePath()
  c.fillStyle = color
  c.fill()
  if (spin > 0.45) {
    c.globalAlpha = (spin - 0.45) * 1.7
    c.beginPath()
    c.arc(0, 0, radius + 4, 0.6, 0.6 + 1.8 * spin)
    c.strokeStyle = '#ffffff'
    c.lineWidth = 1.6 + spin
    c.stroke()
  }
  c.restore()
  if (side < 0.23) return
  // A lateral brush also gets a tilted orbit, distinct from top/back spin.
  c.save()
  const sign = Math.sign(signedSide)
  c.rotate(sign * 0.38)
  c.globalAlpha = Math.min(1, side * 1.3)
  c.beginPath()
  c.ellipse(0, 0, r + 12, r * 0.62, 0, sign * angle, sign * angle + 4.1)
  c.strokeStyle = '#5e2aaf'
  c.lineWidth = 3.8 + 2 * side
  c.stroke()
  c.strokeStyle = '#dda6ff'
  c.lineWidth = 2 + 1.6 * side
  c.stroke()
  oval(Math.cos(angle) * (r + 12), sign * Math.sin(angle) * r * 0.62, 3.2, 3.2, '#ffffff')
  c.restore()
}
function drawBall(g, f, toss) {
  const project = ballProjector(g)
  const { sx, sy } = courtCamera(g.z ?? 1, g.d?.motion)
  const fx = f && ballEffects(f.ball)
  const motion = g.d?.motion || g.drill === 4
  let x,
    y,
    z,
    col = '#ffe338'
  if (!f) {
    const hold = servePoint(g, !!g.server)
    x = hold.x
    z = hold.z
    y = hold.y
    if (g.phase === 'toss') {
      const t = 1 - g.timer / 0.62
      y = hold.y + 4 * t * (1 - t) * 1.47
    }
  } else {
    col = fx.color
    const trail = f.dir < 0 && g.d.trail ? ['', '#ff6afb', '#6bff9d'][g.d.trail] : col
    ;({ x, y, z } = position(f, f.t))
    if (toss != null) y += 4 * toss * (1 - toss) * 0.46
    if (motion) drawWake(f, project, sx / sy, trail, fx)
  }
  const [u, v] = project(x, z, y),
    r = ballRadius(z)
  if (y >= 0) oval(...project(x, z, 0, true), r + 3, r * 0.48, '#03296266')
  c.save()
  c.translate(u, v)
  c.scale(1, sx / sy)
  c.save()
  c.shadowColor = col
  c.shadowBlur = fx && motion ? 7 + 10 * fx.speed + 11 * fx.spin : 5
  oval(0, 0, r + 1, r + 1, '#fff', ink, 2)
  c.restore()
  oval(0, 0, r, r, grad(-r, r, '#fff', '#fffcdf', col))
  if (fx && motion) spinOrbit(f, r, fx)
  c.restore()
}
// The flat oval on the table marks a bounce. The upright reticle marks the
// actual ball center at contact, from the same sample used for reach and timing.
function guideLayout(g, s) {
  const { w, h, portrait } = viewport
  const { sx, sy, netY, spacing, half } = courtCamera(g.z, g.d.motion)
  const { x, y, z } = s.point
  const project = ballProjector(g)
  const [u, v] = project(x, z, y)
  const cx = w / 2 + g.x * (spacing - half) + (u - 640) * sx
  const cy = netY + (v - 341) * sy
  const k = guideScale()
  const radius = Math.max(19 * k, (ballRadius(z) + 15) * sx)
  const width = 198 * k
  const room = radius + width + 32 * k
  const playerX = w / 2 + g.x * spacing
  let side = g.f.land.x < 0 ? -1 : 1
  if ((side < 0 ? cx : w - cx) < room) side *= -1
  let px = clamp(cx + side * (radius + width / 2 + 24 * k), width / 2 + 6, w - width / 2 - 6)
  const clearance = Math.abs(px - playerX) - width / 2 - 60 * playerScale(g.z) * sx
  const offset = clamp(1 - clearance / (35 * k), 0, 1)
  const py = clamp(cy + (4 - 70 * offset) * k, h * 0.28, h * (portrait ? 0.72 : 0.88) - 30 * k)
  // When a wide shot puts the cue on the inside, keep the readout clear of
  // the *whole* approaching arc. Using the current ball alone would make the
  // panel dodge back and forth as the ball moves.
  if (side * (cx - w / 2) < 0) {
    const origin = w / 2 + g.x * (spacing - half)
    for (let i = 0; i <= 12; i++) {
      const p = position(g.f, mix(g.f.bounce * 0.5, s.at, i / 12))
      const [u, v] = project(p.x, p.z, p.y)
      const bx = origin + (u - 640) * sx
      const by = netY + (v - 341) * sy
      const margin = (ballRadius(p.z) + 14) * sx
      const clear = Math.abs(by - py + 10 * k) - 40 * k - margin
      const shift = (width / 2 + margin - side * (px - bx)) * clamp(1 - clear / (32 * k), 0, 1)
      if (shift > 0) px += side * shift
    }
    px = clamp(px, width / 2 + 6, w - width / 2 - 6)
  }
  return { cx, cy, px, py, radius, side, k }
}
function guideText(g, s) {
  if (g.notice) return g.notice
  if (s.move && !g.lessonKey && g.drill < 0) {
    if (s.move === reachIssues.forehand && g.canUse('j')) return '← 左移或按 ' + keyLabel(g.d, 'j')
    if (s.move === reachIssues.backhand && g.canUse('l')) return '右移或按 ' + keyLabel(g.d, 'l') + ' →'
  }
  if (s.move) return s.move[0]
  if (s.late) return '已错过'
  if (s.only) return '仅 ' + keyLabel(g.d, s.key) + (s.key === 'i' ? ' 爆挑' : ' 救险')
  if (g.queue) return '已备 ' + techniques[g.queue.key].short
  if (g.lessonKey && (s.ready || g.lessonKey === 'f'))
    return keyLabel(g.d, g.lessonKey) + ' ' + techniques[g.lessonKey].name
  if (g.drill === 4) return s.ready ? '判断旋转' : '看拖尾'
  if (g.drill === 3) return keyLabel(g.d, 'o') + ' 放高球'
  if (g.drill === 1) return keyLabel(g.d, 'i') + ' 反手爆挑'
  if (s.ready) {
    const key = suggestedKey(g, s)
    if (key) return keyLabel(g.d, key) + ' ' + techniques[key].short
    return g.actionKeys.some((k) => shots[k]) ? '调整站位' : '请启用回球招式'
  }
  return g.f.ball.label
}
function spinHint(ball) {
  const side = Math.abs(ball.side) >= 1400
  if (ball.chance) return ['机会球', '#ffcd42']
  if (side && Math.abs(ball.spin) < 800) return ['侧旋', '#d7baff']
  if (Math.abs(ball.spin) < 800) return ['不转', '#fff3a8']
  const prefix = side ? '侧' : Math.abs(ball.spin) >= 4200 ? '强' : ''
  return ball.spin > 0 ? [prefix + '上旋', '#ff9069'] : [prefix + '下旋', '#65efff']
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
  if (g.drill !== 4 && !g.tutorial && !g.coaching) {
    const b = g.f.ball
    const [name, tint] = spinHint(b)
    rect(-89, -49, 178, 29, 11, '#0a2449f0')
    label(name, -45, -37, 17, tint, null)
    const note =
      b.drives >= 2 && Math.abs(b.spin) >= 800 ? (b.spin > 0 ? '落台前冲' : '落台减速') : b.speed + ' km/h'
    label(note, 36, -37, 16, '#ffffff', null)
  }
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
function renderGame(g, lead, replay) {
  const { w, h, dpr, portrait } = viewport
  c.setTransform(dpr, 0, 0, dpr, 0, 0)
  c.save()
  const { sx, sy, netY, half, spacing } = courtCamera(g.z, g.d.motion)
  const origin = w / 2 + g.x * (spacing - half)
  const guide = !replay && !lead && g.phase === 'in' ? g.guide : null
  const layout = guide && guideLayout(g, guide)
  if (replay && g.d.motion) {
    // Push in around the actual ball, keeping extreme angles in frame.
    const p = position(g.f, g.f.t)
    const [u, v] = ballProjector(g)(p.x, p.z, p.y)
    const x = origin + (u - 640) * sx
    const y = netY + (v - 341) * sy
    const zoom = 1.08 + 0.14 * easePose((replay.t + 0.19) / 1.1)
    c.translate(x, y)
    c.scale(zoom, zoom)
    c.translate(-x, -y)
  }
  c.translate(origin, netY)
  c.scale(sx, sy)
  c.translate(-640, -341)
  if (!replay && !lead && g.time < shake) {
    const elapsed = g.time - shake + 0.15
    const strength = 5 * (1 - elapsed / 0.15)
    c.translate(Math.sin(elapsed * 267) * strength, Math.sin(elapsed * 233) * strength)
  }
  c.lineJoin = 'round'
  c.lineCap = 'round'
  drawVenue(g, origin, sx, sy, netY)
  if (replay) {
    drawReplay(g, replay)
    c.restore()
    return
  }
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
  if (g.pointer) {
    const x = 640 + g.pointer.x * laneWidth(g.pointer.z),
      y = footY(g.pointer.z)
    oval(x, y, 34, 13, '#09375480', ink, 8)
    oval(x, y, 34, 13, null, '#80ffe4', 4)
    oval(x, y, 9, 4, '#d7fff4')
  }
  actor(g, true, lead?.front && lead.pose)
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
  if (!lead && f && g.phase === 'in' && f.t < f.bounce + 0.09)
    targetRing(f.land.x, f.land.z, 30, '#9cffff', g.time)
  if (!lead && f && g.phase === 'out' && Math.abs(f.ball.drift) > 0.05 && f.t < f.bounce)
    targetRing(f.land.x, f.land.z, 22, '#dfbdff', g.time)
  actor(g, false, lead && !lead.front && lead.pose)
  if (guide) drawGuide(g, guide, layout)
  fx = fx.filter((e) => g.time - e.start < 0.34)
  for (const e of fx) {
    if (lead && e.hit) continue
    const t = (g.time - e.start) / 0.34
    c.save()
    c.translate(...e.xy)
    c.globalAlpha = 1 - t
    if (!e.hit) c.scale(1, 0.4)
    const power = g.d.motion ? e.speed * 0.62 + e.spin * 0.38 : 0
    const wave = 10 + (32 + 46 * power) * t
    const impactColor = e.confirmed ? '#7affc5' : e.color
    oval(0, 0, wave, wave, null, impactColor, 4 + power * 3 - t * 3)
    if (!e.hit && g.d.motion && e.spin > 0.36) {
      const angle = t * 5
      c.beginPath()
      c.arc(0, 0, wave + 10 * e.spin, angle, angle + 4 * e.spin)
      c.strokeStyle = e.color
      c.lineWidth = 4 * e.spin
      c.stroke()
    }
    if (e.confirmed) {
      c.scale(1, 2.5)
      c.translate(e.xy[0] < 640 ? 32 : -32, 14)
      for (const [color, width] of [
        [ink, 9],
        [impactColor, 5],
      ]) {
        line([-10, -21], [-2, -13], color, width)
        line([-2, -13], [14, -31], color, width)
      }
    }
    if (e.hit && g.d.motion) {
      const rays = 5 + Math.round(11 * power)
      for (let j = 0; j < rays; j++) {
        c.rotate((2 * Math.PI) / rays)
        const r = (e.big ? 120 : 44 + power * 65) * (t + 0.13) * (j % 3 ? 0.78 : 1)
        line([r * 0.63, 0], [r, 0], e.color, 5 - t * 4)
      }
    }
    c.restore()
  }
  if (g.phase === 'fault') {
    const netBall = f.ball.fault === 'net'
    if (f.t >= (netBall ? netImpact : 0.8)) label(netBall ? '对手下网' : '对手出界', 640, 386, 24, '#ffdf40')
  } else if (!lead && g.phase === 'out') {
    label(
      (f.ball.twiddle ? '倒板 · ' : '') + f.ball.label,
      640,
      385,
      portrait ? 28 : 26,
      f.ball.offensive ? '#ffdf40' : 'white',
    )
    if (!f.ball.serving) {
      const response = f.ball.response ? f.ball.response + ' · ' : ''
      label(response + f.ball.type + '  ' + f.ball.spin + ' RPM', 640, 414, portrait ? 20 : 17, '#dcffff')
    }
  } else if (g.phase === 'toss') {
    label('高抛急长', 410, 382, 26, '#ffdc22')
  } else if (g.phase === 'ready' && g.drill === 2) {
    label(g.twiddled ? '已倒板' : keyLabel(g.d, 'f') + ' 倒板', 640, 230, 26, '#ffe94a')
  }
  // Stroke names and impact effects should never hide the ball in flight.
  if (g.phase !== 'point' && g.phase !== 'over') drawBall(g, f, lead?.toss)
  c.restore()
}
