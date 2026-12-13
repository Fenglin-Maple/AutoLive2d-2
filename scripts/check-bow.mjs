import { bowPose, bowSheetStops } from '../public/bow-study.js'
import { whorlRig } from '../public/whorl-study.js'
import { atlasProjector, reverseBend } from '../public/temple-curve-view.js'
import { lockBanks } from '../public/sidelock-study.js'
import { frame, rest } from '../public/rig.js'
import { PNG } from 'pngjs'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const F = whorlRig('F'),
  G = whorlRig('G')
// Fixed points in the original atlas. Displacements are NOT the
// exposed width of skin, which also depends on the underlying mask.
function measured(p) {
  const side = p.x > 0 ? 1 : -1,
    root = side === 1 ? [454, 54] : [795, 66]
  function values(r) {
    const at = atlasProjector(frame(p, r))
    return [...at(side < 0 ? 'wingL' : 'wingR', side < 0 ? 244 : 1006, 800), ...at('cap', ...root)]
  }
  const old = values(F)
  return values(G).map((v, i) => +(v - old[i]).toFixed(2))
}
console.table(
  bowSheetStops.map(([pose, time]) => {
    const [lockX, lockY, rootX, rootY] = measured(bowPose(time))
    return { pose, time, lockX, lockY, rootX, rootY }
  }),
)
let inner = 0,
  outer = 0
for (let i = -11; i <= 11; i++)
  for (let j = 0; j <= 11; j++) {
    for (const [k, b] of lockBanks({ ...rest(), x: i / 10, y: j / 10 }, G).entries()) {
      inner = Math.max(inner, reverseBend(b.inner, 2 * k - 1))
      outer = Math.max(outer, reverseBend(b.outer, 2 * k - 1))
    }
  }
console.log({ inner, outer })
if (process.argv[2]) {
  const { data, width, height } = PNG.sync.read(readFileSync(process.argv[2]))
  assert.deepEqual([width, height], [2160, 1080 * bowSheetStops.length])
  console.table(
    bowSheetStops.map(([pose, t], row) => {
      let worst = 0,
        changed = 0
      for (let y = 88; y < 1080; y++)
        for (let x = 0; x < 1080; x++) {
          const idx = 4 * ((row * 1080 + y) * width + x)
          let d = 0
          for (let k = idx; k < idx + 4; k++) d = Math.max(d, Math.abs(data[k] - data[k + 4320]))
          if (d > 5) changed++
          worst = Math.max(worst, d)
        }
      const p = bowPose(t)
      assert.ok(!p.x && !Math.max(0, p.y) ? worst <= 1 : changed > 300, pose)
      return { pose, changed, worst }
    }),
  )
}
if (process.argv[3]) {
  const { data, width, height } = PNG.sync.read(readFileSync(process.argv[3]))
  assert.deepEqual([width, height], [2280, 2600])
  // On these two fixed crops the outermost dark pixel belongs to
  // the painted upper lash. Do not infer coverage in arbitrary shots.
  function corner(row, col, side) {
    let edge = 0
    for (let y = 61; y < 209; y++)
      for (let x = 60; x < 321; x++) {
        const i = ((y + row * 325) * width + x + col * 380) * 4
        if (data[i] < 85 && data[i + 1] < 75 && data[i + 2] < 103) edge = Math.max(edge, side * (x - 189))
      }
    return edge
  }
  for (const [row, side] of [
    [0, -1],
    [6, 1],
  ]) {
    const shift = [0, 3, 4, 5].map((k) => corner(row + 1, k, side) - corner(row, k, side))
    assert.ok(
      shift.every((n) => n >= 5),
      String(shift),
    )
    console.log({ side, extraReachInCropPixels: shift })
  }
}
