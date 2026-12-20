'use strict'
// All poses are in the athlete's frame, +x to the right hand, +y down.
// Only the camera mirrors the opponent. A backhand never changes arms.
const easePose = (n) => {
  const t = clamp(n, 0, 1)
  return t * t * (3 - 2 * t)
}
function strokeStyle(ball) {
  if (ball.serving) return 'serve'
  if (ball.stroke) return ball.stroke
  if (ball.key === 'o') return 'lob'
  if (ball.key === 'h') return 'side'
  if (ball.key === 'b') return 'drive'
  if (ball.key === 'i' || ball.key === 'm') return 'flick'
  if (['u', 'n', 'y'].includes(ball.key) || ['短球', '劈长', '侧下'].includes(ball.label)) return 'touch'
  if (ball.chance) return 'block'
  if (ball.key === 'x' || ball.overhead) return 'smash'
  if (ball.key === 'p' || ball.label === '高吊') return 'loop'
  if (ball.label === '平击') return 'punch'
  if (ball.offensive || ball.speed > 50 || ball.label === '侧上') return 'drive'
  return ball.zone === 0 ? 'quick' : 'chop'
}
function plannedStroke(key, zone) {
  return strokeStyle({ key, zone, offensive: attackKeys.includes(key) })
}
function rivalStyle(g) {
  if (g.f.plan) return g.f.plan.ball.stroke
  if (g.f.ball.key === 'o') return 'smash'
  if (g.ai === 5) return 'chop'
  if (g.ai === 2) return 'punch'
  if (g.ai === 1) return Math.floor(g.rally / 2) % 2 ? 'touch' : 'loop'
  if (g.ai === 4 && Math.floor(g.rally / 2) !== 1) return 'touch'
  return 'drive'
}
// The bat's center and handle angle at load, contact and finish. Offsets are
// relative to the impact point so a low ball produces a lower stroke too.
// Times (seconds) allow small, quick wrist actions and longer full swings.
function batPath(kind, back) {
  switch (kind) {
    case 'chop':
      return back
        ? { load: [-15, -45, 0.63], hit: 1.14, finish: [-21, 59, 2.01], time: 0.19 }
        : { load: [1, -44, 0.58], hit: 1.08, finish: [-32, 59, 2.06], time: 0.2 }
    case 'side':
      return { load: [-14, -36, 0.54], hit: 1.21, finish: [-52, 55, 2.28], time: 0.2 }
    case 'quick':
      return { load: [-8, -26, 0.73], hit: 1.2, finish: [-14, 39, 1.89], time: 0.125 }
    case 'touch':
      return { load: [-13, -12, 1.02], hit: 1.34, finish: [-8, 21, 1.74], time: 0.12 }
    case 'flick':
      return { load: [-20, 26, 1.86], hit: 1.09, finish: [-15, -34, 0.62], time: 0.115 }
    case 'punch':
      return { load: [back ? -17 : 5, 23, 1.55], hit: 1.06, finish: [-25, -16, 0.47], time: 0.12 }
    case 'lob':
      return { load: [0, 39, 1.83], hit: 1.38, finish: [-9, -46, 0.42], time: 0.22 }
    case 'loop':
      return { load: [back ? -17 : 6, 46, 2.15], hit: 1.26, finish: [-36, -54, 0.44], time: 0.22 }
    case 'smash':
      return { load: [13, -22, 0.44], hit: 0.97, finish: [-82, 78, 1.9], time: 0.17 }
    case 'drive':
      return back
        ? { load: [-25, 27, 1.9], hit: 1.1, finish: [-15, -32, 0.68], time: 0.14 }
        : { load: [11, 40, 1.84], hit: 1.24, finish: [-41, -46, 0.29], time: 0.17 }
    case 'serve':
      return { load: [51, 47, 1.56], hit: 1.18, finish: [-54, 24, 1.92], time: 0.15 }
    default:
      return { load: [-7, 6, 1.26], hit: 1.07, finish: [-8, -12, 0.8], time: 0.135 }
  }
}
// Find an elbow on the bent, lower side of the shoulder-to-wrist line.
// The available length foreshortens as the upper arm comes toward the table.
function playingElbow(shoulder, wrist, cross) {
  const x = wrist[0] - shoulder[0],
    y = wrist[1] - shoulder[1]
  const length = Math.hypot(x, y)
  const bend = Math.sqrt(Math.max(0, 42 ** 2 - (length * 0.5) ** 2))
  const dx = (1 - cross) * 0.46 + cross * 0.18 - y / 178
  const dy = 0.72 - Math.abs(y) / 165
  return [shoulder[0] + x * 0.47 + dx * bend, shoulder[1] + y * 0.47 + dy * bend]
}
function athletePose(t, front, feet, stroke) {
  const { stride = 0, lateral = 0, forward = 0, air = 0, landing = 0 } = feet || {}
  const { kind = 'chop', back = false, time = -1, dx = 0, dy = 0, waiting = false } = stroke || {}
  const path = batPath(kind, back)
  const side = back ? -1 : 1
  const cut = ['chop', 'side', 'quick'].includes(kind)
  const compact = ['quick', 'flick', 'touch', 'punch', 'block'].includes(kind)
  const smash = kind === 'smash'
  const serve = kind === 'serve'
  const loadTime = compact ? 0.35 : 0.46
  const drawTime = compact ? 0.095 : 0.14
  const release = path.time
  const recover = easePose((time - release * 0.8) / (compact ? 0.23 : 0.32))
  const set = easePose((time + loadTime) / (loadTime - drawTime)) * (1 - recover)
  const turnIn = easePose((time + drawTime * 1.35) / (drawTime * 1.35 + release * 0.78))
  const swing = clamp(1 + time / drawTime, 0, 1) * (waiting ? 0.67 : 1)
  const follow = clamp(time / release, 0, 1)
  const cross = back ? set : 0
  // Let a committed swing take priority over the hop so the racket still
  // meets the ball exactly. The trailing foot tucks up even at contact.
  const free = waiting || (serve && stroke.toss === 0) ? 1 : 1 - set
  const lift = 17 * air * free
  const travel = Math.min(1, Math.hypot(lateral, forward)) * free
  const step = Math.sin(stride) * travel * (1 - air)
  const bob = 1.7 * Math.sin(t * 5) * (1 - set) - Math.abs(step) * 4

  // Place the feet first. Step around a forced forehand or into the court
  // for a short ball instead of pulling a hand through the body or stretching it.
  const high = smash ? -133 : front ? -103 : -93
  const advance = stroke?.advance ?? Infinity
  const ty = Math.max(front ? -134 : -169, Math.min(clamp(dy, high, -80), dy + advance))
  const stretch = Math.max(0, high - ty)
  const tx = serve
    ? 79
    : side * (clamp(side * dx, front ? 102 : 82, back ? 104 : 108) - Math.min(stretch * 0.2, 11))
  // Reading a shot may turn the shoulders, but the feet stay planted until
  // the player actually chooses a stroke or gives movement input.
  const rootX = waiting ? 0 : (dx - tx) * set
  const plantedY = waiting ? 0 : (dy - ty) * set
  const rootY = plantedY - lift
  const reach = clamp((Math.abs(rootX) + Math.abs(plantedY) * 0.4) / 135, 0, 1)
  const drive = (compact ? 0.55 : 1) * set
  const load = drive * (1 - turnIn)
  const finish = drive * turnIn
  const lunge = front ? 0 : clamp(stretch - 24, 0, 29) * set
  const jump = lift + Math.max(0, -plantedY - advance)
  const sit = (cut ? 8 : 4) * finish + 7 * load + 2 * reach - lunge * 0.62 + landing * free * 7
  const transfer = side * (load * 10 - finish * (back ? 5 : 11))
  const push = lateral * air * free
  const hip = [transfer + lateral * (1 - set) * 6 + push * 8, -52 + sit + bob]
  const split = 33 + set * 8 + reach * 8 + Math.abs(step) * 5 + landing * 5 - air * 4
  const lead = (back || kind === 'flick' || kind === 'touch' ? 1 : -1) * set
  const takingStep = waiting ? 0 : clamp(Math.hypot(dx - tx, dy - ty) / 105, 0, 1)
  const shoes = [-1, 1].map((s) => {
    const plant = (front ? 1 : -1) * s * lead
    const leading = Math.abs(dx - tx) > 45 ? Math.sign(dx - tx) : back ? 1 : -1
    const phase = clamp(set * 2 - (s === leading ? 0 : 1), 0, 1)
    const strideLift = Math.max(0, step * s) * 10 + takingStep * Math.sin(phase * Math.PI) * 11
    const tuck = air * Math.max(2, 10 - s * (lateral * 10 + forward * 3))
    return [s * split + lateral * step * s * 10, plant * (6 + reach * 6) - strideLift - tuck]
  })

  // Hips lead the shoulders. For a backhand the hitting shoulder stays
  // forward and the free arm opens out behind the left side for balance.
  const turn = back ? -set * (1 - turnIn * 0.28) : load - finish * (cut ? 0.31 : 0.87)
  const lean = side * (compact || serve ? 9 : 13) * set + lateral * (1 - set) * 8 - transfer * 0.36 + push * 8
  const chest = [hip[0] + lean, hip[1] - 31 + set * 2 - lunge * 0.38]
  const slope = -side * (cut ? 5 : -4) * (load - finish) + lateral * (1 - set) * 3 + push * 2.5
  const half = 26 - 12 * Math.abs(turn) - 7 * cross
  const shoulder = [
    chest[0] + half - cross * Math.min(8, stretch * 0.16),
    chest[1] + slope - cross * (front ? -2 : 6),
  ]
  const freeShoulder = [chest[0] - half, chest[1] - slope]
  let freeElbow = [chest[0] - 49 - set * 11, chest[1] + 19 - load * 14]
  let freeHand = [chest[0] - 58 - load * 11 + finish * 14, chest[1] - 4 - load * 22 + Math.abs(step) * 5]
  if (back) {
    // Drop the free hand below the racket, then tuck it in as the
    // forearm cuts through. Keep the two hands apart on the way back.
    const tuck = cut || kind === 'touch' ? easePose(time / (release * 0.72)) : 0
    freeElbow[0] = mix(freeElbow[0], chest[0] - 36 + tuck * 15, cross)
    freeElbow[1] = mix(freeElbow[1], chest[1] + 24, cross)
    freeHand[0] = mix(freeHand[0], chest[0] - 55 + tuck * 44, cross)
    freeHand[1] = mix(freeHand[1], chest[1] + 26 + load * 6 - tuck * 30, cross)
  }
  const toss = stroke?.toss ?? 1
  const palm = serve ? 1 - easePose((toss - 0.2) / 0.49) : 0
  if (palm) {
    const tossLift = Math.sin(toss * Math.PI) * 18
    freeHand = [mix(freeHand[0], tx, palm), mix(freeHand[1], ty + (front ? 19 : 22) - tossLift + lift, palm)]
    freeElbow = [mix(freeElbow[0], tx * 0.52, palm), mix(freeElbow[1], chest[1] + 20 - tossLift, palm)]
  }

  // Racket tip follows the wrist, staying on the table side throughout.
  // Work backward from its center so it hits the engine's projected ball
  // exactly at time zero, even for an early input, pivot or extreme save.
  // Cubic interpolation with matching velocity through contact.
  const through = (i, center) => {
    const start = path.load[i],
      end = path.finish[i]
    const speed = ((end - start) * 1.6) / (drawTime + release)
    if (time < 0 || waiting)
      return mix(start, center, easePose(swing)) - speed * drawTime * swing ** 2 * (1 - swing)
    return mix(center, end, easePose(follow)) + speed * release * follow * (1 - follow) ** 2
  }
  const angle = mix(0.67, side * through(2, path.hit), set)
  const batX = mix(65, tx + side * through(0, 0), set)
  const batY = mix(-101 + bob, ty + through(1, 0), set)
  const pass = easePose(1 - Math.abs(batX) / 70) * cross
  const wrist = [batX - 32 * Math.sin(angle), mix(batY + 32 * Math.cos(angle), chest[1] + 12, pass)]
  // Keep the backswing and finish inside the same reach as the contact pose.
  const length = Math.hypot(wrist[0] - shoulder[0], wrist[1] - shoulder[1])
  if (length > 86) {
    wrist[0] = mix(shoulder[0], wrist[0], 86 / length)
    wrist[1] = mix(shoulder[1], wrist[1], 86 / length)
  }
  const elbow = playingElbow(shoulder, wrist, cross)
  const tilt = slope * 0.011 + side * set * 0.065 + Math.sin(t * 4) * 0.018 * (1 - set) + push * 0.12
  const head = [chest[0] - lean * 0.67, chest[1] - 43 + set]
  return {
    rootX,
    rootY,
    hip,
    shoes,
    turn,
    chest,
    slope,
    head,
    tilt,
    gaze: side * set,
    shoulder,
    elbow,
    wrist,
    freeShoulder,
    freeElbow,
    freeHand,
    angle,
    cross,
    set,
    palm,
    jump,
  }
}

