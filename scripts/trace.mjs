// Motion-only extraction for the supplied 30 Hz demonstration. The blue
// temple pin and eye pigments are temporally tracked; no reference pixels
// enter the model or the player.
import { execFileSync } from 'node:child_process'
import { writeFile } from 'node:fs/promises'
const src = process.argv[2]
if (!src) throw Error('Please supply the path to the original 30 fps clip.')
const w = 380,
  h = 380,
  frames = 180
const video = execFileSync(
  process.env.FFMPEG || 'ffmpeg',
  [
    '-hide_banner',
    '-v',
    'error',
    '-ss',
    '16',
    '-i',
    src,
    '-frames:v',
    String(frames),
    '-an',
    '-vf',
    'scale=' + w + ':' + h,
    '-f',
    'rawvideo',
    '-pix_fmt',
    'rgb24',
    'pipe:1',
  ],
  { maxBuffer: 100 * 1024 * 1024, windowsHide: true },
)
if (video.length !== frames * w * h * 3) throw Error('Incomplete sample')
function blobs(buffer, eye) {
  const track = new Uint8Array(w * h)
  for (let y = eye ? 129 : 88; y < (eye ? 251 : 212); y++)
    for (let x = eye ? 103 : 132; x < (eye ? 279 : 282); x++) {
      const j = y * w + x,
        i = 3 * j,
        r = buffer[i],
        g = buffer[i + 1],
        b = buffer[i + 2]
      if (
        eye
          ? r < 167 && b > 56 && r - g > 12 && b - g > 13 && r > 41
          : b > 203 && r > 98 && b - r > 45 && g - r > 17 && g > 160 && r < 187
      )
        track[j] = 1
    }
  const groups = []
  for (let i = 0; i < track.length; i++) {
    if (!track[i]) continue
    let nx = 0,
      ny = 0,
      n = 0,
      top = h,
      bottom = 0
    const stack = [i]
    track[i] = 0
    while (stack.length) {
      const j = stack.pop(),
        x = j % w,
        y = Math.floor(j / w)
      nx += x
      ny += y
      n++
      top = Math.min(top, y)
      bottom = Math.max(y, bottom)
      for (const k of [j - 1, j + 1, j - w, j + w, j - w + 1, j - w - 1, j + w - 1, j + w + 1])
        if (track[k]) {
          track[k] = 0
          stack.push(k)
        }
    }
    if (n > 15) groups.push({ x: nx / n, y: ny / n, n, height: bottom - top + 1 })
  }
  return groups.sort((a, b) => b.n - a.n)
}
const raw = []
for (let i = 0; i < frames; i++) {
  const pixels = video.subarray(i * 3 * w * h, (i + 1) * 3 * w * h)
  const [pin] = blobs(pixels, false)
  const eyes = blobs(pixels, true)
  const pair = eyes.length ? eyes.find((b) => Math.abs(b.x - eyes[0].x) > 29) : null
  const avg = pair ? { x: (pair.x + eyes[0].x) * 0.5, y: (pair.y + eyes[0].y) * 0.5 } : null
  raw.push({ pin, avg, area: eyes[0]?.n || 0 })
}
if (process.argv.includes('--inspect'))
  for (let i = 0; i < raw.length; i += 5) {
    const { pin, avg, area } = raw[i]
    console.log(
      i,
      Math.round(pin?.x),
      Math.round(pin?.y),
      pin?.n,
      Math.round(avg?.x),
      Math.round(avg?.y),
      area,
    )
  }
const median = (list) => list.sort((a, b) => a - b)[Math.floor(list.length / 2)]
const bound = (x) => Math.max(-1, Math.min(1, x))
const trajectory = raw.map(({ pin }, i) => {
  if (!pin) throw Error('Reference accessory lost at frame ' + i)
  const window = raw.slice(Math.max(0, i - 1), i + 2)
  const xx = median(window.map((p) => p.pin.x)),
    yy = median(window.map((p) => p.pin.y))
  const x = bound((xx - 241) / (xx < 241 ? 44 : 29.5))
  const y = bound((yy - 164) / (x > 0 ? 35 - 27 * x : 35 - 3 * x))
  return [x, y]
})
const samples = trajectory.map((p, i) =>
  p.map((v, k) => {
    const at = (offset) => trajectory[Math.max(0, Math.min(i + offset, frames - 1))][k]
    return +bound((at(-2) + 4 * at(-1) + 6 * v + 4 * at(1) + at(2)) / 16).toFixed(4)
  }),
)
await writeFile(
  new URL('../public/sweep.js', import.meta.url),
  '// 16.0–22.0 s. Derived normalized motion only. Rebuild with scripts/trace.mjs.\nexport const samples=' +
    JSON.stringify(samples) +
    '\n',
)
console.log(samples.length, 'samples')
