'use strict'
// Still illustrations are loaded only for the rival who can unlock this ending.
const panels = ['assets/crown.webp', 'assets/semifinal-a.webp', 'assets/semifinal-b.webp']
const epilogue = document.querySelector('#epilogue')
const pictures = []
let film = null
function preloadEnding() {
  if (pictures.length) return
  for (const url of panels) {
    const img = new Image()
    img.className = 'still'
    img.alt = ''
    img.fetchPriority = 'low'
    img.src = url
    pictures.push(img)
  }
}
// Use the two halves of each semifinal again for the four-player closing shot.
function lineup(images) {
  const grid = document.createElement('div')
  grid.className = images.length === 1 ? 'lineup' : 'lineup quartet'
  for (const image of images) {
    for (let side = 0; side < 2; side++) {
      const pane = document.createElement('div')
      pane.append(image.cloneNode())
      grid.append(pane)
    }
  }
  return grid
}
function drawReplay(g, { t, reply }) {
  const { shot, error } = g.replay
  const stroke = (front, point, ball, time) =>
    athletePose(g.time, front, g.footwork[+front], {
      ...strokeTarget(g, front, point),
      kind: strokeStyle(ball),
      back: !!ball.back,
      time,
    })
  const other = error ? error.ball : { ...shot.plan?.ball, back: shot.botBack }
  // On a clear winner the opponent is still loading when the ball passes.
  actor(g, true, stroke(true, position(shot, 1), other, error ? reply : Math.min(-0.12, reply - 0.13)))
  table()
  net()
  actor(g, false, stroke(false, shot.from, shot.ball, t))
  // A small ring at actual contact and at each legal table bounce.
  if (g.d.motion) {
    const ring = (at, point, onTable = false) => {
      const p = (t - at) / 0.18
      if (p < 0 || p >= 1) return
      const [x, y] = onTable ? surface(point.x, point.z) : ballProjector(g)(point.x, point.z, point.y)
      c.globalAlpha = (1 - p) ** 2
      oval(x, y, 13 + 72 * p, (13 + 72 * p) * (onTable ? 0.38 : 1), null, '#fff3a6', 6)
      c.globalAlpha = 1
    }
    ring(0, shot.from)
    ring(shot.bounce * shot.duration, shot.land, true)
    if (error) ring(shot.duration, error.from)
  }
  drawBall(g, g.f, shot.ball.serving && t < 0 ? (t + windUp) / windUp : null)
}
function replaySounds(clip) {
  const { shot, error } = clip
  const cues = []
  const add = (t, play) => cues.push({ at: (t + windUp) / replayRate, play })
  const bat = (flight) =>
    playImpact(impactKey(flight.ball), {
      level: flight.dir < 0 ? 1 : 0.7,
      type: flight.ball.type,
      pitch: 0.86,
      pan: flight.from.x * 0.4,
    })
  add(0, () => bat(shot))
  const bounce = () => playImpact('table', { pitch: 0.88, pan: shot.land.x * 0.36 })
  if (shot.ball.serving) add(shot.duration * shot.bounce * shot.firstBounce, bounce)
  add(shot.duration * shot.bounce, bounce)
  if (error) {
    add(shot.duration, () => bat(error))
    if (error.ball.fault === 'net') add(shot.duration + netImpact * error.duration, () => playImpact('net'))
  }
  add(shot.duration + (error?.duration || 0) - 0.04, () => playCrowd('roar'))
  return cues
}
function endingScenes(g) {
  const clip = g.replay
  const scenes = []
  if (clip) {
    const shot = clip.shot.ball
    scenes.push({
      id: 'replay',
      duration: replayLength(clip),
      sounds: replaySounds(clip),
      text:
        '<div class="replayMark"><i></i>制胜一球　' +
        replayRate +
        '×</div>' +
        '<div class="shotLine"><b>' +
        shot.label +
        '</b>　' +
        shot.speed +
        ' km/h　·　' +
        Math.abs(shot.spin) +
        ' RPM</div>',
    })
  }
  const story = (duration, image, place, line, sounds = []) => {
    scenes.push({
      id: 'story',
      duration,
      picture: image,
      text: '<div class="captionLine"><small>' + place + '</small><strong>' + line + '</strong></div>',
      sounds,
    })
  }
  const versus = (left, right) => '<span>' + left + '</span><em>VS</em><span>' + right + '</span>'
  const hit = (at, key, type, pan) => ({ at, play: () => playImpact(key, { type, pan, level: 0.76 }) })
  story(3.9, pictures[0], '另一条世界线 · 巴黎 2003', '这一夜，削球登上了王座。')
  story(3.5, lineup([pictures[1]]), '十年后 · 男单半决赛第一场', versus('直板快攻', '两面弧圈'), [
    hit(0.38, 'b', '正胶', -0.55),
    hit(0.63, 'table', '', 0.19),
    hit(0.83, 'l', '反胶', 0.55),
  ])
  story(3.5, lineup([pictures[2]]), '巴黎 2013 · 男单半决赛第二场', versus('长胶倒板', '削中反攻'), [
    hit(0.29, 'f', '', -0.55),
    hit(0.58, 'y', '长胶', -0.55),
    hit(0.98, 'table', '', 0.19),
    hit(1.43, 'v', '反胶', 0.55),
  ])
  story(2.8, lineup(pictures.slice(1)), '另一条世界线 · 巴黎 2013', '四强，四种打法。', [
    { at: 0.32, play: () => playCrowd('cheer') },
  ])
  scenes.push({
    id: 'tribute',
    duration: 5,
    sounds: [{ at: 1.08, play: () => playImpact('j', { type: '长胶' }) }],
    text:
      '<div class="honor"><div class="emblem">' +
      icon('bat') +
      '</div>' +
      '<div class="dedication">致敬仍然在坚持的削球手，<strong>削球不死！</strong></div>' +
      '<div class="signature">TheChopper</div></div>',
  })
  return scenes
}
function startEnding() {
  if (!game?.paris || !outcome?.win || film) return
  clearMovement()
  cancelAnimationFrame(raf)
  stopCrowd()
  hide()
  preloadEnding()
  paused = true
  play.classList.add('cinematic')
  epilogue.hidden = false
  epilogue.innerHTML =
    '<div class="scene" aria-live="polite"></div><div class="filmTools">' +
    btn('暂停', 'filmPause') +
    btn('下一幕', 'filmNext') +
    btn('跳过', 'filmSkip') +
    '</div><div class="filmProgress"></div>'
  const scenes = endingScenes(game)
  film = {
    scenes,
    index: -1,
    node: epilogue.querySelector('.scene'),
    progress: epilogue.querySelector('.filmProgress'),
    total: scenes.reduce((sum, s) => sum + s.duration, 0),
    offset: 0,
    paused: false,
  }
  nextScene()
}
function nextScene() {
  if (!film) return
  cancelAnimationFrame(film.raf)
  if (film.scene) film.offset += film.scene.duration
  const scene = film.scenes[++film.index]
  if (!scene) return finishEnding()
  film.scene = scene
  film.node.className = 'scene ' + scene.id
  film.node.innerHTML = scene.text
  if (scene.picture) film.node.prepend(scene.picture)
  if (scene.id === 'tribute') epilogue.querySelector('[data-do="filmNext"]').hidden = true
  // While paused, step directly to a readable frame instead of a black fade.
  film.clock = film.paused ? 1.35 : 0
  film.cue = scene.sounds.filter((cue) => cue.at < film.clock).length
  film.last = performance.now()
  drawEnding()
  if (!film.paused) film.raf = requestAnimationFrame(endingLoop)
}
function drawEnding() {
  const { clock, scene, node, offset, total } = film
  const fadeOut = easePose((scene.duration - clock) / 0.38)
  const fadeIn = easePose(clock / 0.42)
  const enter = easePose((clock - 0.14) / 0.46)
  if (scene.id === 'replay') {
    const replay = replayFrame(game, clock)
    renderGame(replay.frame, null, replay)
    node.style.opacity = 1
    canvas.style.opacity = fadeOut
  } else {
    canvas.style.opacity = 0
    node.style.opacity = Math.min(fadeIn, fadeOut)
  }
  node.style.setProperty('--enter', enter)
  node.style.setProperty('--stamp', easePose((clock - 0.95) / 0.29))
  film.progress.style.transform = 'scaleX(' + (clock + offset) / total + ')'
}
function endingLoop(now) {
  if (!film || film.paused) return
  film.clock += clamp((now - film.last) / 1000, 0, 0.1)
  film.last = now
  if (film.clock >= film.scene.duration) return nextScene()
  const sounds = film.scene.sounds
  while (film.cue < sounds.length && film.clock >= sounds[film.cue].at) sounds[film.cue++].play()
  drawEnding()
  film.raf = requestAnimationFrame(endingLoop)
}
function pauseEnding() {
  if (!film) return
  film.paused = !film.paused
  epilogue.querySelector('[data-do="filmPause"]').textContent = film.paused ? '继续' : '暂停'
  cancelAnimationFrame(film.raf)
  if (film.paused) stopCrowd()
  else {
    film.last = performance.now()
    film.raf = requestAnimationFrame(endingLoop)
  }
}
function finishEnding() {
  if (!film) return
  cancelAnimationFrame(film.raf)
  film = null
  stopCrowd()
  epilogue.hidden = true
  epilogue.replaceChildren()
  canvas.style.opacity = ''
  play.classList.remove('cinematic')
  renderGame(game)
  ui(game)
  show('result')
}
