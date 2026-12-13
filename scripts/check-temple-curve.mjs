// Same-input measurement on the final mesh, plus an optional check of the
// lossless WebGL export. No editor connection or camera is needed.
import { newRig, rest } from '../public/rig.js'
import { rootPose } from '../public/root-study.js'
import { reverseBend, templeLines } from '../public/temple-curve-view.js'
import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { PNG } from 'pngjs'
const C = { ...newRig(), rootArc: 1, templeWrap: 1 },
  D = { ...C, templeCurve: 1, templeFall: 1 }
const times = [3.28, 6.96, 1.28, 4.97, 2.38, 6.02, 0]
const span = (lines) => lines.map(({ guide }, i) => +reverseBend(guide, 2 * i - 1).toFixed(2))
const show = (pair) => pair.join(' / ')
console.table(
  times.map((seconds) => {
    const p = rootPose(seconds),
      before = templeLines(p, C),
      after = templeLines(p, D)
    const drop = after.map((s, i) => +(s.tips[1][1] - before[i].tips[1][1]).toFixed(2))
    return { seconds, C: show(span(before)), D: show(span(after)), drop: show(drop) }
  }),
)
let max = 0,
  poses = 0
for (let i = -11; i <= 11; i++)
  for (let j = -11; j <= 11; j++) {
    const q = templeLines({ ...rest(), x: i / 10, y: j / 10 }, D)
    max = Math.max(max, ...span(q))
    poses++
  }
console.log({ poses, mainArcs: 2 * poses, maxInwardDistance: max })
if (process.argv[2]) {
  const { width, height, data } = PNG.sync.read(await readFile(process.argv[2]))
  const cell = 1080
  assert.deepEqual([width, height], [2 * cell, times.length * cell])
  const summary = times.map((seconds, row) => {
    let changes = 0,
      worst = 0
    for (let y = 88; y < cell; y++)
      for (let x = 0; x < cell; x++) {
        const start = ((row * cell + y) * width + x) * 4
        let delta = 0
        for (let k = start; k < start + 4; k++)
          delta = Math.max(delta, Math.abs(data[k] - data[k + 4 * cell]))
        if (delta > 5) changes++
        worst = Math.max(worst, delta)
      }
    if (seconds === 0) assert.ok(worst <= 1, 'Unexpected change at rest')
    else assert.ok(changes > 1000, 'Missing hair deformation')
    return { seconds, changes, worst }
  })
  console.table(summary)
}
