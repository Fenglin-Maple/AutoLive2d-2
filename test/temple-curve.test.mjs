import test from 'node:test'
import assert from 'node:assert/strict'
import { newRig, parseRig, frame, parts, rest } from '../public/rig.js'
import { checkpoints, rootPose } from '../public/root-study.js'
import { templeSheets } from '../public/temple-arc.js'
import { fairCurve, sideTrace, outerTrace, unrollPoint } from '../public/temple-curve.js'
import { reverseBend, templeLines } from '../public/temple-curve-view.js'
import { bakeHair } from '../public/sway.js'
const C = { ...newRig(), rootArc: 1, templeWrap: 1 },
  D = { ...C, templeCurve: 1, templeFall: 1 }
const compare = (p, rig) => templeLines(p, rig).map(({ guide }, i) => reverseBend(guide, 2 * i - 1))

test('legacy C keeps its settings; arc and drop persist independently', () => {
  const old = { ...C, faceShadows: false, hairGlints: false }
  delete old.templeCurve
  delete old.templeFall
  assert.deepEqual(parseRig(old), { ...old, templeCurve: 0, templeFall: 0 })
  const updated = { ...old, templeCurve: 0.92, templeFall: 0.57 }
  assert.deepEqual(parseRig(JSON.parse(JSON.stringify(updated))), updated)
  for (const key of ['templeCurve', 'templeFall'])
    for (const value of [-0.01, 1.01, false, null, NaN]) assert.throws(() => parseRig({ ...C, [key]: value }))
})
test('a smooth guide has non-increasing tangents in spite of oscillation in the input', () => {
  const rows = [0, 4, 6, 5, 5.2, 7, 6].map((x, y) => ({ x, y }))
  const guide = fairCurve(rows, 6, 0.25)
  assert.ok(guide.k >= 0 && guide.p >= 0)
  assert.ok(
    reverseBend(
      rows.map(({ x, y }) => [x, y]),
      1,
    ) > 0,
  )
  assert.ok(
    reverseBend(
      Array.from({ length: 51 }, (_, i) => [guide.xAt(i * 0.12), i * 0.12]),
      1,
    ) < 0.000001,
  )
  for (let i = 0; i < sideTrace.length; i++) {
    const [y, l, r] = sideTrace[i],
      [yo, lo, ro] = outerTrace[i]
    assert.equal(y, 200 + i * 40)
    assert.equal(y, yo)
    assert.ok(lo < l && l < r && r < ro)
  }
})
test('both diagonal bows lose the inward S and the screen-space traces stay smooth across 529 poses', () => {
  for (const [t, j] of [
    [3.28, 1],
    [6.96, 0],
  ]) {
    const a = compare(rootPose(t), C)[j],
      b = compare(rootPose(t), D)[j]
    assert.ok(a > 6 && b < 0.6 && b < a * 0.08)
  }
  for (let ix = -11; ix <= 11; ix++)
    for (let iy = -11; iy <= 11; iy++) {
      const p = { ...rest(), x: ix / 10, y: iy / 10, z: Math.sin(ix + 0.2 * iy) }
      for (const n of compare(p, D)) assert.ok(n < 1.05, [ix, iy, n].join('/'))
    }
})
test('tips settle toward the cheek on both sides without pulling the far lock across the face', () => {
  for (const [, t] of checkpoints.slice(1)) {
    const p = rootPose(t),
      h = frame(p, D).head
    const a = templeLines(p, C),
      b = templeLines(p, D)
    for (const j of [0, 1])
      for (const k of [0, 1]) {
        const [x, y] = unrollPoint(h, a[j].tips[k]),
          [u, v] = unrollPoint(h, b[j].tips[k])
        const side = j * 2 - 1
        assert.ok(v - y > 9 && v - y < 27, [t, j, k, v - y].join('/'))
        assert.ok(Math.abs(u - x) < 40)
        const before = Math.abs(h.rim(side, y) - x),
          after = Math.abs(h.rim(side, v) - u)
        if (side * p.x < 0) {
          assert.ok((u - x) * side > 10, 'near tips move toward the ear')
          assert.ok(after < before, [t, j, k, before, after].join('/'))
        } else {
          assert.ok(after < 23, 'far tips must stay by the projected cheek')
          if (k === 1) assert.ok(after < before)
        }
      }
  }
})
test('C and D match in front and preserve the face, eyes, central bangs, hairpin and collar at all stops', () => {
  for (const [, t] of checkpoints) {
    const p = rootPose(t),
      a = frame(p, C),
      b = frame(p, D)
    for (const q of [...parts, ...templeSheets]) {
      if (
        p.x !== 0 &&
        ['bang', 'cheekLock', 'templeArc'].includes(q.role) &&
        !['center', 'reverse', 'curl'].includes(q.id)
      )
        continue
      for (const [u, v] of [
        [0.35, 0.21],
        [0.5, 0.5],
        [0.87, 0.98],
      ])
        assert.deepEqual(a(q)(u, v), b(q)(u, v), q.id)
    }
  }
})
test('animated reversals keep their shape, are seekable and have no isolated jumps', () => {
  const motion = bakeHair()
  for (const run of [rootPose, motion]) {
    let prev
    for (let j = 0; j <= 480; j++) {
      const p = run(j / 60),
        lines = templeLines(p, D)
      const now = lines.flatMap(({ guide, tips }, index) => {
        assert.ok(reverseBend(guide, 2 * index - 1) < 1.2)
        return [...guide, ...tips]
      })
      if (prev)
        for (const [i, [x, y]] of now.entries()) assert.ok(Math.hypot(x - prev[i][0], y - prev[i][1]) < 21)
      prev = now
    }
    assert.deepEqual(templeLines(run(3.28), D), templeLines(run(3.28), D))
  }
})
