// Measure the projected paint itself. Exported screen pixels are counted
// separately so changing the camera cannot change the geometry metric.
import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { PNG } from 'pngjs'
import { partingPoints, sheetStops, whorlPose, whorlRig } from '../public/whorl-study.js'

const D = whorlRig('D'),
  E = whorlRig('E')
const round = (x) => Number(x.toFixed(3))
const gap = (s) => s.at(-1).map((v, i) => round(v - s[0][i]))
const joint = (a, b) => Math.hypot(...a.at(-1).map((v, i) => v - b.at(-1)[i]))
console.table(
  sheetStops.map(([pose, time]) => {
    const p = whorlPose(time),
      a = partingPoints(p, D),
      b = partingPoints(p, E)
    const [D_x, D_y] = gap(a),
      [E_x, E_y] = gap(b)
    return { pose, time, D_x, D_y, E_x, E_y, anchorDrift: round(joint(a, b)) }
  }),
)
let poses = 0,
  maxDrift = 0,
  minStep = Infinity
for (let i = -11; i <= 11; i++)
  for (let j = -11; j <= 11; j++) {
    const p = { ...whorlPose(0), x: i / 10, y: j / 10 }
    const a = partingPoints(p, D),
      b = partingPoints(p, E)
    maxDrift = Math.max(maxDrift, joint(a, b))
    for (let k = 1; k < b.length; k++) minStep = Math.min(minStep, b[k][1] - b[k - 1][1])
    poses++
  }
console.log({ poses, maxDrift, minStep })
assert.ok(maxDrift < 0.07 && minStep > 2)
if (process.argv[2]) {
  const { width, height, data } = PNG.sync.read(await readFile(process.argv[2]))
  const side = 1080
  assert.deepEqual([width, height], [side * 2, side * sheetStops.length])
  console.table(
    sheetStops.map(([pose, time], row) => {
      let changed = 0,
        worst = 0
      // Leave out the two preset badges and pose names.
      for (let y = 88; y < side; y++)
        for (let x = 0; x < side; x++) {
          const i = 4 * ((row * side + y) * width + x)
          let delta = 0
          for (let c = i; c < i + 4; c++) delta = Math.max(delta, Math.abs(data[c] - data[c + 4 * side]))
          if (delta > 5) changed++
          worst = Math.max(worst, delta)
        }
      if (time === 0) assert.ok(worst <= 1, 'Unexpected change at rest')
      else assert.ok(changed > 1000, 'Missing hair deformation at ' + pose)
      return { pose, changed, worst }
    }),
  )
}
