import { execFile } from 'node:child_process'
const url = 'http://127.0.0.1:' + (process.env.PORT || 4126)
const running = await fetch(url + '/health')
  .then((r) => r.text())
  .catch(() => '')
if (running && running !== 'lin-studio-1') throw Error('Port in use')
if (!running) await import('../server.mjs')
if (process.env.LIN_NO_OPEN !== '1') execFile('rundll32.exe', ['url.dll,FileProtocolHandler', url])
else console.log('Lin Studio ready at ' + url)
