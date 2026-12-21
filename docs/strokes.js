'use strict'
// Inspect the same twenty courses, joints and ball paths as the in-game
// coach. Use the saved key bindings without changing any progress.
;(() => {
  const get = (id) => document.getElementById(id)
  const nav = document.querySelector('nav')
  const scrub = get('scrub')
  let key = 'j'
  let playing = !matchMedia('(prefers-reduced-motion: reduce)').matches
  let ms = playing ? demoStart : 0
  let last = 0
  let request
  function render() {
    const rival = { o: 1, i: 2, x: 3, b: 0, l: 0, v: 3, p: 1 }
    const base = parentMove[key] || key
    const id = rival[base] ?? (techniques[base].feed === '短球' || serveKeys.includes(base) ? 4 : 5)
    drawDemo(canvas, key, ms, false, true)
    drawDemo(get('opponent'), key, ms, true, true, id)
    get('phase').textContent = demoPhase(key, ms)
    get('time').textContent = (ms > 0 ? '+' : '') + Math.round(ms) + ' ms'
    get('toggle').textContent = playing ? '暂停' : '播放'
    scrub.value = ms
  }
  function select(next) {
    const landmark = Object.entries(demoTiming(key)).find(([, value]) => value === ms)?.[0]
    key = Object.hasOwn(parentMove, next) || courseKeys.includes(next) ? next : 'j'
    get('train').href = 'index.html#coach/' + key
    const base = parentMove[key] || key
    for (const button of nav.children)
      button.setAttribute('aria-pressed', String(button.dataset.key === base))
    get('variants').innerHTML = demoOptions(key)
    for (const button of get('variants').children) button.onclick = () => choose(button.dataset.move)
    get('tip').textContent = lessonBeats[key].join('　›　')
    get('load').textContent = key === 'f' ? '倒板' : serveKeys.includes(key) ? '抛球' : '引拍'
    if (playing) ms = demoStart
    else if (landmark) ms = demoTiming(key)[landmark]
    render()
  }
  function choose(next) {
    if (location.hash === '#' + next) select(next)
    else location.hash = next
  }
  for (const move of courseKeys) {
    const button = document.createElement('button')
    button.textContent = techniques[move].name
    button.dataset.key = move
    button.title = keyLabel(data, move) + ' · ' + instruction(techniques[move].tip)
    button.onclick = () => choose(move)
    nav.append(button)
  }
  function size() {
    for (const el of [canvas, get('opponent')]) {
      el.width = el.clientWidth * Math.min(2, devicePixelRatio)
      el.height = el.clientHeight * Math.min(2, devicePixelRatio)
    }
    render()
  }
  function seek(t) {
    playing = false
    cancelAnimationFrame(request)
    ms = clamp(t, demoStart, demoEnd)
    render()
  }
  function frame(now) {
    if (last) ms = advanceDemo(ms, Math.min(now - last, 72) * +get('rate').value)
    last = now
    render()
    request = requestAnimationFrame(frame)
  }
  function toggle() {
    if (playing) return seek(ms)
    playing = true
    last = 0
    request = requestAnimationFrame(frame)
  }
  get('prev').onclick = () => seek(ms - 1000 / 60)
  get('next').onclick = () => seek(ms + 1000 / 60)
  for (const id of ['load', 'hit', 'finish']) get(id).onclick = () => seek(demoTiming(key)[id])
  get('toggle').onclick = toggle
  scrub.min = demoStart
  scrub.max = demoEnd
  scrub.oninput = () => seek(+scrub.value)
  addEventListener('keydown', (event) => {
    if (event.ctrlKey || event.altKey || event.metaKey || event.target.matches('input, select')) return
    const k = event.key.toLowerCase()
    const action = actionForKey(data.inputLayout, k)
    if (action) choose(action)
    else if (k === 'arrowleft' || k === 'arrowright') seek(ms + ((k === 'arrowleft' ? -1 : 1) * 1000) / 60)
    else if (k === ' ' && !event.target.matches('button')) toggle()
    else return
    event.preventDefault()
  })
  addEventListener('hashchange', () => select(location.hash.slice(1)))
  addEventListener('resize', size)
  size()
  select(location.hash.slice(1))
  document.fonts.ready.then(render)
  if (playing) request = requestAnimationFrame(frame)
})()
