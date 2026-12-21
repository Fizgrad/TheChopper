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
  if (ball.key === 'b') return ball.type && ball.type !== '反胶' ? 'punch' : 'drive'
  if (ball.key === 'i' || ball.key === 'm') return 'flick'
  if (['u', 'n', 'y'].includes(ball.key) || ['短球', '劈长', '侧下'].includes(ball.label)) return 'touch'
  if (ball.chance && !ball.key) return 'block'
  if (ball.key === 'x' || ball.overhead) return 'smash'
  if (ball.key === 'p' || ball.label === '高吊') return 'loop'
  if (ball.label === '平击') return 'punch'
  if (ball.offensive || ball.speed > 50 || ball.label === '侧上') return 'drive'
  return ball.zone === 0 ? 'quick' : 'chop'
}
function plannedStroke(key, zone, type) {
  return strokeStyle({ key, zone, type, offensive: attackKeys.includes(key) })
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
// The approach and the follow-through use the same action, even when the
// opponent only announces a family of strokes. Positive offsets are outside
// the playing shoulder. The mirror for a backhand is applied in athletePose.
function strokeAction(ball, flipped = false) {
  if (ball.serving) return ball.key || ball.voice || ' '
  if (ball.pivot) return 'v'
  if (ball.key === 'i' && (ball.label === '反手拧拉' || (flipped && ball.type === '反胶'))) return 'twist'
  if (ball.key === 'y' && ball.type === '反胶') return 'push'
  if (ball.key === 'u' && (ball.label === '磕' || (ball.zone === 0 && ball.type && ball.type !== '反胶')))
    return 'knock'
  if (ball.key) return ball.key
  if (ball.voice === 'n' || ball.voice === 'k') return ball.voice
  if (ball.stroke === 'touch') return ball.depth < 0.44 ? 'u' : 'push'
  if (ball.stroke === 'flick' && ball.label === '反手拧拉') return 'twist'
  return ''
}
// Blade centre (x, y) relative to contact, handle angle in radians. The
// two times are the acceleration and follow-through in seconds. Face is
// the visible width of the rubber at the three corresponding instants.
function pathSpec(load, hit, finish, draw, time, face) {
  return { load, hit, finish, draw, time, face }
}
const strokes = {
  foreChop: pathSpec([10, -47, 0.53], 1.16, [-52, 58, 2.15], 0.153, 0.209, [0.9, 0.62, 0.36]),
  backChop: pathSpec([-20, -48, 0.69], 1.21, [-26, 62, 2.12], 0.145, 0.191, [0.91, 0.69, 0.42]),
  float: pathSpec([-20, -48, 0.69], 1.25, [-16, 37, 1.62], 0.145, 0.16, [0.91, 0.54, 0.48]),
  foreFloat: pathSpec([10, -47, 0.53], 1.17, [-25, 34, 1.57], 0.153, 0.168, [0.9, 0.56, 0.44]),
  side: pathSpec([3, -37, 0.74], 1.32, [-68, 44, 2.47], 0.15, 0.216, [0.83, 0.59, 0.95]),
  quick: pathSpec([-11, -28, 0.79], 1.22, [-16, 34, 1.83], 0.091, 0.115, [0.89, 0.73, 0.51]),
  lob: pathSpec([1, 46, 2], 1.42, [-22, -65, 0.38], 0.155, 0.229, [0.81, 0.46, 0.92]),
  drive: pathSpec([15, 45, 1.98], 1.19, [-58, -55, 0.22], 0.141, 0.171, [0.64, 0.81, 0.44]),
  rip: pathSpec([-36, 24, 1.89], 1.13, [17, -33, 0.49], 0.095, 0.119, [0.44, 0.78, 0.9]),
  pivot: pathSpec([19, 44, 2.08], 1.16, [-61, -68, 0.06], 0.154, 0.194, [0.38, 0.84, 0.47]),
  loop: pathSpec([6, 56, 2.31], 1.29, [-30, -71, 0.09], 0.17, 0.219, [0.63, 0.9, 0.36]),
  smash: pathSpec([9, -49, 0.4], 0.98, [-81, 83, 2.09], 0.156, 0.185, [0.62, 0.99, 0.48]),
  punch: pathSpec([-12, 11, 1.34], 1.14, [15, -11, 0.98], 0.078, 0.096, [0.65, 0.95, 0.7]),
  block: pathSpec([-9, 5, 1.07], 0.94, [-4, 2, 0.86], 0.07, 0.097, [0.76, 0.97, 0.92]),
  flick: pathSpec([-33, 27, 2.2], 1.08, [9, -42, 0.4], 0.102, 0.122, [0.31, 0.76, 0.98]),
  twist: pathSpec([-26, 32, 2.61], 1.28, [12, -48, 0.27], 0.112, 0.142, [0.29, 0.61, 0.87]),
  scrape: pathSpec([-16, 19, 1.96], 1.26, [-23, -36, 0.64], 0.099, 0.126, [0.59, 0.86, 0.43]),
  touch: pathSpec([-13, -10, 1.22], 1.46, [-7, 10, 1.6], 0.102, 0.107, [0.56, 0.32, 0.3]),
  knock: pathSpec([-7, -21, 0.87], 1.16, [-10, 22, 1.48], 0.082, 0.092, [0.91, 0.84, 0.57]),
  arch: pathSpec([-24, 5, 1.04], 1.24, [12, -9, 1.35], 0.109, 0.151, [0.62, 0.92, 0.95]),
  push: pathSpec([-21, -22, 0.99], 1.39, [-6, 33, 1.85], 0.124, 0.149, [0.8, 0.41, 0.3]),
  swipe: pathSpec([14, -12, 0.91], 1.51, [-59, 11, 2.44], 0.114, 0.154, [0.41, 0.58, 0.83]),
  serve: pathSpec([31, -18, 0.76], 1.27, [-23, 15, 1.77], 0.125, 0.135, [0.61, 0.82, 0.58]),
  hookDown: pathSpec([-18, -5, 1.82], 1.51, [33, 30, 1.07], 0.118, 0.147, [0.42, 0.38, 0.89]),
  hookUp: pathSpec([-18, -5, 1.82], 1.33, [33, -27, 0.5], 0.118, 0.147, [0.42, 0.69, 0.96]),
  deadServe: pathSpec([33, -26, 0.77], 1.22, [-30, 8, 1.66], 0.127, 0.134, [0.84, 0.94, 0.69]),
  fastServe: pathSpec([44, 13, 1.81], 1.18, [-55, -31, 0.33], 0.142, 0.162, [0.56, 0.85, 0.34]),
}
function batPath(kind, back, action) {
  if (kind === 'serve')
    return (
      { 1: strokes.hookDown, 2: strokes.deadServe, 3: strokes.fastServe, 4: strokes.hookUp }[action] ||
      strokes.serve
    )
  if (kind === 'chop') {
    if (action === 'k') return back ? strokes.float : strokes.foreFloat
    return back ? strokes.backChop : strokes.foreChop
  }
  if (kind === 'drive') return back ? strokes.rip : action === 'v' ? strokes.pivot : strokes.drive
  if (kind === 'touch')
    return (
      { n: strokes.swipe, y: strokes.arch, push: strokes.push, knock: strokes.knock }[action] || strokes.touch
    )
  if (kind === 'flick')
    return action === 'm' ? strokes.scrape : action === 'twist' ? strokes.twist : strokes.flick
  return strokes[kind] || strokes.block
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
// The feet arrive before the blade accelerates. Hips, shoulders and wrist
// release in sequence. There is no change to a player's logical position.
function athletePose(t, front, feet, stroke) {
  const { stride = 0, lateral = 0, forward = 0, air = 0, landing = 0 } = feet || {}
  const {
    kind = 'chop',
    back = false,
    action = '',
    time = -1,
    dx = 0,
    dy = 0,
    waiting = false,
  } = stroke || {}
  const path = batPath(kind, back, action)
  const side = back ? -1 : 1
  const cut = ['chop', 'side', 'quick'].includes(kind)
  const table = kind === 'touch' || kind === 'flick'
  const compact = table || ['quick', 'punch', 'block'].includes(kind)
  const smash = kind === 'smash'
  const serve = kind === 'serve'
  const pivot = action === 'v'
  const highLoop = kind === 'loop'
  const lifting = highLoop || kind === 'lob'
  const toss = stroke?.toss ?? 1
  const draw = path.draw
  const release = path.time
  const loadTime = pivot ? 0.5 : compact ? 0.345 : 0.46
  const recover = easePose((time - release * 0.84) / (compact ? 0.23 : serve ? 0.24 : 0.325))
  const collect = serve ? 1 : easePose((time + loadTime) / (loadTime - draw))
  const set = collect * (1 - recover)
  const wind = waiting ? Math.min(time, -draw * 0.57) : time
  const hips = easePose((wind + draw * 1.31) / (draw * 1.31 + release * 0.39))
  const turnIn = easePose((wind + draw * 0.85) / (draw * 0.85 + release * 0.67))
  const swing = clamp(1 + wind / draw, 0, 1)
  const follow = clamp(wind / release, 0, 1)
  const cross = back ? set : 0
  const free = waiting || (serve && toss === 0) ? 1 : 1 - set
  const lift = 17 * air * free
  const travel = Math.min(1, Math.hypot(lateral, forward)) * free
  const step = Math.sin(stride) * travel * (1 - air)
  const splitStep = Math.max(0, Math.cos(stride * 2)) * travel * 3
  const bob = (Math.sin(t * 4.6) * 1.65 - splitStep) * (1 - set)
  const high = smash ? -133 : front ? -103 : -93
  const advance = stroke?.advance ?? Infinity
  const ty = Math.max(front ? -134 : -169, Math.min(clamp(dy, high, -80), dy + advance))
  const stretch = Math.max(0, high - ty)
  const inside = compact ? 77 : front ? 96 : 84
  const tx = serve ? 87 : side * (clamp(side * dx, inside, back ? 103 : 108) - Math.min(stretch * 0.22, 10))
  const shift = waiting ? 0 : dx - tx
  const approach = waiting ? 0 : dy - ty
  const rootX = shift * set
  const plantedY = approach * set
  const rootY = plantedY - lift
  const reach = clamp((Math.abs(rootX) + Math.abs(plantedY) * 0.4) / 135, 0, 1)
  const power = compact ? 0.5 : pivot || smash ? 1.16 : 1
  const load = set * (1 - turnIn)
  const finish = set * turnIn
  const lunge = front ? 0 : clamp(stretch - 24, 0, 29) * set
  const jump = lift + Math.max(0, -plantedY - advance)
  // Dip over the palm, rise with the toss and fold back into the serve.
  const tossRise = serve ? 4 * toss * (1 - toss) : 0
  const sink = serve
    ? 14 - 12 * tossRise - 5 * hips
    : cut
      ? 6 + 10 * turnIn
      : table
        ? 10
        : lifting
          ? 16 - 21 * hips
          : smash
            ? 7 - 12 * hips
            : 10 - 11 * hips
  const sit = sink * set + reach * 4 - lunge * 0.62 + landing * free * 8 + Math.abs(step) * 2
  const transfer = side * set * power * (13 - hips * (back ? 17 : 24))
  const push = lateral * air * free
  const hip = [transfer + lateral * free * 7 + push * 8, -55 + sit + bob]
  const split =
    35 +
    set * (pivot ? 17 : cut ? 14 : table ? 6 : 10) +
    reach * 7 +
    Math.abs(step) * 5 +
    landing * 4 -
    air * 5
  const lead = (back || table ? 1 : -1) * set
  const steps = waiting ? 0 : clamp(Math.hypot(shift, approach) / 85 + (table || pivot ? 0.63 : 0.23), 0, 1)
  const firstFoot = pivot ? -1 : Math.abs(shift) > 45 ? Math.sign(shift) : back || table ? 1 : -1
  const shoes = [-1, 1].map((s) => {
    const plant = (front ? 1 : -1) * s * lead
    const phase = easePose((set - (s === firstFoot ? 0 : 0.41)) / 0.59)
    const strideLift = Math.max(0, step * s) * 11 + steps * Math.sin(phase * Math.PI) * 12
    const tuck = air * Math.max(2, 10 - s * (lateral * 10 + forward * 3))
    const toe = s === side ? power * finish * (cut ? 2 : 7) : 0
    const x = s * split + lateral * step * s * 12 + clamp(shift * (phase - set), -15, 15)
    const y =
      plant * (table ? 13 : 7 + reach * 5) -
      strideLift -
      tuck -
      toe +
      clamp(approach * (phase - set), -12, 12)
    return [x, y]
  })
  const knees = shoes.map(([x, y], i) => {
    const s = i ? 1 : -1
    const brace = (s * transfer) / 14
    const flex = clamp((sit + 3 * brace + 0.2 * Math.max(0, -y)) / 18, 0, 1)
    return [
      mix(hip[0] + s * 16, x, 0.58) + s * (4 + flex * 7) + 4 * push,
      mix(hip[1], y, 0.51) + (front ? 1 : -1) * flex * 6,
    ]
  })
  const ankles = [-1, 1].map(
    (s) =>
      s * (0.09 + (s === firstFoot ? 0.19 : -0.12) * set + (s === side ? -finish * power * 0.22 : 0)) +
      step * 0.19,
  )

  // Keep the hitting shoulder in front on a backhand. The free arm opens
  // opposite the swing, then folds in for the next split step.
  const turn = back ? -set * (0.98 - turnIn * 0.38) : power * (load - finish * (cut ? 0.5 : 0.92))
  const lean =
    side * (table ? 16 : serve ? 19 - 9 * tossRise : cut ? 18 : 13) * set +
    lateral * free * 9 -
    transfer * 0.38 +
    push * 8
  const chest = [hip[0] + lean, hip[1] - 32 + set * (table ? 4 : 1) - lunge * 0.38]
  const slope = -side * (cut || smash ? 7 : -7) * (load - finish) + lateral * free * 3 + push * 2.5
  const half = 26 - 12 * Math.abs(turn) - 7 * cross
  const shoulder = [
    chest[0] + half - cross * Math.min(9, stretch * 0.16),
    chest[1] + slope - cross * (front ? -2 : 6),
  ]
  const freeShoulder = [chest[0] - half, chest[1] - slope]
  const open = table ? 21 * set : cut ? 21 * finish : 19 * load
  let freeElbow = [chest[0] - 47 - open * 0.73, chest[1] + 18 - open * 0.89]
  let freeHand = [
    chest[0] - 54 - open * 1.42 + (cut ? 0 : 19 * finish),
    chest[1] - 8 - open * 1.17 + step * 6,
  ]
  if (back) {
    const raised = cut ? easePose((wind - 0.012) / (release * 0.87)) : 0
    const clear = cut ? easePose((wind + 0.05) / 0.14) : kind === 'lob' ? 0.76 : 0
    freeElbow[0] = mix(freeElbow[0], chest[0] - 37 + raised * 8, cross)
    freeElbow[1] = mix(freeElbow[1], chest[1] + 23 - raised * 30, cross)
    freeHand[0] = mix(freeHand[0], chest[0] - 49 + clear * 41, cross)
    const offset = kind === 'lob' ? -34 + 67 * turnIn : 34 + load * 5 - raised * 66
    freeHand[1] = mix(freeHand[1], chest[1] + offset, cross) + Math.sin(Math.PI * cross) * 12
    // As the playing shoulder goes down across the front of the body,
    // open the other arm back and up for balance. Keep the close block small.
    if (cut && !compact) {
      const reachBack = easePose((wind + draw * 0.45) / (release + draw * 0.08)) * cross
      freeShoulder[0] += 10 * reachBack
      freeElbow[0] += 64 * reachBack
      freeHand[0] += 82 * reachBack
      freeHand[1] += 9 * reachBack
    }
    if (kind === 'lob') freeElbow[1] -= 27 * load
  }
  const palm = serve ? 1 - easePose((toss - 0.1) / 0.45) : 0
  if (palm) {
    const tossLift = Math.sin(toss * Math.PI) * 18 - Math.sin(palm * Math.PI) * 20
    freeHand = [mix(freeHand[0], tx, palm), mix(freeHand[1], ty + (front ? 19 : 22) - tossLift + lift, palm)]
    freeElbow = [mix(freeElbow[0], tx * 0.45, palm), mix(freeElbow[1], chest[1] + 24 - tossLift, palm)]
  }

  // Each cubic passes through contact with a shared tangent. Let the wrist
  // accelerate last and change the blade's pitch separately from arm speed.
  function through(i, center) {
    const a = path.load[i],
      b = path.finish[i]
    const speed = i === 2 ? ((b - a) * 1.9) / (draw + release) : ((b - a) * 1.67) / (draw + release)
    if (wind < 0) return mix(a, center, easePose(swing)) - speed * draw * swing ** 2 * (1 - swing)
    return mix(center, b, easePose(follow)) + speed * release * follow * (1 - follow) ** 2
  }
  const windup = wind < 0 ? swing : follow
  const bow = Math.sin(windup * Math.PI) ** 2
  const scoop = action === 'twist' || kind === 'side' ? 10 : kind === 'flick' ? 5 : 0
  const face =
    wind < 0
      ? mix(path.face[0], path.face[1], easePose(swing))
      : mix(path.face[1], path.face[2], easePose(follow))
  const blade = mix(0.86, face, set)
  const inward = action === 'v' || smash ? 12 : 6
  const sweep = wind < 0 ? -scoop : cut ? 8 : inward
  // Carry the racket above the open palm until the toss has left the hand.
  const cradle = serve ? 1 - easePose((toss - 0.2) / 0.45) : 0
  const roll = Math.sin((stroke?.twiddle || 0) * Math.PI)
  const angle = mix(
    0.73 + step * 0.12 + roll * 0.61,
    mix(side * (through(2, path.hit) + (wind < 0 ? 1 : -1) * bow * 0.11), 1.14, cradle),
    set,
  )
  const batX = mix(58 + step * 6 + roll * 24, tx + mix(side * (through(0, 0) + sweep * bow), 38, cradle), set)
  const batY = mix(
    -108 + bob - Math.abs(step) * 6 + roll * 16,
    ty + mix(through(1, 0) + bow * (wind < 0 ? scoop : cut ? 4 : -3), -28, cradle),
    set,
  )
  const pass = easePose(1 - Math.abs(batX) / 65) * cross * (1 - set)
  const wrist = [batX - 32 * Math.sin(angle), mix(batY + 32 * Math.cos(angle), chest[1] + 9, pass)]
  // The elbow stays below the racket on a high load. At a long reach,
  // straighten the arm instead of detaching it from the shoulder.
  const length = Math.hypot(wrist[0] - shoulder[0], wrist[1] - shoulder[1])
  if (length > 86) {
    wrist[0] = mix(shoulder[0], wrist[0], 86 / length)
    wrist[1] = mix(shoulder[1], wrist[1], 86 / length)
  }
  const elbow = playingElbow(shoulder, wrist, cross)
  const tilt =
    slope * 0.013 + side * set * (cut ? 0.14 : 0.077) + Math.sin(t * 4) * 0.019 * (1 - set) + push * 0.12
  const head = [
    chest[0] - lean * 0.51 + side * (load - finish) * 3,
    chest[1] - 46 + set * (table || cut ? 5 : 2),
  ]
  const gaze = side * set * (1 - 0.53 * easePose(follow))
  const look =
    set *
    (serve
      ? 0.6 - Math.sin(toss * Math.PI) * 1.7
      : smash
        ? -0.66
        : cut
          ? 0.18 + 0.74 * turnIn
          : table
            ? 0.67
            : 0.34 - 0.52 * turnIn)
  return {
    rootX,
    rootY,
    hip,
    shoes,
    knees,
    ankles,
    turn,
    chest,
    slope,
    head,
    tilt,
    gaze,
    look,
    shoulder,
    elbow,
    wrist,
    freeShoulder,
    freeElbow,
    freeHand,
    angle,
    blade,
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
    'look',
    'angle',
    'blade',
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
  pose.knees = to.knees.map((knee, i) => pair(from.knees[i], knee))
  pose.ankles = pair(from.ankles, to.ankles)
  pose.elbow = playingElbow(pose.shoulder, pose.wrist, pose.cross)
  return pose
}
