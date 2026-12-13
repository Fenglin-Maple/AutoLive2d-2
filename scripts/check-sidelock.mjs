import { lockPose, lockSheetStops, lockBanks } from '../public/sidelock-study.js'
import { whorlRig } from '../public/whorl-study.js'
import { rest } from '../public/rig.js'
import { reverseBend } from '../public/temple-curve-view.js'
import { readFile } from 'node:fs/promises'
import { PNG } from 'pngjs'
import assert from 'node:assert/strict'

const E = whorlRig('E'),
  F = whorlRig('F')
// Rows are in original atlas space. Width is the projected separation in
// the head's local horizontal direction, never a count of opaque pixels.
const span = (banks) => banks.map((b) => b.widths[10].toFixed(2)).join(' / ')
console.table(
  lockSheetStops.map(([pose, time]) => {
    const p = lockPose(time),
      a = lockBanks(p, E),
      b = lockBanks(p, F)
    const near = p.x < 0 ? 1 : 0
    const gain = [0, 6, 10, 14, 18].map((i) => (b[near].widths[i] - a[near].widths[i]).toFixed(2))
    return { pose, time, E: span(a), F: span(b), nearGain: gain.join(' / ') }
  }),
)
let poses = 0,
  inner = 0,
  outer = 0
for (let i = -11; i <= 11; i++)
  for (let j = -11; j <= 11; j++) {
    const p = { ...rest(), x: i / 10, y: j / 10 }
    for (const [k, b] of lockBanks(p, F).entries()) {
      inner = Math.max(inner, reverseBend(b.inner, 2 * k - 1))
      outer = Math.max(outer, reverseBend(b.outer, 2 * k - 1))
    }
    poses++
  }
console.log({ poses, inner, outer })
if (process.argv[2]) {
  const { width, height, data } = PNG.sync.read(await readFile(process.argv[2]))
  const size = 1080
  assert.deepEqual([width, height], [size * 2, lockSheetStops.length * size])
  console.table(
    lockSheetStops.map(([pose, t], r) => {
      let worst = 0,
        changed = 0
      for (let y = 88; y < size; y++)
        for (let x = 0; x < size; x++) {
          const idx = 4 * ((r * size + y) * width + x)
          let d = 0
          for (let k = idx; k < idx + 4; k++) d = Math.max(d, Math.abs(data[k] - data[k + 4 * size]))
          if (d > 5) changed++
          worst = Math.max(worst, d)
        }
      assert.ok(t ? changed > 1000 : worst <= 1, pose)
      return { pose, changed, worst }
    }),
  )
}
