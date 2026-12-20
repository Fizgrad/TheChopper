'use strict'
// The table, wood strips, barriers and court markings share this vanishing
// point. The camera transforms them together, including when the view pans.
const depthScale = 0.21
const tableLength = 119
const horizonY = 341 - tableLength / depthScale
const venueStyles = [
  { name: '海风天台', cut: 0.345, back: 166, span: 648, color: '#ffb598' },
  { name: '阳光体育馆', cut: 0.328, back: 171, span: 606, color: '#ecab67' },
  { name: '星耀主场', cut: 0.301, back: 178, span: 525, color: '#e55058' },
  { name: '巴黎决赛馆', cut: 0.615, tier: 0.5, back: 178, span: 525, color: '#cf373f' },
]
const floorScale = (v, y) => (y - horizonY) / (v.back - horizonY)
const floorPoint = (v, x, y, height = 0) => [640 + x * floorScale(v, y), y - height * floorScale(v, y)]
// Size the gallery for the widest view once per lens. In a tall viewport
// the court is deeper, but spectators and wall art should keep their aspect.
function venueFrame(v, art, motion) {
  const { sx, sy, netY } = courtCamera(2, motion)
  const half = Math.max(viewport.w / (2 * sx), laneWidth(2) * courtLimit + playerScale(2) * 118) + 16
  const cut = art.naturalHeight * v.cut
  const ratio = ((art.naturalWidth / cut) * sy) / sx
  const width = Math.max(2070, 2 * half, v.tier ? 0 : (v.back - 341 + netY / sy + 16) * ratio)
  const height = width / ratio
  const depth = Math.max(840, 341 + (viewport.h - netY) / sy + 16 - v.back)
  return { cut, width, height, depth }
}
function floorQuad(v, x0, x1, y0, y1, fill) {
  const a = floorPoint(v, x0, y0),
    b = floorPoint(v, x1, y0),
    d = floorPoint(v, x0, y1),
    e = floorPoint(v, x1, y1)
  c.beginPath()
  c.moveTo(...a)
  c.lineTo(...b)
  c.lineTo(...e)
  c.lineTo(...d)
  c.closePath()
  c.fillStyle = fill
  c.fill()
}