// Blend a change of intention (for instance a late forehand pivot) from the
// actual previous pose. The feet unweight in sequence instead of sliding together.
function changeStance(from, to, phase) {
  const k = easePose(phase)
  const pair = (a, b) => [mix(a[0], b[0], k), mix(a[1], b[1], k)]
  const pose = { ...to }
  for (const key of [
    'rootX',
    'rootY',
    'turn',
    'slope',
    'tilt',
    'gaze',
    'angle',
    'cross',
    'set',
    'palm',
    'jump',
  ])
    pose[key] = mix(from[key], to[key], k)
  for (const key of ['hip', 'chest', 'head', 'shoulder', 'wrist', 'freeShoulder', 'freeElbow', 'freeHand'])
    pose[key] = pair(from[key], to[key])
  const lunge = clamp((to.rootX - from.rootX) / 95, -1, 1)
  pose.shoes = to.shoes.map((shoe, i) => {
    const [x, y] = pair(from.shoes[i], shoe)
    const foot = i ? 1 : -1
    const half = lunge * foot > 0 ? 0 : 1
    const up = Math.sin(Math.PI * clamp(phase * 2 - half, 0, 1))
    return [x + foot * Math.sin(Math.PI * k) * 10 * Math.abs(lunge), y - 13 * up * Math.abs(lunge)]
  })
  pose.elbow = playingElbow(pose.shoulder, pose.wrist, pose.cross)
  return pose
}
