import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { PNG } from 'pngjs'
import { fileStem } from '../public/version.js'
import * as old from '../public/v12/rig.js'
import * as studio from '../public/rig.js'
import { measureFringe, residuals } from './fringe-points.mjs'

// Use the actual nonlinear rig (including pupil clearance and compressed
// bank limits), not the single-axis prediction from the calibration script.
const before = residuals(await measureFringe(old)),
  after = residuals(await measureFringe(studio))
console.table(
  before.map(({ count, mean }, i) => ({
    set: i ? 'validation' : 'calibration',
    count,
    V12: +mean.toFixed(2),
    V13: +after[i].mean.toFixed(2),
  })),
)
const file = process.argv[2] ?? new URL('../output/' + fileStem + '-locks.png', import.meta.url)
const { width, height, data } = PNG.sync.read(await readFile(file))
const cell = 660
assert.equal(width, cell * 5)
assert.equal(height, cell * 2)
const rows = []
for (let j = 0; j < 2; j++) {
  const counts = [0, 0, 0, 0]
  for (let y = 60; y < cell; y++)
    for (let x = 0; x < cell; x++) {
      const index = (x + width * (j * cell + y)) * 4
      for (let i = 0; i < 4; i++) {
        const a = index + 4 * i * cell,
          b = a + 4 * cell
        const diff = Math.max(
          Math.abs(data[b] - data[a]),
          Math.abs(data[b + 1] - data[a + 1]),
          Math.abs(data[b + 2] - data[a + 2]),
        )
        if (diff > 5) counts[i]++
      }
    }
  rows.push({
    yaw: j ? 1 : -1,
    sections: counts[0],
    overlap: counts[1],
    highlights: counts[2],
    overlay: counts[3],
  })
  assert.ok(
    counts.every((n) => n > 200),
    'Missing visible hair stage',
  )
  assert.ok(counts[1] < 0.2 * cell * cell && counts[3] < 0.2 * cell * cell, 'Overlap is no longer local')
}
console.table(rows)
