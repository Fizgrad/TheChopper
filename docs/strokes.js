'use strict'
// Use the live rig and renderer without loading the app or touching a save.
;(() => {
  const moves = [
    ['反手削球', plannedStroke('j', 1), true, 5, '右脚稍前，向左转肩，拍从左肩附近向前下方切。'],
    ['正手削球', plannedStroke('j', 1), false, 5, '右脚后撤，重心从右腿向前转移，低位收拍。'],
    ['反手爆挑', plannedStroke('i', 0), true, 2, '右脚上步，肘部靠前，前臂带动手腕向前上方挑。'],
    ['反手快撕', plannedStroke('b', 1), true, 0, '在胸前屈肘引拍，迎球加速，向前上方送出。'],
    ['正手反拉', plannedStroke('l', 1), false, 0, '右侧蓄力，蹬地转胯，向前上方挥拍。'],
    ['正手扣杀', plannedStroke('l', 1, true), false, 3, '抬高引拍，迎前击球，重心移向左脚。'],
    ['台内控制', plannedStroke('y', 0), true, 4, '向台内跨步，用短小的动作控制回球。'],
    ['放高球', plannedStroke('o', 2), false, 1, '先降低重心，再向上托送，争取还原时间。'],
  ]
  const get = (id) => document.getElementById(id)
  const nav = document.querySelector('nav')
  const scrub = get('scrub')
  let choice = 0,
    ms = -480,
    last = 0,
    playing = !matchMedia('(prefers-reduced-motion: reduce)').matches
  if (!playing) ms = 0
  const cue = (time) => {
    const [, kind, back] = moves[choice]
    return { kind, back, time, dx: back ? -103 : 103, dy: kind === 'smash' ? -133 : -98 }
  }
  function draw(side) {
    const el = side ? get('opponent') : canvas
    c = el.getContext('2d')
    const scale = Math.min(el.width / 304, el.height / 249)
    c.setTransform(scale, 0, 0, scale, el.width / 2, el.height / 2 + scale * 102)
    c.clearRect(-240, -300, 480, 500)
    c.lineJoin = c.lineCap = 'round'
    const stroke = cue(ms / 1000)
    const sign = side ? -1 : 1
    c.save()
    c.scale(sign, 1)
    c.setLineDash([4, 6])
    c.beginPath()
    const path = batPath(stroke.kind, stroke.back)
    for (let i = -140; i <= path.time * 1000; i += 5) {
      const p = athletePose(1 + i / 1000, side, null, cue(i / 1000))
      c.lineTo(p.rootX + p.wrist[0] + 32 * Math.sin(p.angle), p.rootY + p.wrist[1] - 32 * Math.cos(p.angle))
    }
    c.strokeStyle = '#29659b'
    c.lineWidth = 2.5
    c.stroke()
    c.restore()
    const time = 1 + ms / 1000
    player(time, side, moves[choice][3], athletePose(time, side, null, stroke), false, false, 1, undefined)
    const x = sign * stroke.dx,
      y = stroke.dy
    if (Math.abs(ms) <= 30) oval(x, y, 18, 18, null, '#ffb400', 3)
    oval(x, y, 8, 8, '#ffe33e', '#83521b', 1.5)
    oval(x - 2, y - 3, 3, 2, '#fff')
  }
  function render() {
    draw(false)
    draw(true)
    const [, kind, back] = moves[choice]
    const phase =
      ms < -350
        ? '准备'
        : ms < -110
          ? '引拍'
          : ms < -25
            ? '迎球'
            : ms <= 25
              ? '触球'
              : ms <= batPath(kind, back).time * 1000
                ? '随挥'
                : '还原'
    get('phase').textContent = phase
    get('time').textContent = (ms > 0 ? '+' : '') + Math.round(ms) + ' ms'
    get('toggle').textContent = playing ? '暂停' : '播放'
    scrub.value = ms
  }
  moves.forEach(([name], i) => {
    const button = document.createElement('button')
    button.textContent = name
    button.onclick = () => {
      choice = i
      for (const b of nav.children) b.setAttribute('aria-pressed', String(b === button))
      get('tip').textContent = moves[i][4]
      render()
    }
    nav.append(button)
  })
  function size() {
    for (const el of [canvas, get('opponent')]) {
      el.width = el.clientWidth * Math.min(2, devicePixelRatio)
      el.height = el.clientHeight * Math.min(2, devicePixelRatio)
    }
    render()
  }
  function seek(t) {
    playing = false
    ms = clamp(t, -480, 540)
    render()
  }
  get('prev').onclick = () => seek(ms - 1000 / 60)
  get('next').onclick = () => seek(ms + 1000 / 60)
  get('hit').onclick = () => seek(0)
  get('toggle').onclick = () => {
    playing = !playing
    render()
  }
  scrub.oninput = () => seek(+scrub.value)
  function frame(now) {
    if (playing && last) {
      ms += Math.min(now - last, 70) * +get('rate').value
      if (ms > 540) ms = -480
      render()
    }
    last = now
    requestAnimationFrame(frame)
  }
  addEventListener('resize', size)
  size()
  nav.firstChild.click()
  document.fonts.ready.then(render)
  requestAnimationFrame(frame)
})()
