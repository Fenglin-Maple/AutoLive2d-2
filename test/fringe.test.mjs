import { test } from 'node:test'
import assert from 'node:assert/strict'
import { PNG } from 'pngjs'
import { readFileSync } from 'node:fs'
import { makeHead } from '../public/volume.js'
import { makeHead as prior } from '../public/v4/volume.js'
import * as v4 from '../public/v4/rig.js'
import { newRig, parts, rest, frame, parseRig } from '../public/rig.js'
import { lockTable, section } from '../public/fringe.js'
import { clusters } from '../public/clusters.js'
import { bakeSweep } from '../public/motion.js'
const byId = Object.fromEntries(parts.map((p) => [p.id, p]))
test('all sufficiently opaque fringe texels belong to a lock, including the two crossing tips', () => {
  const { width, height, data } = PNG.sync.read(
    readFileSync(new URL('../public/assets/fringe.png', import.meta.url)),
  )
  const table = lockTable()
  assert.equal(table.height, 14)
  assert.equal(table.data.length, 14 * width * 4)
  assert.deepEqual(
    clusters.flatMap((c) => c[1]).sort(),
    parts
      .filter((p) => p.group === '前发')
      .map((p) => p.id)
      .sort(),
  )
  const coverage = new Uint8Array(width * height)
  for (const {
    lock,
    uv: [l, t, r, b],
  } of parts.filter((p) => p.lock)) {
    let area = 0
    for (let y = t; y < b; y++) {
      const pos = (lock.index * width + y) * 4
      const [x0, x1, alpha] = table.data.subarray(pos, pos + 3)
      if (alpha < 0.12) continue
      assert.ok(x0 >= l && x1 <= r, lock.id + ' ' + y)
      for (let x = Math.round(x0); x < Math.round(x1); x++) {
        coverage[width * y + x] = 1
        if (data[4 * (width * y + x) + 3] > 127) area++
      }
    }
    assert.ok(area > 3900, lock.id)
  }
  let skipped = 0
  for (let i = 0; i < coverage.length; i++) if (!coverage[i] && data[4 * i + 3] >= 128) skipped++
  assert.equal(skipped, 0)
})
test('both cheeks recede, and the diagonal chin rounds without losing the upward return plane', () => {
  const width = (h, d) => h.rim(1, h.maxY - d) - h.rim(-1, h.maxY - d)
  for (const side of [-1, 1]) {
    const a = makeHead(side, 0, 0, 0, 0),
      b = prior(side, 0, 0, 0, 0)
    const y = a.anchor('ear', -side)[1]
    assert.ok(side * (a.rim(-side, y) - b.rim(-side, y)) > 16)
    const ear = side > 0 ? 'earL' : 'earR'
    const v5 = frame({ ...rest(), x: side }, newRig())(byId[ear])
    const old = v4.frame({ ...v4.rest(), x: side }, v4.newRig())(v4.parts.find((p) => p.id === ear))
    const u = side > 0 ? 0 : 1
    assert.ok(side * (v5(u, 0.5)[0] - old(u, 0.5)[0]) > 24)
    for (const open of [0, 0.5, 1]) {
      const h = makeHead(side, 1, 0, 0, open),
        prev = prior(side, 1, 0, 0, open)
      assert.ok(width(h, 12) > width(prev, 12) + 19)
      assert.ok(h.maxY > h.anchor('lip')[1] + 47)
      // Retain the previous width requirement when rounding is disabled.
      const baseline = makeHead(side, 1, 0, 0, open, true, 1, null, { cheekVolume: 0 })
      assert.ok(Math.abs(width(baseline, 78) - width(prev, 78)) < 14)
      // Only the visible bank gains volume.
      const extra = width(h, 78) - width(baseline, 78)
      assert.ok(extra > 20 && extra < 32)
      assert.equal(h.rim(side, h.maxY - 78), baseline.rim(side, baseline.maxY - 78))
      assert.ok(h.maxY < prev.maxY)
      const up = makeHead(side, -1, 0, 0, open, true, 1, null, { chinReturn: 0 })
      assert.ok(up.maxY - up.chin[1] > 48)
    }
  }
})
function project(scene, id) {
  const p = byId[id],
    [l, t, r, b] = p.uv,
    at = scene(p)
  return (x, y) => at((x - l) / (r - l), (y - t) / (b - t))
}
test('shared UV samples acquire independent depth and springs, zero layer spacing collapses them', () => {
  const rig = newRig()
  const point = (pose, amount) => {
    const f = frame({ ...rest(), ...pose }, { ...rig, plane: amount })
    return ['reverse', 'center', 'curl'].map((id) => project(f, id)(584, 575))
  }
  for (const sign of [-1, 1]) {
    const pose = { x: sign, y: 1 }
    const [a, b, c] = point(pose, 1)
    assert.ok(sign * (b[0] - a[0]) > 4 && sign * (c[0] - b[0]) > 4 && c[1] - a[1] > 8)
    const [l, , r] = point(pose, 0)
    assert.ok(Math.hypot(l[0] - r[0], l[1] - r[1]) < 0.001)
  }
  const play = bakeSweep(),
    f = play(3.04)
  assert.ok(Math.abs(f.flyaway - f.fringeBase) > 1)
  assert.deepEqual(f, play(3.04))
  assert.equal(parseRig(v4.newRig()).plane, 1)
  assert.throws(() => parseRig({ ...rig, plane: 2 }))
})
test('outer hair and temple panels overlap along the moving seam on the 8 s trace', () => {
  const play = bakeSweep(),
    rig = newRig()
  // Compare banks at the SAME screen height even when pitched.
  const line = (f, id, bank) => {
    const part = byId[id],
      at = project(f, id),
      points = []
    for (let y = 292; y <= 914; y += 7) points.push(at(section(part.lock, y)[bank], y))
    return points
  }
  let worst = -Infinity,
    where
  for (let k = 0; k < 240; k++) {
    const pose = play(k / 30),
      f = frame({ ...pose, z: 0 }, rig)
    for (const [a, b] of [
      ['wingL', 'fringeL'],
      ['fringeR', 'wingR'],
    ]) {
      const edge = line(f, a, 1),
        rim = line(f, b, 0)
      for (const [x, y] of edge.slice(15, -13)) {
        const i = rim.findIndex((p) => p[1] > y)
        assert.ok(i > 0)
        const [rx, ry] = rim[i - 1],
          [nx, ny] = rim[i]
        const gap = rx + ((nx - rx) * (y - ry)) / (ny - ry) - x
        if (gap > worst) {
          worst = gap
          where = { k, a, x, y, gap }
        }
      }
    }
  }
  assert.ok(worst < 0, JSON.stringify(where))
})
