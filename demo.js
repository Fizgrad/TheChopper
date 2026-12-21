'use strict'
// Both the training court and the two-view viewer sample the live skeleton.
// Each landmark is relative to the frame where the racket meets the ball.
const lessonBeats = {
  j: ['左肩旁引拍', '屈膝向前下切', '拍落到膝侧'],
  c: ['右脚后撤', '压低右肩切球', '向身前收拍'],
  k: ['照常引拍', '减小摩擦', '放松向前送'],
  h: ['让开右侧', '擦过球侧下方', '横向兜回来'],
  o: ['跨步沉髋', '从下方托球', '高送后还原'],
  l: ['右腿蓄力', '蹬地转腰', '收至眉前'],
  x: ['架拍过肩', '高点向前压', '重心到左腿'],
  p: ['沉肩垂拍', '蹬腿向上擦', '肘部送高'],
  b: ['胸前屈肘', '前臂迎球', '向前上方撕'],
  v: ['左移让位', '转髋迎球', '右脚跟进'],
  i: ['上步收腕', '高点弹挑', '迅速收腕'],
  u: ['右脚入台', '放松手指', '卸力停拍'],
  y: ['迎前亮拍', '向前推送', '拍头指向底线'],
  n: ['提肘引拍', '侧向擦球', '手腕向内收'],
  m: ['屈腕下沉', '擦过球侧', '前上方刮出'],
  f: ['指尖倒板', '反手切球', '亮出另一面'],
  1: ['掌心抛球', '勾腕擦侧下方', '拍头下收'],
  2: ['佯装加转', '轻撞球心', '向前送拍'],
  3: ['高抛蓄力', '迎前加速', '重心前送'],
  4: ['掌心抛球', '勾腕擦侧上方', '拍头上收'],
  push: ['向前上步', '擦球底部', '压向底线'],
  twist: ['肘前顶收腕', '摩擦球侧面', '前臂向外展'],
  knock: ['近台提拍', '借力向下磕', '短促收拍'],
  punch: ['架拍屈肘', '向前弹击', '迅速还原'],
  quick: ['近台架拍', '迎前快切', '小幅收拍'],
}
// These are equipment or distance variations of an existing course.
const demoVariants = {
  y: ['拱长', 'push', '劈长'],
  i: ['爆挑', 'twist', '拧拉'],
  u: ['摆短', 'knock', '磕球'],
  b: ['快撕', 'punch', '弹击'],
  j: ['远台削', 'quick', '近台快削'],
}
const parentMove = Object.fromEntries(Object.entries(demoVariants).map(([key, [, alt]]) => [alt, key]))
function demoOptions(key) {
  const base = parentMove[key] || key
  if (!demoVariants[base]) return ''
  const [name, alt, other] = demoVariants[base]
  return [
    [base, name],
    [alt, other],
  ]
    .map(([move, label]) => `<button data-move="${move}" aria-pressed="${key === move}">${label}</button>`)
    .join('')
}
const demoStart = -660
const demoEnd = 600
// Always render the exact contact frame, even on a slow display.
function advanceDemo(ms, elapsed) {
  const next = ms + elapsed
  if (ms < 0 && next >= 0) return 0
  return next > demoEnd ? demoStart : next
}
function demoStroke(key, time) {
  const base = parentMove[key] || key
  const lesson = techniques[base]
  const serve = !lesson.feed
  const action = key === 'f' ? 'j' : key
  const back = key === 'knock' || backhand(key === 'f' ? 'j' : base, lesson.x < 0, serve)
  const table = lesson.feed === '短球' || key === 'quick'
  const kind = serve
    ? 'serve'
    : plannedStroke(key === 'f' ? 'j' : base, table ? 0 : 1, key === 'punch' ? '生胶' : '反胶')
  const dx = key === 'v' ? 28 : serve ? 78 : (back ? -1 : 1) * (key === 'o' ? 130 : table ? 95 : 99)
  const dy = key === 'x' ? -137 : serve ? -86 : table ? -94 : key === 'o' ? -71 : -94
  const toss = serve ? clamp(1 + time / (key === '3' ? 0.59 : 0.423), 0, 1) : 1
  const twiddle = key === 'f' ? clamp((time + 0.55) / 0.23, 0, 1) : 0
  return { kind, back, action, time, dx, dy, toss, twiddle }
}
function demoTiming(key) {
  const { kind, back, action } = demoStroke(key, 0)
  const path = batPath(kind, back, action)
  const load = key === 'f' ? -411 : kind === 'serve' ? (key === '3' ? -295 : -211) : -path.draw * 1000
  return { load: Math.round(load), hit: 0, finish: Math.round(path.time * 1000) }
}
function demoPhase(key, ms) {
  const { load, finish } = demoTiming(key)
  if (ms < -445 && !serveKeys.includes(key)) return '准备'
  if (key === 'f' && ms < -275) return '倒板'
  if (serveKeys.includes(key) && ms < (key === '3' ? -590 : -423)) return '托球'
  if (ms <= load) return serveKeys.includes(key) ? '抛球' : '引拍'
  if (ms < -30) return '迎球'
  if (ms <= 30) return '触球'
  return ms <= finish ? '随挥' : '还原'
}
function demoBall(key, t, front) {
  const { kind, dx, dy, toss } = demoStroke(key, t)
  if (kind === 'serve' && t < 0)
    return [dx, dy + (front ? 11 : 14) * (1 - toss) - 4 * toss * (1 - toss) * (key === '3' ? 129 : 76)]
  const incoming = t < 0
  const short = techniques[parentMove[key] || key].feed === '短球'
  const side = Math.sign(dx)
  const speed = incoming
    ? short
      ? 163
      : 224
    : {
        x: 524,
        l: 427,
        v: 463,
        b: 446,
        i: 407,
        y: 511,
        n: 432,
        m: 403,
        u: 167,
        o: 163,
        3: 447,
        punch: 460,
        push: 400,
      }[key] || 295
  const duration = Math.abs(t)
  // Project depth onto the close-up so the ball clears the moving blade.
  // Both hooks turn in the same direction through the first bounce.
  const approach = incoming
    ? { c: 407, x: 530, h: 390, n: 806, u: 198 }[key] || 85
    : { 1: 731, 4: 731, o: 364, u: 329, y: 303, punch: 338 }[key] || 60
  const perspective = key === '1' || key === '4' || key === 'n' ? 14 : 7
  const x = dx + side * duration * (speed + approach / (1 + perspective * duration))
  if (incoming && short) {
    const dt = t + 0.232
    return [x, dt > 0 ? dy + 37 * (t / 0.232) ** 2 : dy + 37 + dt * 235]
  }
  if (incoming) return [x, dy + (key === 'x' ? 270 : 186) * t + 136 * t * t]
  if (kind === 'serve') {
    const dt = t - 0.196
    return [x, dt < 0 ? dy + 29 * (t / 0.196) ** 2 : dy + 29 - dt * (key === '4' ? 259 : 183) + 392 * dt * dt]
  }
  const vy = { x: 104, p: -345, l: -236, o: -459, v: -221, h: -97 }[key] || -155
  return [x, dy + vy * t + 376 * t * t]
}
function bladeCenter(pose) {
  return [
    pose.rootX + pose.wrist[0] + 32 * Math.sin(pose.angle),
    pose.rootY + pose.wrist[1] - 32 * Math.cos(pose.angle),
  ]
}
function demoFrame(key, time, front) {
  const stroke = demoStroke(key, time)
  const p = athletePose(1 + time, front, null, stroke)
  if (stroke.kind === 'serve' && time > 0.32) {
    const ready = athletePose(0.34, front, null, demoStroke(key, demoStart / 1000))
    return changeStance(p, ready, (time - 0.32) / 0.28)
  }
  return p
}
// The short chalk line is sampled from the actual racket, including the
// wrist rotation. It remains behind the body when seen from the rear.
const bladePaths = new Map()
function traceBlade(key, time, front, full) {
  const { kind, back, action } = demoStroke(key, 0)
  const path = batPath(kind, back, action)
  const end = full ? path.time : time
  const start = full ? -path.draw : Math.max(-path.draw, time - 0.075)
  if (end <= start || end > path.time + 0.05) return
  c.save()
  if (full) c.setLineDash([3, 5])
  const id = key + '/' + front
  let trail = full && bladePaths.get(id)
  if (!trail) {
    trail = new Path2D()
    const count = full ? 38 : 9
    for (let j = 0; j <= count; j++) {
      const p = demoFrame(key, mix(start, end, j / count), front)
      trail.lineTo(...bladeCenter(p))
    }
    if (full) bladePaths.set(id, trail)
  }
  c.strokeStyle = full ? '#174981ad' : '#e5fbffbd'
  c.lineWidth = full ? 2.2 : 7
  c.stroke(trail)
  c.restore()
}
function drawDemo(el, key, ms, front, full = false, id = rivals.length) {
  const original = c
  c = el.getContext('2d')
  const time = ms * 0.001
  const stroke = demoStroke(key, time)
  const pose = demoFrame(key, time, front)
  const dir = front ? -1 : 1
  const bias =
    key === 'v'
      ? -31
      : Math.sign(stroke.dx) * (stroke.kind === 'serve' || key === 'o' || key === 'n' ? 25 : 12)
  const s = Math.min(el.width / 327, el.height / (key === '3' ? 285 : 266))
  c.save()
  c.clearRect(0, 0, el.width, el.height)
  c.translate(el.width / 2 - dir * bias * s, el.height / 2 + s * (key === '3' ? 111 : 94))
  c.scale(s, s)
  c.lineCap = c.lineJoin = 'round'
  c.save()
  c.scale(dir, 1)
  if (techniques[parentMove[key] || key].feed === '短球' || stroke.kind === 'serve') {
    c.save()
    c.scale(Math.sign(stroke.dx), 1)
    const edge = el.width / s
    oval(122, 3, 32, 4, '#11294d33')
    line([115, -17], [143, -41], ink, 6)
    rect(110, -43, 8, 41, 2, '#265e90', ink, 1.8)
    oval(114, -2, 5, 5, '#344971', ink, 1.5)
    oval(114, -2, 2, 2, '#d6f5ff')
    path(`M84 -50L128 -72H${edge}V-50Z`, '#38a2dc', ink, 2)
    line([91, -51], [129, -70], '#f3fafb', 2.5)
    rect(84, -50, edge - 84, 11, 1, '#175193', ink, 2)
    line([85, -49], [edge, -49], '#fff', 2)
    c.restore()
  }
  for (let i = 0; i < 2; i++) {
    const [x, y] = pose.shoes[i]
    const weight = clamp(1 - Math.abs(pose.hip[0] - x) / 63, 0, 1)
    const feet = weight * pose.set
    if (feet > 0.31) oval(pose.rootX + x, pose.rootY + y + 7, 20 + feet * 8, 5, '#ffd849', '#a85e12', 1)
  }
  traceBlade(key, time, front, full)
  c.restore()
  const flip = ['f', 'twist', 'push', 'b'].includes(key)
  const twist = key === 'f' ? stroke.twiddle : 1
  player(1 + time, front, id, pose, flip, false, twist, undefined)
  c.save()
  c.scale(dir, 1)
  const alpha = time <= 0 && stroke.kind === 'serve' ? 1 : clamp((0.5 - Math.abs(time)) / 0.1, 0, 1)
  if (alpha) {
    if (Math.abs(time) < 0.099) {
      const spread = Math.abs(time) / 0.099
      c.globalAlpha = 1 - spread
      oval(stroke.dx, stroke.dy, 14 + spread * 17, 14 + spread * 17, null, '#fff8a3', 3)
      for (let i = 0; time >= 0 && i < 7; i++) {
        c.save()
        c.translate(stroke.dx, stroke.dy)
        c.rotate((i * 2 * Math.PI) / 7)
        line([19 + 12 * spread, 0], [30 + spread * 8, 0], '#ffcd1d', 2.6)
        c.restore()
      }
    }
    for (let i = 4; i > 0; i--) {
      c.globalAlpha = (5 - i) * 0.135 * alpha
      oval(...demoBall(key, time - i * 0.012, front), 7 - i, 7 - i, '#fff79b')
    }
    c.globalAlpha = alpha
    const [x, y] = demoBall(key, time, front)
    oval(x, y, 7.8, 7.8, '#ffda23', ink, 1.9)
    oval(x - 2, y - 2.3, 2.82, 2.6, 'white')
  }
  c.restore()
  c.restore()
  c = original
}

