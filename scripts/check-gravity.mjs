import { frame, parts, rest } from '../public/rig.js'
import { whorlRig } from '../public/whorl-study.js'
import { bowPose, bowSheetStops } from '../public/bow-study.js'
import { templeReading, bakeGravity } from '../public/gravity-study.js'
import { stillTemple } from '../public/gravity.js'
import { PNG } from 'pngjs'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const G = whorlRig('G'),
  H = whorlRig('H')
const round = (x) => +x.toFixed(3)
const turns = [0.4, 0.52, 0.62, 0.72, 0.82, 0.92, 1]
function width(p, rig, id) {
  const at = frame(p, rig)(parts.find((q) => q.id === id))
  return Math.abs(at(0, 0.5)[0] - at(1, 0.5)[0])
}
console.table(
  turns.map((x) => {
    const p = { ...rest(), x, y: 0.91 + (0.09 * Math.max(0, x - 0.62)) / 0.38 }
    const span = (id) => [G, H].map((r) => round(width(p, r, id))).join(' / ')
    return {
      x,
      G: round(templeReading(p, G).gap),
      H: round(templeReading(p, H).gap),
      eye: span('eyeR'),
      iris: span('irisR'),
    }
  }),
)
for (const side of [-1, 1]) {
  const pairs = Array.from({ length: 101 }, (_, i) => {
    const p = bowPose(4.45 + i * 0.0086)
    p.x *= side
    return [G, H].map((r) => templeReading(p, r).gap)
  })
  for (let i = 1; i < pairs.length; i++) assert.ok(pairs[i][1] <= pairs[i - 1][1] + 1e-6 && pairs[i][1] > 0)
  console.log({ side, first: pairs[0].map(round), last: pairs.at(-1).map(round) })
}
const [lo, mid, ref] = [30, 60, 120].map(bakeGravity)
let peak = 0,
  clock = 0,
  bytes = 0
const mismatch = [0, 0],
  wings = parts.filter((q) => q.id.startsWith('wing'))
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1])
for (let j = 0; j < 480; j++) {
  const t = j / 60,
    p = ref(t)
  bytes = Math.max(bytes, Buffer.byteLength(JSON.stringify({ kind: 'pose', p })))
  const solved = frame(p, H),
    off = frame(p, { ...H, sideGravity: 0 })
  for (const q of wings) {
    const pt = solved(q)(0.5, 0.95)
    const change = dist(pt, off(q)(0.5, 0.95))
    if (change > peak) {
      peak = change
      clock = t
    }
    if (j % 2) continue
    for (const [i, track] of [lo, mid].entries()) {
      const other = track(t),
        copy = { ...p }
      for (const k of Object.keys(stillTemple)) copy[k] = other[k]
      mismatch[i] = Math.max(mismatch[i], dist(pt, frame(copy, H)(q)(0.5, 0.95)))
    }
  }
}
console.log({ peak: round(peak), clock: round(clock), bytes, rateMismatch: mismatch.map(round) })
assert.ok(bytes < 4096)
if (process.argv[2]) {
  const { width, height, data } = PNG.sync.read(readFileSync(process.argv[2]))
  assert.deepEqual([width, height], [2160, bowSheetStops.length * 1080])
  console.table(
    bowSheetStops.map(([pose, t], row) => {
      let worst = 0,
        changed = 0
      for (let y = 88; y < 1080; y++)
        for (let x = 0; x < 1080; x++) {
          const start = 4 * ((row * 1080 + y) * width + x)
          let d = 0
          for (let c = start; c < start + 4; c++) d = Math.max(d, Math.abs(data[c] - data[c + 4320]))
          if (d > 5) changed++
          worst = Math.max(worst, d)
        }
      assert.ok(!t ? worst <= 1 : changed > 300, pose)
      return { pose, worst, changed }
    }),
  )
}
if (process.argv[3]) {
  const { width, height, data } = PNG.sync.read(readFileSync(process.argv[3]))
  assert.deepEqual([width, height], [7 * 396, 6 * 396])
  // Count warm pixels in a fixed patch of the forehead opening. This
  // threshold is specific to the LinF art and camera, not a skin detector.
  function exposed(row, column) {
    let count = 0
    for (let y = 86; y <= 130; y++)
      for (let x = 244; x <= 307; x++) {
        const a = 4 * ((row * 396 + y) * width + column * 396 + (row >= 4 ? 393 - x : x))
        const r = data[a],
          g = data[a + 1],
          b = data[a + 2]
        if (r > 184 && r > g + 10 && r > b + 5) count++
      }
    return count
  }
  for (const row of [0, 4]) {
    const G = turns.slice(2).map((_, i) => exposed(row, i + 2))
    const H = turns.slice(2).map((_, i) => exposed(row + 1, i + 2))
    assert.ok(H.every((value, i) => G[i] > 100 && value < 0.1 * G[i]))
    console.log({ row, G, H })
  }
}
