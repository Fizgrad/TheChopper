'use strict'
// A friendly match has one receiver at any instant. That device judges contact
// against the same timing window it displays. Only the receiver may send the
// next stroke or concede this point. Neither peer sends a score or a save.
const duelTints = [
  ['红方', '#ed3240', '#19233e'],
  ['蓝方', '#236bea', '#533234'],
]
const duelRange = (n, a, b) => Number.isFinite(n) && n >= a && n <= b
const duelPoseOK = (v) =>
  Array.isArray(v) &&
  v.length === 7 &&
  duelRange(v[0], -courtLimit, courtLimit) &&
  duelRange(v[1], 0, 2) &&
  duelRange(v[2], 0, 100) &&
  duelRange(v[3], 0, 100) &&
  typeof v[4] === 'boolean' &&
  duelRange(v[5], 0, 1) &&
  duelRange(v[6], 0, 1)

// The wire format only accepts known strokes and bounded physical quantities.
// In particular, names, labels, action bindings and HTML never come from a peer.
function duelBall(raw, serving) {
  if (!raw || typeof raw !== 'object') return null
  const { key, speed, spin, side, arc, wobble, depth, quality, back, type, thick, zone, chance, chanceHit } =
    raw
  if (
    typeof key !== 'string' ||
    !(serving ? key === ' ' || serveKeys.includes(key) : Object.hasOwn(shots, key)) ||
    !duelRange(speed, 1, 220) ||
    !duelRange(spin, -10000, 10000) ||
    !duelRange(side, -6000, 6000) ||
    !duelRange(arc, 0.1, 2) ||
    !duelRange(wobble, 0, 2) ||
    !duelRange(depth, 0.16, 0.97) ||
    !duelRange(quality, 0.59, 1.06) ||
    typeof back !== 'boolean' ||
    !gear.some((item, i) => i >= 4 && item[5] === type) ||
    !thickness.includes(thick) ||
    ![0, 1, 2].includes(zone) ||
    typeof chance !== 'boolean' ||
    typeof chanceHit !== 'boolean'
  )
    return null
  return makeShot(serving ? serves[key] || '基础开球' : shots[key], speed, spin, side, arc, wobble, depth, {
    key,
    serving,
    back,
    type,
    thick,
    quality,
    zone,
    chance,
    chanceHit,
    offensive: attackKeys.includes(key),
  })
}

// One physical track, expressed in the striker's frame. The other camera
// rotates that track by 180 degrees including the rebound and lateral drift.
function duelFlight(ball, from, x, mine) {
  const short = ball.depth < 0.44
  const land = { x, y: 0, z: -ball.depth }
  const to = short
    ? { x: x * 1.11, z: -1.36, y: 0 }
    : { x: clamp(x + 0.38 * (x - from.x), -1.48, 1.48), z: -2.32, y: 0 }
  const flight = {
    duel: true,
    from,
    land,
    to,
    ball,
    dir: -1,
    t: 0,
    ...flightClock(ball, 0),
    firstBounce: ball.serving ? Math.max(0.28, (from.z - 0.82) / (from.z - land.z)) : 0,
  }
  return mine
    ? flight
    : {
        ...flight,
        mirror: flight,
        dir: 1,
        from: opposite(from),
        land: opposite(land),
        to: opposite(to),
      }
}

class DuelMatch extends Match {
  get duel() {
    return true
  }
  get server() {
    return super.server ^ this.cfg.seat ^ this.cfg.first
  }
  get readyToServe() {
    return this.peerReady === this.total
  }
  get color() {
    return duelTints[this.cfg.seat]
  }
  get rivalColor() {
    return duelTints[1 - this.cfg.seat]
  }
  get rivalContactTime() {
    return contactTime(this.f, this.remote?.z ?? this.botZ)
  }

