import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import * as v10 from '../public/v10/rig.js'
import { newRig, frame, rest, parts } from '../public/v11/rig.js'
import { baseline, defaults, matched, presets } from '../public/neck/choice.js'
import { tracks } from '../public/neck/study.js'
import { bottomAt } from '../public/jaw-guide.js'
import { standard } from '../public/neck/contact.js'

const clips = tracks()
const near = (x, y, t = 1e-6) => assert.ok(Math.abs(x - y) < t, x + ' vs ' + y)
// Node does not resolve the scoped import map in jaw.html. The V11
// renderer and the study share the same head projection.
const head = (pose, style) => frame(pose, { ...newRig(), chinReturn: style.chinReturn }).head
test('the comparison replaces just the volume solver of the historical rig in this page', async () => {
  const html = await readFile(new URL('../public/jaw.html', import.meta.url), 'utf8')
  const map = JSON.parse(html.match(/<script type="importmap">([\s\S]*?)<\/script>/)[1])
  assert.deepEqual(map, { scopes: { '/v10/rig.js': { '/v10/volume.js': '/v11/volume.js' } } })
  assert.deepEqual(baseline, { ...standard, chinReturn: 0 })
  assert.deepEqual(standard, { line: 1, color: 1, span: 0.96, shade: 0.49 })
  assert.deepEqual(defaults, { chinReturn: 0.5, line: 1, color: 0.88, span: 0.92, shade: 0.59 })
  for (const style of Object.values(presets)) {
    assert.deepEqual(matched(style), { ...baseline, chinReturn: style.chinReturn })
    assert.ok(style.chinReturn > 0 && style.chinReturn < 1)
  }
})
test('zero recovery reproduces both V10 face banks through turns and speech', () => {
  for (const sample of Object.values(clips)) {
    for (let i = 0; i < 480; i += 7) {
      const p = sample(i / 60)
      const a = head(p, baseline),
        ref = v10.frame(p, v10.newRig()).head
      for (let j = 0; j <= 80; j++)
        for (const u of [0, 1]) assert.deepEqual(a.face(u, j / 80), ref.face(u, j / 80))
    }
  }
})
test('the midpoint is a vertex blend and retains more jaw thickness than full recovery', () => {
  for (const x of [-1, 1])
    for (const mouth of [0, 0.65, 1]) {
      const p = { ...rest(), x, y: -1, mouth }
      const a = head(p, baseline),
        full = head(p, { chinReturn: 1 })
      const b = head(p, defaults)
      assert.ok(a.maxY > b.maxY && b.maxY > full.maxY)
      if (!mouth) {
        near(a.maxY - b.maxY, 5.37, 0.01)
        near(Math.abs(b.floor.x - a.floor.x), 30.38, 0.01)
        near(bottomAt(a, 0) - bottomAt(b, 0), 16.39, 0.02)
      }
      for (const style of Object.values(presets)) {
        const m = head(p, style)
        for (let j = 0; j <= 80; j++)
          for (const u of [0, 1]) {
            const from = a.face(u, j / 80),
              to = full.face(u, j / 80),
              point = m.face(u, j / 80)
            for (let axis = 0; axis < 2; axis++)
              near(point[axis], from[axis] + (to[axis] - from[axis]) * style.chinReturn)
          }
      }
    }
})
test('neutral, downward and level poses are identical, and the eyes and mouth stay anchored', () => {
  for (const x of [-1, 0, 1])
    for (const y of [-1, 0, 1]) {
      const p = { ...rest(), x, y, z: 0.53, mouth: 0.64, smile: 0.78 }
      const a = frame(p, { ...newRig(), chinReturn: 0 }),
        b = frame(p, { ...newRig(), chinReturn: defaults.chinReturn })
      if (!x || y >= 0)
        for (let j = 0; j <= 80; j++)
          for (const u of [0, 1]) assert.deepEqual(a.head.face(u, j / 80), b.head.face(u, j / 80))
      for (const part of parts.filter((p) => p.ocular || p.role === 'mouth' || p.id === 'nose')) {
        for (const [u, v] of [
          [0.12, 0.9],
          [0.5, 0.5],
          [0.97, 0.12],
        ])
          assert.deepEqual(a(part)(u, v), b(part)(u, v))
      }
    }
})
test('each candidate keeps a continuous floor through both full tracks', () => {
  for (const sample of Object.values(clips)) {
    for (const style of [baseline, ...Object.values(presets)]) {
      let prev
      for (let i = 0; i < 480; i++) {
        const h = head(sample(i / 60), style)
        if (prev) assert.ok(Math.hypot(h.floor.x - prev.x, h.floor.y - prev.y) < 5.7)
        prev = h.floor
        for (let j = 55; j <= 80; j++) {
          const a = h.face(0, j / 80),
            b = h.face(1, j / 80)
          assert.ok((b[0] - a[0]) * h.c + (b[1] - a[1]) * h.s > 0)
        }
      }
    }
  }
})
