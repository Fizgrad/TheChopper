'use strict'
// Optional, completely offline room relay. No game progress or account data is stored.
const http = require('node:http')
const fs = require('node:fs')
const path = require('node:path')
const os = require('node:os')
const { WebSocketServer, WebSocket } = require('ws')

function privateIp(ip) {
  return /^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.)/.test(ip)
}
function addresses() {
  return Object.values(os.networkInterfaces())
    .flat()
    .filter((a) => a.family === 'IPv4' && privateIp(a.address))
    .map((a) => a.address)
}
const types = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
}
function createLanServer() {
  const hosts = new Set(['localhost', '127.0.0.1', ...addresses()])
  const root = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8')
  const resources = new Set([
    ...Array.from(root.matchAll(/<script src="([a-z/]+\.js)"/g), (m) => m[1]),
    'style.css',
    'docs/strokes.html',
    'docs/strokes.js',
    'assets/title.woff2',
    'assets/font-license.txt',
    ...['arena', 'court', 'gym', 'paris', 'cover', 'crown'].map((x) => 'assets/' + x + '.webp'),
  ])
  const index = root.replace('<head>', '<head>\n<meta name="thechopper-lan" content="local">')
  function allowed(req) {
    const host = req.headers.host?.split(':')[0]
    return privateIp(req.socket.remoteAddress) && hosts.has(host)
  }
  const server = http.createServer((req, res) => {
    if (!allowed(req) || !['GET', 'HEAD'].includes(req.method)) return res.writeHead(403).end()
    const file = req.url.slice(1).split('?')[0] || 'index.html'
    if (file !== 'index.html' && !resources.has(file)) return res.writeHead(404).end()
    res.setHeader('Content-Type', types[path.extname(file)])
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Referrer-Policy', 'no-referrer')
    if (file === 'index.html') return res.end(index)
    fs.createReadStream(path.join(__dirname, file))
      .on('error', () => res.destroy())
      .pipe(res)
  })
  const wss = new WebSocketServer({ noServer: true, maxPayload: 4096, perMessageDeflate: false })
  server.on('upgrade', (req, socket, head) => {
    if (
      !allowed(req) ||
      req.headers.origin !== 'http://' + req.headers.host ||
      req.url !== '/lan' ||
      wss.clients.size >= 128
    )
      return socket.destroy()
    wss.handleUpgrade(req, socket, head, (ws) => wss.emit('connection', ws))
  })
  const rooms = new Map()
  const control = (ws, state) => ws.send(JSON.stringify({ room: state }))
  wss.on('connection', (ws) => {
    const timer = setTimeout(() => ws.close(1008), 10000)
    ws.alive = true
    ws.on('pong', () => {
      ws.alive = true
    })
    ws.on('error', () => ws.terminate())
    ws.on('close', () => {
      clearTimeout(timer)
      const pair = rooms.get(ws.code)
      if (!pair?.includes(ws)) return
      rooms.delete(ws.code)
      for (const other of pair)
        if (other !== ws && other.readyState === WebSocket.OPEN) {
          control(other, 'left')
          other.close()
        }
    })
    ws.on('message', (data, binary) => {
      if (binary) return ws.close(1003)
      const text = data.toString()
      if (!ws.code) {
        if (!/^\d{6}$/.test(text)) return ws.close(1008)
        clearTimeout(timer)
        const pair = rooms.get(text) || []
        if (pair.length >= 2) {
          control(ws, 'full')
          return ws.close()
        }
        ws.code = text
        pair.push(ws)
        rooms.set(text, pair)
        if (pair.length === 1) return control(ws, 'waiting')
        control(pair[0], 'first')
        control(pair[1], 'second')
        return
      }
      const pair = rooms.get(ws.code)
      if (pair?.length !== 2 || !pair.includes(ws)) return
      const other = pair[0] === ws ? pair[1] : pair[0]
      if (other.readyState !== WebSocket.OPEN) return
      if (other.bufferedAmount > 256 * 1024) return ws.close(1013)
      // Separate relay status from client messages, even for malformed input.
      other.send(JSON.stringify({ frame: text }))
    })
  })
  const ping = setInterval(() => {
    for (const ws of wss.clients) {
      if (!ws.alive) ws.terminate()
      else {
        ws.alive = false
        ws.ping()
      }
    }
  }, 15000)
  ping.unref()
  server.on('close', () => {
    clearInterval(ping)
    wss.close()
  })
  return server
}
module.exports = { createLanServer }
if (require.main === module) {
  const port = Number(process.argv[2] ?? process.env.PORT ?? 8765)
  if (!Number.isInteger(port) || port < 0 || port > 65535)
    throw Error('请指定有效端口，例如 npm run lan -- 8765')
  const server = createLanServer()
  server.on('error', (e) => {
    console.error(e.code === 'EADDRINUSE' ? '端口已占用，请换一个，例如 npm run lan -- 8790' : e.message)
    process.exitCode = 1
  })
  server.listen(port, '0.0.0.0', () => {
    const value = server.address().port
    console.log('🏓 TheChopper · 局域网对战\n两台设备连接同一网络，用浏览器打开同一个地址')
    for (const ip of addresses().filter((a) => !a.startsWith('127.')))
      console.log('    http://' + ip + ':' + value + '/')
    console.log('本机也可打开 http://127.0.0.1:' + value + '/')
    console.log('点「局域网对战」，输入同一个 6 位配对码即可开打。按 Ctrl+C 关闭球馆。')
  })
}