  reset() {
    super.reset()
    this.botX = 0
    this.botZ = this.server ? 0 : 1
    this.remote = null
    this.remoteFlip ??= false
    this.remoteFlipAt ??= -1
    this.rivalBalance = 100
    this.nextPose = 0
    this.lastPose = ''
    if (this.earlyPose) {
      this.acceptPose(this.earlyPose, true)
      this.earlyPose = null
    }
    // The first ready message is sent after the view has been mounted.
    if (this.total) this.announce()
  }
  announce() {
    this.transmit('ready', { pose: this.pose() })
  }
  transmit(kind, payload = {}) {
    this.emit('wire', { kind, point: this.total, turn: this.rally, ...payload })
  }
  pose() {
    const foot = this.footwork[0]
    return [this.x, this.z, this.stamina, this.balance, this.flip, foot.air || 0, foot.landing || 0]
  }
  acceptPose(pose, snap = false) {
    if (!duelPoseOK(pose)) return false
    const [x, z, stamina, balance, flip, air, landing] = pose
    this.remote = { x: -x, z }
    if (snap) {
      this.botX = -x
      this.botZ = z
    }
    this.aiStamina = stamina
    this.rivalBalance = balance
    if (this.remoteFlip !== flip) {
      this.remoteFlip = flip
      this.remoteFlipAt = this.time
    }
    this.footwork[1].air = air
    this.footwork[1].landing = landing
    return true
  }
  moveRival(dt) {
    if (!this.remote) return
    const oldX = this.botX,
      oldZ = this.botZ
    const w = 1 - Math.exp(-dt * 33)
    this.botX = mix(oldX, this.remote.x, w)
    this.botZ = mix(oldZ, this.remote.z, w)
    this.step(1, oldX - this.botX, oldZ - this.botZ, dt)
  }
  start(key = ' ') {
    if (this.server || this.phase !== 'ready') return
    if (!this.readyToServe) return this.message('等待对方就位')
    super.start(key)
    if (this.phase === 'toss') this.transmit('toss', { pose: this.pose() })
  }
  run(dt) {
    // Only the server's toss can produce a serve. A late packet must never
    // cause the other browser to serve, return a ball or settle a point.
    if (this.phase === 'toss' && this.server) {
      this.time += dt
      this.move(dt)
      this.timer = Math.max(0, this.timer - dt)
    } else super.run(dt)
    // Ease the visible rebound at the other player's latest reported depth.
    // The stroke packet carries the receiver's exact intercept for the next shot.
    if (this.phase === 'out' && this.f.intercept == null && this.f.t >= this.rivalContactTime)
      this.f.intercept = this.rivalContactTime
    if (this.phase === 'over' || this.phase === 'point' || this.time < this.nextPose) return
    this.nextPose = this.time + 1 / 30
    const pose = this.pose().map((v) => (typeof v === 'number' ? Math.round(v * 1000) / 1000 : v))
    const fingerprint = pose.join()
    if (fingerprint !== this.lastPose) {
      this.lastPose = fingerprint
      this.transmit('move', { pose })
    }
  }
  // At the remote end of a flight, wait for a real stroke or a miss.
  reply() {}
  launch(dir, b, x) {
    // Bound accelerating long-pips vs long-pips rallies on both devices.
    b.spin = clamp(b.spin, -10000, 10000)
    b.wobble = Math.min(b.wobble, 2)
    b.chance = !!(!b.serving && (b.key === 'o' || b.weak || (b.quality < 0.76 && !b.offensive)))
    if (b.chance) b.arc = Math.max(0.72, b.arc)
    b.chanceHit = !!b.chanceHit
    accelerate(b, this.f?.ball)
    this.stats.rpm = Math.min(this.stats.rpm, 10000)
    const from = this.f ? position(this.f, this.f.t) : servePoint(this)
    // Send the actual time of contact, not a frame number or remote clock.
    this.transmit('stroke', {
      pose: this.pose(),
      ball: duelBall(b, b.serving),
      target: x,
      at: this.f?.t ?? 0,
      intercept: this.f?.intercept ?? null,
    })
    this.track(duelFlight(b, from, x, true))
  }
  track(f) {
    this.f = f
    this.phase = f.dir > 0 ? 'in' : 'out'
    this.queue = null
    this.missed = this.notice = ''
    this.rally++
    this.stats.max = Math.max(this.stats.max, this.rally)
    this.emit('shot', f)
  }
  finish(winner, reason) {
    if (winner !== 1 || this.phase !== 'in') return
    this.transmit('miss')
    super.finish(1, reason)
  }
  accept(msg) {
    if (!msg || msg.point !== this.total || this.phase === 'over') return false
    if (msg.kind === 'ready') {
      if (
        (this.phase !== 'ready' && this.phase !== 'point') ||
        msg.turn !== 0 ||
        this.readyToServe ||
        !duelPoseOK(msg.pose)
      )
        return false
      this.peerReady = this.total
      if (this.phase === 'ready') this.acceptPose(msg.pose, true)
      else this.earlyPose = msg.pose
      return true
    }
    if (this.phase === 'point') {
      // Keep the latest starting position without moving last point's players.
      if (msg.kind !== 'move' || !this.readyToServe || msg.turn !== 0 || !duelPoseOK(msg.pose)) return false
      this.earlyPose = msg.pose
      return true
    }
    if (msg.kind === 'move') return this.acceptPose(msg.pose)
    if (msg.turn !== this.rally) return false
    const serving = this.phase === 'ready' || this.phase === 'toss'
    if (msg.kind === 'toss' && this.server && this.phase === 'ready' && this.acceptPose(msg.pose, true)) {
      this.phase = 'toss'
      this.timer = 0.62
      this.emit('toss')
      return true
    }
    if (msg.kind === 'miss' && this.phase === 'out') {
      const b = this.f.ball
      if (b.offensive) this.stats.attacks++
      super.finish(0, b.serving ? '发球得分' : b.depth < 0.44 ? '短球得分' : '对方未能回击')
      return true
    }
    if (msg.kind !== 'stroke' || (serving ? !this.server : this.phase !== 'out')) return false
    const b = duelBall(msg.ball, serving)
    if (
      !b ||
      !duelRange(msg.target, -0.95, 0.95) ||
      !duelRange(msg.at, serving ? 0 : this.f.bounce, serving ? 0 : 2) ||
      !(msg.intercept === null || duelRange(msg.intercept, 0.7, 1.25)) ||
      !this.acceptPose(msg.pose, true)
    )
      return false
    const from = serving
      ? opposite(servePoint(this, true))
      : opposite(position(this.f, msg.at, msg.intercept))
    // The transmitted speed already includes pace. Derive the count locally
    // from the same validated strokes, without trusting a remote multiplier.
    b.drives = driveCount(b, this.f?.ball)
    this.track(duelFlight(b, from, msg.target, false))
    return true
  }
}