// View and speed follow the student between courses, without writing a save.
let demoFront = true
let demoRate = 0.5
function coachDemo(el, key, previous) {
  const academy = el.closest('.academy')
  const control = (name) => academy.querySelector('[data-view="' + name + '"]')
  const playButton = control('play')
  const rate = control('rate')
  const slider = control('slider')
  const phase = control('phase')
  const clock = control('time')
  let stops = demoTiming(key)
  const beats = academy.querySelectorAll('[data-beat]')
  let playing = previous?.playing ?? (data.motion && !matchMedia('(prefers-reduced-motion: reduce)').matches)
  let ms = playing ? demoStart : (stops[previous?.mark] ?? previous?.ms ?? 0)
  const landmark = () => Object.keys(stops).find((name) => Math.abs(ms - stops[name]) < 0.5)
  let last = 0
  let request
  function fit() {
    const scale = clamp(devicePixelRatio, 2, 3)
    el.width = Math.round(el.clientWidth * scale)
    el.height = Math.round(el.clientHeight * scale)
    draw()
  }
  function draw() {
    drawDemo(el, key, ms, demoFront, !playing)
    const label = demoPhase(key, ms)
    if (phase.textContent !== label) phase.textContent = label
    const stage =
      Math.abs(ms) <= 32
        ? 'hit'
        : ms < -32 && ms > -521
          ? 'load'
          : ms > 32 && ms <= stops.finish + 55
            ? 'finish'
            : ''
    for (const button of beats) button.classList.toggle('current', stage === button.dataset.beat)
    slider.value = Math.round(ms)
    if (academy.classList.contains('expanded'))
      clock.textContent = (ms >= 0.5 ? '+' : '') + Math.round(ms) + ' ms'
    slider.setAttribute('aria-valuetext', label + ' ' + Math.round(ms) + ' 毫秒')
  }
  function frame(now) {
    if (!el.isConnected || !playing) return
    if (last) ms = advanceDemo(ms, Math.min(72, now - last) * demoRate)
    last = now
    draw()
    request = requestAnimationFrame(frame)
  }
  function update() {
    cancelAnimationFrame(request)
    last = 0
    playButton.textContent = playing ? '暂停' : '播放'
    control('front').setAttribute('aria-pressed', String(demoFront))
    control('rear').setAttribute('aria-pressed', String(!demoFront))
    const name = parentMove[key] ? demoVariants[parentMove[key]][2] : techniques[key].name
    el.setAttribute('aria-label', (demoFront ? '周教练正面示范' : '球员背面示范') + name)
    draw()
    if (playing) request = requestAnimationFrame(frame)
  }
  function seek(t) {
    ms = clamp(t, demoStart, demoEnd)
    playing = false
    update()
  }
  for (const button of beats) button.onclick = () => seek(stops[button.dataset.beat])
  const variants = academy.querySelectorAll('[data-move]')
  for (const button of variants)
    button.onclick = () => {
      const mark = landmark()
      key = button.dataset.move
      stops = demoTiming(key)
      if (mark) ms = stops[mark]
      for (const item of variants) item.setAttribute('aria-pressed', String(item === button))
      beats.forEach((item, i) => {
        item.lastChild.textContent = lessonBeats[key][i]
      })
      update()
    }
  playButton.onclick = el.onclick = () => {
    playing = !playing
    update()
  }
  slider.oninput = () => seek(Number(slider.value))
  control('prev').onclick = () => seek(ms - 1000 / 60)
  control('next').onclick = () => seek(ms + 1000 / 60)
  rate.value = String(demoRate)
  rate.onchange = () => {
    demoRate = Number(rate.value)
  }
  for (const view of ['front', 'rear'])
    control(view).onclick = () => {
      demoFront = view === 'front'
      update()
    }
  control('zoom').onclick = () => {
    const on = academy.classList.toggle('expanded')
    control('zoom').textContent = on ? '收起' : '放大'
    control('zoom').setAttribute('aria-expanded', String(on))
    academy.parentElement.scrollTop = 0
    fit()
  }
  if (previous?.expanded) control('zoom').click()
  else fit()
  update()
  return {
    fit,
    snapshot: () => ({ playing, ms, mark: landmark(), expanded: academy.classList.contains('expanded') }),
  }
}
