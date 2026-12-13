import { createServer } from 'node:http'
import { createReadStream } from 'node:fs'
import { stat } from 'node:fs/promises'
import { extname } from 'node:path'
import { WebSocketServer, WebSocket } from 'ws'
const port = Number(process.env.PORT || 4126)
const host = '127.0.0.1:' + port
const origin = 'http://' + host
const types = {
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.css': 'text/css',
  '.html': 'text/html',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.wasm': 'application/wasm',
  '.task': 'application/octet-stream',
  '.json': 'application/json',
}
const http = createServer(async (req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin')
  res.setHeader('Permissions-Policy', 'camera=(self), microphone=()')
  if (req.headers.host !== host || !['GET', 'HEAD'].includes(req.method)) return res.writeHead(403).end()
  let path = req.url.split('?')[0]
  if (path === '/health') return res.end('lin-studio-1')
  if (path === '/') path = '/index.html'
  if (path === '/output') path = '/output.html'
  if (!/^\/[\w./-]+$/.test(path) || path.includes('..') || path.includes('//') || !types[extname(path)])
    return res.writeHead(404).end()
  let local = 'public' + path
  if (path === '/icons.js') local = 'node_modules/lucide/dist/umd/lucide.min.js'
  if (path.startsWith('/vision/')) local = 'node_modules/@mediapipe/tasks-vision/' + path.slice(8)
  const file = new URL(local, import.meta.url)
  try {
    const s = await stat(file)
    if (!s.isFile()) throw Error()
    res.writeHead(200, {
      'Content-Type': types[extname(path)],
      'Content-Length': s.size,
      'Cache-Control': 'no-cache',
    })
    if (req.method === 'HEAD') return res.end()
    createReadStream(file)
      .on('error', () => res.destroy())
      .pipe(res)
  } catch {
    res.writeHead(404).end()
  }
})
// Only rig parameters travel between browser instances. Never relay camera frames.
const wss = new WebSocketServer({ noServer: true, maxPayload: 256 * 1024, perMessageDeflate: false })
http.on('upgrade', (req, socket, head) => {
  if (
    req.headers.host !== host ||
    req.headers.origin !== origin ||
    !['/control', '/render'].includes(req.url)
  )
    return socket.destroy()
  wss.handleUpgrade(req, socket, head, (ws) => wss.emit('connection', ws, req))
})
let owner, config, lastPose
function send(ws, msg) {
  if (msg && ws?.readyState === WebSocket.OPEN && ws.bufferedAmount < 512000) ws.send(msg)
}
function relay(msg) {
  for (const ws of wss.clients) if (ws.viewer) send(ws, msg)
}
function count() {
  send(owner, JSON.stringify({ viewers: [...wss.clients].filter((x) => x.viewer).length }))
}
wss.on('connection', (ws, req) => {
  ws.on('error', () => ws.terminate())
  ws.viewer = req.url === '/render'
  if (ws.viewer) {
    send(ws, config)
    send(ws, lastPose)
    count()
  } else {
    if (owner) owner.close(4001, 'Another editor took over')
    owner = ws
    count()
    ws.on('message', (buf, binary) => {
      if (owner !== ws || binary) return
      const raw = buf.toString()
      try {
        const obj = JSON.parse(raw)
        if (obj.kind === 'config') config = raw
        else if (obj.kind === 'pose' && raw.length < 4096) lastPose = raw
        else return
        relay(raw)
      } catch {}
    })
  }
  ws.on('close', () => {
    if (ws === owner) {
      owner = null
      lastPose = null
      relay('{"kind":"idle"}')
    }
    if (ws.viewer) count()
  })
})
http.listen(port, '127.0.0.1', () => console.log('Lin Studio  ' + origin + '\nOBS  ' + origin + '/output'))
