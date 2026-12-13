import { readFileSync } from 'node:fs'
import { PNG } from 'pngjs'
import assert from 'node:assert/strict'
import { rest, frame } from '../public/rig.js'
import { whorlRig } from '../public/whorl-study.js'
import { bowSheetStops } from '../public/bow-study.js'
import { inkFocus, inkViews } from '../public/arch-study.js'
import { locks, section } from '../public/fringe.js'
import { atlasProjector } from '../public/temple-curve-view.js'
import { unrollPoint } from '../public/temple-curve.js'
import { crest } from '../public/crest.js'

const I = whorlRig('I'),
  J = whorlRig('J')
const round = (v) => +v.toFixed(2)
function read(p, rig) {
  const f = frame(p, rig),
    at = f(crest)
  const point = (i) => unrollPoint(f.head, at(0.5, i / crest.m))
  const a = point(8),
    b = point(18)
  const angle = (Math.atan2(a[1] - b[1], a[0] - b[0]) * 180) / Math.PI
  const rise = a[1] - Math.min(...Array.from({ length: crest.m - 7 }, (_, i) => point(i + 8)[1]))
  return { angle: round(angle), rise: round(rise) }
}
console.table(
  [-1, 0, 1].map((x) => {
    const p = { ...rest(), x, y: 1 },
      a = read(p, I),
      b = read(p, J)
    assert.ok(b.angle > a.angle + 17)
    return { x, angleI: a.angle, angleJ: b.angle, riseI: a.rise, riseJ: b.rise }
  }),
)
if (process.argv[2]) {
  const { width, height, data } = PNG.sync.read(readFileSync(process.argv[2]))
  assert.deepEqual([width, height], [2160, 714 * bowSheetStops.length])
  console.table(
    bowSheetStops.map(([pose], row) => {
      let worst = 0,
        changed = 0
      for (let y = 82; y < 714; y++)
        for (let x = 0; x < 1080; x++) {
          const start = 4 * ((row * 714 + y) * width + x)
          let d = 0
          for (let k = start; k < start + 4; k++) d = Math.max(d, Math.abs(data[k] - data[k + 4320]))
          if (d > 5) changed++
          worst = Math.max(worst, d)
        }
      if (pose === '正面' || pose === '抬头') assert.ok(worst <= 1)
      if (['左下', '右下', '低头'].includes(pose)) assert.ok(changed > 1000)
      return { pose, worst, changed }
    }),
  )
}
if (process.argv[3]) {
  const { data, width, height } = PNG.sync.read(readFileSync(process.argv[3]))
  const w = 358,
    h = 560
  assert.deepEqual([width, height], [w * 8, h * inkViews.length])
  // The last columns contain alpha from single-lock passes, with
  // the full overlap buffer. Sample inside the painted band to avoid
  // mistaking the antialiased silhouette for a loss of opacity.
  function probe(j, [x, y, z, s], inset) {
    const p = { ...rest(), x, y, z },
      key = s === 1 ? 'wingR' : 'wingL'
    const mid = inkFocus(p, s),
      at = atlasProjector(frame(p, I))
    const samples = [[], []],
      pink = [0, 0]
    for (let row = 380; row <= 900; row += 4) {
      const q = section(locks[key], row)
      const pt = at(key, (s < 0 ? q[1] : q[0]) + s * inset, row)
      const X = Math.floor(w / 2 + ((pt[0] - mid[0]) * h) / 410),
        Y = Math.floor(h / 2 + ((pt[1] - mid[1]) * h) / 410)
      if (X < 0 || X >= w || Y < 33 || Y >= h) continue
      for (let c = 0; c < 2; c++) {
        const start = 4 * ((h * j + Y) * width + X)
        samples[c].push(data[start + 4 * w * (6 + c) + 3])
        const o = start + 4 * w * (c ? 5 : 2)
        if (data[o] > data[o + 1] + 20 && data[o + 2] > data[o + 1] + 20) pink[c]++
      }
    }
    const average = (q) => round(q.reduce((a, b) => a + b, 0) / q.length)
    assert.ok(samples[1].length > 110 && Math.min(...samples[1]) >= 245)
    if (s * x === 1 && y === 0) assert.ok(average(samples[0]) < 60 && pink[0] > 95)
    assert.equal(pink[1], 0)
    return {
      x,
      y,
      z,
      side: s,
      inset,
      n: samples[1].length,
      I: average(samples[0]),
      J: average(samples[1]),
      hiddenI: pink[0],
      hiddenJ: pink[1],
    }
  }
  console.table(inkViews.flatMap((p, j) => [8, 23].map((d) => probe(j, p, d))))
}
