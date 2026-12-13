import test from 'node:test'
import assert from 'node:assert/strict'
import { newRig, parseRig, frame, parts, rest } from '../public/rig.js'
import { rootProjector, rootHeight } from '../public/root-arc.js'
import { rootPose, checkpoints, rootLandmarks, rootCamera } from '../public/root-study.js'

const base = newRig(),
  rounded = { ...base, rootArc: 1 }
const near = (x, y, eps = 0.00001) => assert.ok(Math.abs(x - y) < eps, x + ' vs ' + y)
const hair = parts.filter((q) => q.lock)
const screen = (state, part, x, y) => {
  const [l, t, r, b] = part.uv
  return state(part)((x - l) / (r - l), (y - t) / (b - t))
}
test('root curvature is optional for saved V13 rigs and does not couple lighting switches', () => {
  const previous = { ...base, jawMode: 'A', v11Features: false, faceShadows: false, hairGlints: false }
  delete previous.rootArc
  assert.equal(base.rootArc, 0)
  assert.deepEqual(parseRig(previous), { ...previous, rootArc: 0 })
  const state = { ...previous, rootArc: 0.73 }
  assert.deepEqual(parseRig(JSON.parse(JSON.stringify(state))), state)
  for (const rootArc of [null, '1', false, -0.1, Infinity, 1.01])
    assert.throws(() => parseRig({ ...previous, rootArc }))
})
test('straight-on views stay unchanged and the change ends before the fringe tips', () => {
  for (const x of [-1, 0, 1])
    for (const y of [-1, 0, 1]) {
      const p = { ...rest(), x, y, z: 0.57, swing: -28, mouth: 0.75 }
      const a = frame(p, base),
        b = frame(p, rounded)
      for (const part of parts) {
        const at = a(part),
          next = b(part)
        for (const v of [0, 0.43, 0.72, 1]) {
          if (x && part.lock && part.box[1] + v * part.box[3] < rootHeight) continue
          for (const u of [0.15, 0.52, 0.98]) assert.deepEqual(at(u, v), next(u, v), part.id)
        }
      }
    }
})
test('the near temple spreads, the far temple compresses and the part stays attached', () => {
  for (const t of [1.28, 4.97]) {
    const p = rootPose(t),
      a = rootLandmarks(p, base),
      b = rootLandmarks(p, rounded)
    const spans = (s) => [s.part[0] - s.arc[0][0], s.arc.at(-1)[0] - s.part[0]]
    const far = p.x < 0 ? 0 : 1,
      near = 1 - far
    assert.ok(spans(b)[near] - spans(a)[near] > 20)
    assert.ok(spans(a)[far] - spans(b)[far] > 16)
    assert.ok(spans(b)[near] > spans(b)[far])
    assert.ok(Math.hypot(...a.part.map((v, i) => v - b.part[i])) < 1)
    assert.deepEqual(a.tip, b.tip)
    assert.ok((b.top[0] - a.top[0]) * p.x < -4)
  }
})
test('both banks use a mirrored field that tapers to zero on the lower fringe', () => {
  for (const y of [-1, -0.23, 0, 0.64, 1]) {
    const field = (sign) =>
      rootProjector(frame({ ...rest(), x: 0.9 * sign, y }, rounded).head, 0.9 * sign, y, 1)
    const a = field(-1),
      b = field(1)
    for (const Y of [0, 60, 120, 200, 310, rootHeight - 1e-3, rootHeight])
      for (const X of [-300, -110, 0, 90, 246]) {
        const [x1, y1] = a(X, Y, 0, 0),
          [x2, y2] = b(-X, Y, 0, 0)
        near(x1, -x2)
        near(y1, y2)
        if (Y >= rootHeight - 0.001) near(Math.hypot(x1, y1), 0)
      }
  }
})
test('the cap and all overlapping windows receive the same correction at a common atlas point', () => {
  const cap = hair.find((p) => p.id === 'cap')
  for (const [, t] of checkpoints) {
    const p = rootPose(t),
      a = frame(p, base),
      b = frame(p, rounded)
    for (const part of hair) {
      const [l, top, r, bottom] = part.uv
      if (top > 428) continue
      const x = (l + r) / 2,
        y = (top + Math.min(428, bottom)) / 2
      const delta = (q) => screen(b, q, x, y).map((v, i) => v - screen(a, q, x, y)[i])
      const from = delta(cap),
        to = delta(part)
      near(from[0], to[0])
      near(from[1], to[1])
    }
  }
})
test('root motion loops, shares a fixed camera on the pair and crosses neutral without a jump', () => {
  assert.deepEqual(rootPose(0), rootPose(8))
  let prev
  for (let i = 0; i <= 480; i++) {
    const p = rootPose(i / 60)
    const a = rootLandmarks(p, base),
      b = rootLandmarks(p, rounded)
    const delta = b.arc.map(([x, y], j) => [x - a.arc[j][0], y - a.arc[j][1]])
    if (prev)
      for (const [j, [x, y]] of delta.entries())
        assert.ok(Math.hypot(x - prev[j][0], y - prev[j][1]) < 2.5, 'jump ' + i)
    prev = delta
    for (const shot of ['detail', 'head', 'body']) {
      const origin = rootCamera(p, shot, 1000, 934)
      for (const [x, y] of [...b.arc, b.top]) {
        assert.ok(Math.abs(x * origin.scale + origin.x - 500) < 500)
        assert.ok(Math.abs(y * origin.scale + origin.y - 467) < 467)
      }
    }
  }
})
