import test from 'node:test'
import assert from 'node:assert/strict'
import { rest, newRig, frame, parts } from '../public/v10/rig.js'
import { contactStrip, exposure, junction, standard, stride, stripSize } from '../public/neck/contact.js'
import { tracks, framing } from '../public/neck/study.js'

const clips = tracks(),
  rig = newRig()
const near = (a, b, e = 1e-5) => assert.ok(Math.abs(a - b) < e, a + ' vs ' + b)

test('the V10 neck experiment fades in only on a side lift and respects the rig angles', () => {
  for (const x of [-1, 1]) {
    assert.equal(exposure({ ...rest(), x, y: -1 }, rig), 1)
    for (const y of [0, 0.5, 1]) assert.equal(exposure({ ...rest(), x, y }, rig), 0)
    for (const key of ['turn', 'tilt'])
      assert.equal(exposure({ ...rest(), x, y: -1 }, { ...rig, [key]: 0 }), 0)
    let previous = 0
    for (let i = 0; i <= 100; i++) {
      const n = exposure({ ...rest(), x, y: -i / 100 }, rig)
      assert.ok(n >= previous && n - previous < 0.02)
      previous = n
    }
  }
  assert.equal(exposure({ ...rest(), y: -1 }, rig), 0)
})

test('the experimental strip follows the actual rolled V10 shadow without moving any pose or rig setting', () => {
  const shadow = parts.find((p) => p.id === 'shadow')
  const backup = structuredClone(rig)
  for (const name of ['profile', 'talk']) {
    let last = null,
      count = 0
    for (let i = 0; i < 480; i++) {
      const pose = Object.freeze(clips[name](i / 60))
      if (!exposure(pose, rig)) {
        last = null
        continue
      }
      count++
      const scene = frame(pose, rig)
      const at = scene(shadow)
      const zone = junction(pose, rig)
      for (let j = 18; j <= 30; j++) {
        const [x, y] = at(j / shadow.n, 7 / 98)
        near(zone.edge(x), y)
      }
      const seam = zone.edge(zone.middle)
      if (last !== null) assert.ok(Math.abs(last - seam) < 4)
      last = seam
      assert.ok(zone.left(seam) < zone.middle - 44 && zone.right(seam) > zone.middle + 44)
      const band = contactStrip(zone, standard.span)
      assert.ok(band && band.vertices.every(Number.isFinite))
    }
    assert.ok(count > 160)
  }
  assert.deepEqual(rig, backup)
})

test('both oblique angles mirror, and the strip never reverses or samples past the neck', () => {
  const [l, r] = [-1, 1].map((x) => junction({ ...rest(), x, y: -1 }, rig))
  near(l.middle, -r.middle)
  for (let x = -55; x <= 55; x++) near(l.edge(l.middle + x), r.edge(r.middle - x))
  for (const z of [l, r, junction(clips.talk(6.82), rig)]) {
    for (const span of [0.5, 0.96, 1.35]) {
      const data = new Float32Array(stripSize)
      const { above, below, vertices } = contactStrip(z, span, data)
      assert.equal(vertices, data)
      let prev = -Infinity
      for (let j = 0; j < data.length; j += 2 * stride) {
        const [x, y, dy, margin, inset, scale] = data.subarray(j, j + stride)
        const p = data.subarray(j + stride, j + 2 * stride)
        assert.ok(x > prev && scale >= 1 && scale <= 1.75)
        prev = x
        near(x, p[0])
        near(dy, -above)
        near(p[1] - y, above + below, 1e-4)
        near(y - dy, z.edge(x), 1e-4)
        if (margin > 0) {
          assert.ok(x + inset > z.left(p[1]) + 9 && x + inset < z.right(p[1]) - 9)
        }
      }
    }
  }
})

test('contact remains on screen for both tracks and all three framings', () => {
  for (const sample of Object.values(clips))
    for (let i = 0; i < 480; i += 5) {
      const p = sample(i / 60)
      if (!exposure(p, rig)) continue
      const zone = junction(p, rig)
      for (const shot of ['face', 'neck', 'jaw']) {
        const { x, y, scale } = framing(p, shot, 824, 824)
        for (const offset of [-45, 0, 45]) {
          const u = zone.middle + offset
          const v = zone.edge(u)
          assert.ok(x + u * scale > 0 && x + u * scale < 824)
          assert.ok(y + (v - 23) * scale > 0 && y + (v + 54) * scale < 824)
        }
      }
    }
})