// Draw the gym's boards once in world space. Joints farther from the
// camera get closer together. Avoid putting a second horizon in the floor.
let parquet
function woodFloor(v) {
  if (!parquet) {
    parquet = document.createElement('canvas')
    parquet.width = 3600
    parquet.height = 1300
    const ctx = parquet.getContext('2d')
    ctx.translate(1160, -v.back)
    const point = (x, y) => floorPoint(v, x, y)
    ctx.fillStyle = '#b7713b'
    ctx.fillRect(-1160, v.back, 3600, 1300)
    for (let j = -150; j <= 150; j++) {
      const x = j * 12
      let y = v.back
      for (let n = 0; y < v.back + 1300; n++) {
        const r = ((Math.sin(j * 711 + n * 85) * 6035.742) % 1) * 0.5 + 0.5
        const end = y + ((n === 0 ? 0.2 : 1) + r * 0.76) * 34 * floorScale(v, y) ** 2
        ctx.beginPath()
        ctx.moveTo(...point(x, y))
        ctx.lineTo(...point(x + 12, y))
        ctx.lineTo(...point(x + 12, end))
        ctx.lineTo(...point(x, end))
        ctx.closePath()
        ctx.fillStyle = 'hsl(' + (30 + 4 * r) + ' 84% ' + (63 + 7 * r) + '%)'
        ctx.fill()
        ctx.strokeStyle = '#aa59224f'
        ctx.lineWidth = 0.52
        ctx.stroke()
        y = end
      }
    }
  }
  c.drawImage(parquet, -1160, v.back)
  // Long, soft shafts of afternoon sunlight from the windows on the left.
  c.save()
  c.beginPath()
  c.rect(-1160, v.back, 3600, 1300)
  c.clip()
  floorQuad(v, -1800, 1800, v.back, 1460, grad(v.back, 1040, '#b95c3354', '#ffb74030', '#fff4bb44'))
  for (let i = 0; i < 5; i++) {
    const y = v.back + 14 + i * (46 + i * 12)
    c.save()
    c.translate(0, y)
    c.transform(1, 0.12, 0, 1, 0, 0)
    const depth = 23 + 11 * i
    const light = c.createLinearGradient(0, 0, 0, depth)
    for (const [stop, color] of [
      [0, '#fff9c800'],
      [0.12, '#fff9c898'],
      [0.88, '#fffab991'],
      [1, '#fff9c800'],
    ])
      light.addColorStop(stop, color)
    c.fillStyle = light
    c.transform(1, 0, 0.34, 1, 0, 0)
    for (let j = -7; j <= 6; j++) {
      c.globalAlpha = clamp(0.78 - j * 0.17, 0, 1)
      c.fillRect(j * 153 - 60, 0, 145, depth)
    }
    c.restore()
  }
  c.restore()
}
function tournamentBoards(v, paris) {
  const trim = paris ? '#ffd373' : '#82e9ff'
  const pad = 45,
    w = v.span
  const strip = grad(v.back - pad, v.back, paris ? '#21438a' : '#255cc8', paris ? '#101f4a' : '#102d76')
  // Back wall and the two return runs of the padded surround.
  rect(640 - w, v.back - pad, 2 * w, pad, 0, strip, '#0a1845', 2)
  for (let i = -3; i <= 3; i++)
    line([640 + (i * w) / 4, v.back - pad + 2], [640 + (i * w) / 4, v.back - 1], '#081945', 2)
  line([640 - w, v.back - pad], [640 + w, v.back - pad], trim, 3)
  for (const s of [-1, 1]) {
    const side = (y, h = 0) => floorPoint(v, w * s, y, h)
    const [x0, y0] = side(v.back),
      [x1, y1] = side(1270)
    const top = side(1270, pad)
    path(
      'M' +
        x0 +
        ' ' +
        y0 +
        'L' +
        x1 +
        ' ' +
        y1 +
        'L' +
        top[0] +
        ' ' +
        top[1] +
        'L' +
        x0 +
        ' ' +
        (y0 - pad) +
        'Z',
      grad(v.back - pad, 470, paris ? '#182e6d' : '#1346a2', '#091c51'),
      '#08183f',
      2,
    )
    for (const y of [v.back, 244, 336, 476, 698]) {
      line(side(y), side(y, pad), '#061944', 3)
      line(side(y + 2), side(y + 2, pad - 2), '#4169ac', 1.3)
    }
    line(side(v.back, pad), top, trim, 3)
    line(side(v.back, 6), side(1270, 6), '#4778c4', 2)
    for (const [j, text] of [
      [1.5, paris ? 'PARIS 2003' : 'SPIN'],
      [3.5, 'TheChopper'],
    ]) {
      label(
        text,
        640 + (s * w * j) / 4,
        v.back - 21,
        j === 1.5 ? 17 : 15,
        j === 1.5 ? trim : '#e8f4ff',
        null,
        'Title',
      )
    }
    for (const j of [2.4, 2.5, 2.6]) {
      const x = 640 + (s * w * j) / 4
      line(
        [x - 5, v.back - 15],
        [x + 5, v.back - 27],
        paris ? (j === 2.4 ? '#4383ff' : j === 2.5 ? '#fff' : '#ff4557') : j === 2.5 ? trim : '#699af3',
        6,
      )
    }
  }
}
function drawVenue(g, origin, sx, sy, netY) {
  const id = g.cfg.venue || 0,
    v = venueStyles[id],
    art = venues[id]
  const { w, h } = viewport
  const half = Math.max(origin, w - origin) / sx + 14
  const top = 341 - netY / sy - 14,
    bottom = 341 + (h - netY) / sy + 14
  const m = v.back
  const arena = id >= 2
  c.save()
  c.fillStyle = v.color
  c.fillRect(640 - half, top, half * 2, bottom - top)
  if (id === 1) woodFloor(v)
  if (art.naturalWidth) {
    const { cut, width, height, depth } = venueFrame(v, art, g.d.motion)
    const left = 640 - width / 2
    if (v.tier) {
      // Additional upper seating stays small enough on tall phones.
      const seats = art.naturalHeight * v.tier
      const row = (height * seats) / cut
      rect(left, m - 53, width, 54, 0, '#13275c')
      for (let y = m - 52; y > top; y -= row + 15) {
        c.drawImage(art, 0, 0, art.naturalWidth, seats, left, y - row, width, row + 1)
        rect(left, y - row - 15, width, 16, 0, '#11215a')
        line([left, y - row - 12], [left + width, y - row - 12], '#496ccc', 2)
      }
    } else c.drawImage(art, 0, 0, art.naturalWidth, cut, left, m - height, width, height + 1)
    if (id !== 1) {
      c.drawImage(art, 0, cut, art.naturalWidth, art.naturalHeight - cut, left, m, width, depth)
    } else {
      // The benches at the sides project a little in front of the back wall.
      const bench = art.naturalWidth * 0.11
      for (const s of [0, 1])
        c.drawImage(
          art,
          (art.naturalWidth - bench) * s,
          cut,
          bench,
          cut * 0.09,
          left + width * 0.89 * s,
          m,
          width * 0.11,
          height * 0.09,
        )
    }
  }
  if (arena) {
    rect(640 - half, top, half * 2, m - top, 0, grad(top, m, '#0e174960', '#080f3822', '#14193b32'))
    const light = c.createRadialGradient(640, 492, 42, 640, 460, 900)
    light.addColorStop(0, '#ffb47835')
    light.addColorStop(0.57, '#bd174126')
    light.addColorStop(1, '#1d09327a')
    floorQuad(v, -half, half, m, bottom, light)
    for (const side of [-1, 1]) floorQuad(v, (v.span - 1) * side, half * side, m, bottom, '#0d244fd8')
  }
  // Lines on the mat are parallel to the long edges of the table.
  for (const s of [-1, 1]) {
    const edge = (v.span - (arena ? 26 : 50)) * s
    floorQuad(v, edge, edge + 18 * s, m, bottom, arena ? '#60082439' : '#5d303324')
    floorQuad(v, edge, edge + 2 * s, m, bottom, arena ? '#ffcec267' : '#fff4d893')
    floorQuad(v, edge - 7 * s, edge - 6 * s, m, bottom, '#fff5d45c')
  }
  floorQuad(v, -half, half, m, m + 45, grad(m, m + 45, '#37142b5c', '#37142b00'))
  if (arena) {
    if (g.d.motion)
      for (let i = 0; i < 34; i++) {
        const a = Math.max(0, Math.sin(g.time * 2.1 + i * 7.4) - 0.91) * 8
        if (!a) continue
        const x = 640 + (((i * 0.618) % 1) - 0.5) * 2070
        const y = m - 59 - ((i * 0.173) % 1) * 115
        c.globalAlpha = a
        oval(x, y, 2.5, 2.5, '#fff')
        line([x - 7, y], [x + 7, y], '#fff', 1.3)
        line([x, y - 7], [x, y + 7], '#fff', 1.3)
      }
    c.globalAlpha = 1
    tournamentBoards(v, id === 3)
  }
  c.restore()
}
