import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { PNG } from 'pngjs'
import { bakeInertia, inertiaPoints, inertiaStops } from '../public/inertia-study.js'
import { whorlRig } from '../public/whorl-study.js'
import { bakeActing } from '../public/motion.js'

const track = bakeInertia(),
  J = whorlRig('J'),
  K = whorlRig('K')
const rows = inertiaStops.map(([pose, t]) => {
  const p = track(t),
    a = inertiaPoints(p, J),
    b = inertiaPoints(p, K)
  const d = (i, k) => +(b[i][k] - a[i][k]).toFixed(2)
  return {
    pose,
    t,
    mainX: d(0, 0),
    mainY: d(0, 1),
    fineLX: d(1, 0),
    fineLY: d(1, 1),
    fineRX: d(2, 0),
    cheekLX: d(3, 0),
    cheekRY: d(4, 1),
  }
})
console.table(rows)
assert.ok(rows[0].fineLX < rows[0].mainX && rows[0].mainX < 0)
assert.ok(rows[2].fineLX > 0 && rows[4].fineLY < 0)
let largest = 0
for (const take of [track, bakeActing()])
  for (let j = 0; j < 480; j++) {
    const p = take((j + 0.397) / 60)
    largest = Math.max(largest, Buffer.byteLength(JSON.stringify({ kind: 'pose', p })))
  }
assert.ok(largest < 4096)
console.log('Largest sampled pose (bytes)', largest)
if (process.argv[2]) {
  const { width, height, data } = PNG.sync.read(readFileSync(process.argv[2]))
  assert.deepEqual([width, height], [2160, 896 * rows.length])
  // Ignore the different labels. Compare aligned halves without moving
  // or resampling either camera, allowing a few levels of WebGL rounding.
  const changes = rows.map(({ pose }, i) => {
    let changed = 0,
      crown = 0
    for (let y = 76; y < 896; y++)
      for (let x = 0; x < 1080; x++) {
        const l = 4 * ((i * 896 + y) * width + x),
          r = l + 4 * 1080
        if (
          Math.max(
            Math.abs(data[l] - data[r]),
            Math.abs(data[l + 1] - data[r + 1]),
            Math.abs(data[l + 2] - data[r + 2]),
          ) > 5
        ) {
          changed++
          if (y < 150) crown++
        }
      }
    return { pose, changed, crown }
  })
  console.table(changes)
  assert.ok(changes[0].changed > 1000 && changes[0].changed > changes[3].changed * 3)
  assert.ok(changes.every((row) => row.crown < 30))
}
