import test from 'node:test'
import assert from 'node:assert/strict'
import { frame, rest, parseRig, parts } from '../public/rig.js'
import { whorlRig, hairPreset } from '../public/whorl-study.js'
import { crest } from '../public/crest.js'
import { archPose } from '../public/arch-study.js'
import { bakeGravity } from '../public/gravity-study.js'
import { unrollPoint } from '../public/temple-curve.js'
const I = whorlRig('I'),
  J = whorlRig('J')
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1])
const det = ([x, y], [a, b], [c, d]) => (a - x) * (d - y) - (b - y) * (c - x)
function scan(scene) {
  const at = scene(crest)
  let prev
  for (let j = 0; j <= crest.m; j++) {
    const row = Array.from({ length: crest.n + 1 }, (_, k) => at(k / crest.n, j / crest.m))
    if (prev)
      for (let k = 0; k < crest.n; k++) {
        const area = Math.min(det(prev[k], prev[k + 1], row[k]), det(row[k], prev[k + 1], row[k + 1]))
        if (!(area > 0)) assert.fail([j, k, area].join('/'))
      }
    prev = row
  }
}
test('J is reversible and old I saves preserve their original appearance', () => {
  const old = { ...I }
  delete old.crestStand
  delete old.templeGuard
  assert.deepEqual(parseRig(old), I)
  assert.deepEqual({ ...J, ...hairPreset('I') }, I)
  assert.deepEqual({ ...I, crestStand: 1, templeGuard: 1 }, J)
  const save = { ...J, crestStand: 0.61, templeGuard: 0.76, crestCurl: -0.47, faceShadows: false }
  assert.deepEqual(parseRig(JSON.parse(JSON.stringify(save))), save)
  for (const k of ['crestStand', 'templeGuard'])
    for (const v of [true, '1', NaN, 1.01, -0.01, null]) assert.throws(() => parseRig({ ...save, [k]: v }))
})
test('pitch rotates the free root away from the cap without moving the attachment or the other locks', () => {
  for (const x of [-1, 0, 1])
    for (const z of [-0.8, 0, 0.8]) {
      const p = { ...rest(), x, y: 1, z },
        a = frame(p, I),
        b = frame(p, J)
      for (let i = 0; i <= 8; i++)
        for (let k = 0; k <= 6; k++) assert.deepEqual(a(crest)(k / 6, i / 96), b(crest)(k / 6, i / 96))
      const read = (f) => {
        const pt = (i) => unrollPoint(f.head, f(crest)(0.5, i / 96))
        const o = pt(8),
          r = pt(18)
        return (Math.atan2(o[1] - r[1], o[0] - r[0]) * 180) / Math.PI
      }
      assert.ok(read(b) - read(a) > 17)
      for (const part of parts) assert.deepEqual(a(part)(0.3, 0.45), b(part)(0.3, 0.45))
      const high = b(crest)(0.5, 0.34),
        low = a(crest)(0.5, 0.34)
      assert.ok(dist(low, high) > 26)
      assert.ok(
        Math.abs(dist(low, frame(p, { ...J, crestStand: 0.5 })(crest)(0.5, 0.34)) - dist(low, high) * 0.5) <
          0.01,
      )
      assert.deepEqual(frame(p, { ...J, templeGuard: 0 })(crest)(0.5, 0.34), high)
      for (const y of [-1, 0]) {
        const q = { ...p, y }
        assert.deepEqual(frame(q, J)(crest)(0.5, 0.34), frame(q, I)(crest)(0.5, 0.34))
      }
    }
})
test('crest winding survives the full grid, maximum curl with rebound, and the moving camera', () => {
  for (let i = -11; i <= 11; i++)
    for (let j = -11; j <= 11; j++) scan(frame({ ...rest(), x: i / 10, y: j / 10 }, J))
  for (const x of [-1.1, 0, 1.1])
    for (const y of [0.55, 0.9, 1.1])
      for (const crestCurl of [-1, 1])
        for (const crestLift of [0, 1])
          for (const crestArch of [-17, 17])
            for (const crestTail of [-30, 30])
              for (const crestSway of [-31, 31])
                scan(
                  frame(
                    { ...rest(), x, y, z: 0.75, crestArch, crestTail, crestSway },
                    { ...J, crestCurl, crestLift, physics: 2 },
                  ),
                )
  const track = bakeGravity()
  for (let i = 0; i < 480; i++) scan(frame(track(i / 60), J))
})
test('turn and roll loop stays continuous and reaches the poses used for diagnosis', () => {
  assert.deepEqual(archPose(0), archPose(8))
  const at = (t) => frame(archPose(t), J)(crest)(0.5, 0.3)
  let before = at(0)
  for (let i = 1; i <= 480; i++) {
    const next = at(i / 60)
    assert.ok(dist(before, next) < 19)
    before = next
  }
  assert.equal(archPose(0.94).y, 1)
  assert.equal(archPose(2.6).x, -1)
  assert.equal(archPose(5.4).x, 1)
  assert.equal(archPose(3.46).z, -0.86)
})
