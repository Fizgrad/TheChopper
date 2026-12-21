'use strict'
// Pages: PeerServer introduces the two browsers, then an ordered WebRTC data
// channel carries the match. The optional local launcher uses only its own WS.
const localCourt = !!document.querySelector('meta[name="thechopper-lan"][content="local"]')
const duelVersion = 2
let peerLibrary
function loadPeerLibrary() {
  if (window.Peer) return Promise.resolve()
  if (!peerLibrary)
    peerLibrary = new Promise((resolve, reject) => {
      const script = document.createElement('script')
      script.src = 'assets/peer.js'
      script.onload = () => resolve()
      script.onerror = () => {
        peerLibrary = null
        script.remove()
        reject(new Error('PeerJS'))
      }
      document.head.append(script)
    })
  return peerLibrary
}
class LanLink {
  constructor(events) {
    this.events = events
    this.closed = false
    this.live = false
    this.paired = false
    this.seat = null
    this.ping = 0
  }
  stage(state, ms, reason) {
    if (this.closed) return
    clearTimeout(this.timer)
    this.events.status(state)
    this.timer = setTimeout(() => this.fail(reason), ms)
  }
  async join(code) {
    if (this.closed || !/^\d{6}$/.test(code)) return
    this.stage('joining', 15000, 'network')
    if (localCourt) return this.socket(code)
    if (!window.RTCPeerConnection || !window.crypto?.subtle) return this.fail('unsupported')
    try {
      await loadPeerLibrary()
      if (this.closed) return
      if (!window.Peer) return this.fail('unsupported')
      // A code is only a temporary room label. It never contains an account ID.
      const bytes = await crypto.subtle.digest(
        'SHA-256',
        new TextEncoder().encode('TheChopper/lobby/' + code),
      )
      this.id =
        'tc-' + [...new Uint8Array(bytes).slice(0, 16)].map((n) => n.toString(16).padStart(2, '0')).join('')
      if (!this.closed) this.register(false)
    } catch {
      this.fail('network')
    }
  }
  waiting() {
    this.stage('waiting', 120000, 'timeout')
  }
  socket(code) {
    const ws = (this.ws = new WebSocket(
      (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/lan',
    ))
    ws.onopen = () => {
      if (!this.closed) ws.send(code)
    }
    ws.onmessage = ({ data }) => {
      if (this.closed) return
      let m
      try {
        m = JSON.parse(data)
      } catch {
        return this.fail('version')
      }
      if (m.room === 'waiting') this.waiting()
      else if (m.room === 'first' || m.room === 'second') this.open(m.room === 'first' ? 0 : 1)
      else if (m.room === 'full' || m.room === 'left') this.fail(m.room)
      else if (m.frame) this.receive(m.frame)
    }
    ws.onerror = ws.onclose = () => this.fail(this.paired ? 'lost' : 'network')
  }
  register(joining) {
    const suffix = Array.from(crypto.getRandomValues(new Uint32Array(3)), (n) => n.toString(36)).join('-')
    const peer = (this.peer = new Peer(joining ? 'tc-guest-' + suffix : this.id, {
      secure: true,
      // Deliberately use only local ICE candidates. No STUN or TURN service.
      config: { iceServers: [] },
    }))
    const current = () => !this.closed && peer === this.peer
    peer.on('open', () => {
      if (!current()) return
      if (!joining) return this.waiting()
      const dc = peer.connect(this.id, {
        reliable: true,
        serialization: 'json',
        metadata: { game: 'thechopper' },
      })
      if (!dc) return this.fail('network')
      this.bind(dc, 1)
    })
    peer.on('connection', (dc) => {
      if (!current() || joining || dc.metadata?.game !== 'thechopper' || dc.serialization !== 'json') {
        dc.close()
        return
      }
      if (this.dc) {
        dc.on('error', () => {})
        dc.on('open', () => {
          dc.send(JSON.stringify({ type: 'full' }))
          setTimeout(() => dc.close(), 500)
        })
        return
      }
      this.bind(dc, 0)
    })
    peer.on('error', (error) => {
      if (!current() || this.live) return
      if (!joining && error.type === 'unavailable-id') {
        this.peer = null
        peer.destroy()
        this.register(true)
        return
      }
      this.fail(this.dc ? 'unreachable' : 'network')
    })
    peer.on('disconnected', () => {
      if (current() && !this.live) this.fail('network')
    })
  }
  bind(dc, seat) {
    this.dc = dc
    this.stage('linking', 14000, 'unreachable')
    dc.on('open', () => {
      if (!this.closed) this.open(seat)
    })
    dc.on('data', (text) => this.receive(text))
    dc.on('close', () => this.fail(this.paired ? 'left' : 'unreachable'))
    dc.on('error', () => this.fail(this.paired ? 'lost' : 'unreachable'))
  }
  open(seat) {
    if (this.closed || this.live) return
    this.live = true
    this.seat = seat
    this.stage('linking', 8500, 'unreachable')
    this.send({ type: 'hello', v: duelVersion, seat })
  }
  receive(text) {
    if (this.closed || !this.live || typeof text !== 'string' || text.length > 4096) return
    let m
    try {
      m = JSON.parse(text)
    } catch {
      return
    }
    if (!m || typeof m.type !== 'string') return
    if (m.type === 'bye') return this.fail('left')
    if (!this.paired) {
      if (m.type === 'full') return this.fail('full')
      if (m.type !== 'hello' || m.v !== duelVersion || m.seat !== 1 - this.seat) return this.fail('version')
      this.paired = true
      this.last = performance.now()
      clearTimeout(this.timer)
      this.heartbeat = setInterval(() => {
        if (performance.now() - this.last > 15000) return this.fail('lost')
        this.send({ type: 'ping', t: performance.now() })
      }, 2000)
      this.events.start(this.seat)
      return
    }
    this.last = performance.now()
    if (m.type === 'ping') {
      if (Number.isFinite(m.t)) this.send({ type: 'pong', t: m.t })
    } else if (m.type === 'pong') {
      if (duelRange(m.t, 0, this.last)) this.ping = Math.round(this.last - m.t)
    } else this.events.message(m)
  }
  send(m) {
    if (!this.live || this.closed) return
    const text = JSON.stringify(m)
    try {
      if (this.ws) {
        if (this.ws.readyState !== WebSocket.OPEN || this.ws.bufferedAmount > 262144) throw Error()
        this.ws.send(text)
      } else {
        if (!this.dc?.open || this.dc.dataChannel?.bufferedAmount > 262144) throw Error()
        this.dc.send(text)
      }
    } catch {
      // Finish the current physics step before closing its game view.
      queueMicrotask(() => this.fail('lost'))
    }
  }
  fail(reason) {
    if (this.closed) return
    this.close(false)
    this.events.end(reason)
  }
  close(notify = true) {
    if (this.closed) return
    this.closed = true
    clearTimeout(this.timer)
    clearInterval(this.heartbeat)
    if (notify && this.paired && this.dc?.open) {
      try {
        this.dc.send(JSON.stringify({ type: 'bye' }))
      } catch {}
    }
    this.ws?.close()
    this.dc?.close()
    this.peer?.destroy()
  }
}
