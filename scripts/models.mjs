import { writeFile, readFile, mkdir } from 'node:fs/promises'
import { createHash } from 'node:crypto'
const base = new URL('../public/models/', import.meta.url)
await mkdir(base, { recursive: true })
const sha = (b) => createHash('sha256').update(b).digest('hex')
for (const [key, digest] of Object.entries({
  face: '64184e229b263107bc2b804c6625db1341ff2bb731874b0bcc2fe6544e0bc9ff',
  hand: 'fbc2a30080c3c557093b5ddfc334698132eb341044ccee322ccf8bcf3607cde1',
})) {
  const path = new URL(key + '.task', base)
  if (sha(await readFile(path).catch(() => '')) === digest) continue
  const id = key + '_landmarker'
  const res = await fetch(
    'https://storage.googleapis.com/mediapipe-models/' + id + '/' + id + '/float16/1/' + id + '.task',
  )
  if (!res.ok) throw Error(res.statusText)
  const bytes = Buffer.from(await res.arrayBuffer())
  if (sha(bytes) !== digest) throw Error('Unexpected ' + key + ' model checksum')
  await writeFile(path, bytes)
}
console.log('Tracking models ready')
