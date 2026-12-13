// Compare actual WebGL pixels on the default frontal pose. This is a
// seam regression check, not a ranking of different art styles.
import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { PNG } from 'pngjs'
import { fileStem } from '../public/version.js'
import { lookSheet, lookOrigin } from '../public/review.js'
import { frame, parts, rest, newRig } from '../public/rig.js'
import { studioContact } from '../public/neck-band.js'

const path = process.argv[2] ?? new URL('../output/' + fileStem + '-looks.png', import.meta.url)
const { width, height, data } = PNG.sync.read(await readFile(path))
const { cell, bar } = lookSheet
assert.deepEqual([width, height], [4 * cell, 2 * cell])
const scene = frame({ ...rest(), y: -1, smile: 0.24 }, newRig())
const zone = studioContact(scene, Object.fromEntries(parts.map((p) => [p.id, p])), scene.look.weight)
const origin = lookOrigin(cell, 0)
function luma(x, y) {
  const i = 4 * (x + width * y)
  return 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]
}
function range(x, y) {
  const values = Array.from({ length: 9 }, (_, j) => luma(x, y + j - 4))
  return Number((Math.max(...values) - Math.min(...values)).toFixed(2))
}
const measurements = [-40, -20, 0, 20, 40].map((local) => {
  const x = Math.round(origin.x + local * origin.scale)
  const y = Math.round(origin.y + zone.edge(local) * origin.scale)
  return { local, x, y, V11: range(x, y), B: range(x + cell, y), noFaceShadows: range(x + cell * 2, y) }
})
console.table(measurements)
assert.ok(
  measurements.every((m) => m.B < m.V11 * 0.5 && m.noFaceShadows < m.V11 * 0.5),
  'Frontal join is too abrupt',
)
// The first two columns have identical skin geometry on this pose.
// Significant differences should be inside the neck, away from the
// face silhouette, hair, eyes and clothing. Allow for resampling.
let outside = 0
for (let x = 0; x < cell; x++) {
  const local = (x - origin.x) / origin.scale
  const edge = zone.edge(local)
  for (let y = bar; y < cell; y++) {
    if (Math.abs(luma(x, y) - luma(x + cell, y)) <= 2) continue
    const d = (y - origin.y) / origin.scale - edge
    if (
      !Number.isFinite(edge) ||
      local < zone.left(edge) - 3 ||
      local > zone.right(edge) + 3 ||
      d < -26 ||
      d > 57
    )
      outside++
  }
}
assert.equal(outside, 0, 'Changes outside the neck band')
console.log('Frontal lift passed')
