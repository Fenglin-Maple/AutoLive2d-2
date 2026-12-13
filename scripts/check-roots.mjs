// Pixel check on the lossless same-input export, before video encoding.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { PNG } from 'pngjs'
import { newRig } from '../public/rig.js'
import { rootPose, rootLandmarks } from '../public/root-study.js'

const path = process.argv[2] ?? new URL('../output/LinF-root-arc/roots.png', import.meta.url)
const { width, height, data } = PNG.sync.read(await readFile(path))
const size = width / 2
assert.equal(size, 1080)
assert.equal(height, 4 * size)
const stats = []
for (const [i, time] of [1.28, 4.97, 0, 2.38].entries()) {
  let different = 0,
    visible = 0,
    below = 0
  for (let y = 84; y < size; y++)
    for (let x = 0; x < size; x++) {
      const at = 4 * ((i * size + y) * width + x)
      let delta = 0
      for (let j = 0; j < 4; j++) delta = Math.max(delta, Math.abs(data[at + j] - data[at + j + 4 * size]))
      if (delta > 0) different++
      if (delta > 4) {
        visible++
        if (y > 813) below++
      }
    }
  const spans = (rootArc) => {
    const { arc, part } = rootLandmarks(rootPose(time), { ...newRig(), rootArc })
    return [part[0] - arc[0][0], arc.at(-1)[0] - part[0]].map(Math.round).join(' / ')
  }
  stats.push({ time, different, visible, below, base: spans(0), rounded: spans(1) })
  if (time === 0) assert.equal(different, 0, 'Neutral must remain pixel-identical')
  else assert.ok(visible > size * size * 0.02, 'No meaningful change in turned roots')
  assert.equal(below, 0, 'Unexpected change below the hair region')
}
console.table(stats)
