import test from 'node:test'
import assert from 'node:assert/strict'
import { frame, rest, parts, parseRig } from '../public/rig.js'
import { whorlRig, partingPoints, hairPreset } from '../public/whorl-study.js'
import { bowPose, bowSheetStops } from '../public/bow-study.js'
import { atlasProjector, reverseBend } from '../public/temple-curve-view.js'
import { lockBanks } from '../public/sidelock-study.js'
import { opening } from '../public/bow.js'
const F = whorlRig('F'),
  G = whorlRig('G')
const keys = ['bowGap', 'rootLay', 'farEye']
const part = (id) => parts.find((q) => q.id === id)
const delta = (p, id, x, y, rig = G) => {
  const a = atlasProjector(frame(p, F))(id, x, y)
  const b = atlasProjector(frame(p, rig))(id, x, y)
  return b.map((v, k) => v - a[k])
}
test('legacy F and reversible G presets preserve custom light and expression settings', () => {
  const old = { ...F }
  for (const key of keys) delete old[key]
  assert.deepEqual(parseRig(old), F)
  assert.deepEqual({ ...G, ...hairPreset('F') }, F)
  const saved = {
    ...G,
    bowGap: 0.43,
    rootLay: 0.65,
    farEye: 0.72,
    v11Features: false,
    faceShadows: false,
    partingLight: false,
  }
  assert.deepEqual(parseRig(JSON.parse(JSON.stringify(saved))), saved)
  assert.equal({ ...saved, ...hairPreset('G') }.v11Features, false)
  for (const key of keys)
    for (const bad of [-0.1, 1.05, null, false, '1', NaN]) assert.throws(() => parseRig({ ...G, [key]: bad }))
})
test('diagonal bow releases only the far side, lays back the near crown and preserves the E part', () => {
  for (const side of [-1, 1]) {
    const p = { ...rest(), x: side, y: 1 }
    const wing = side < 0 ? ['wingL', 244, 800] : ['wingR', 1006, 800]
    const near = side < 0 ? ['wingR', 1006, 800] : ['wingL', 244, 800]
    const root = side < 0 ? ['cap', 795, 66] : ['cap', 454, 54]
    const [dx, dy] = delta(p, ...wing)
    assert.ok(side * dx > 26 && dy > 22)
    assert.deepEqual(delta(p, ...near), [0, 0])
    const [rx, ry] = delta(p, ...root)
    assert.ok(-side * rx > 16 && ry > 8)
    assert.deepEqual(delta(p, ...wing, { ...G, bowGap: 0 }), [0, 0])
    assert.deepEqual(delta(p, ...root, { ...G, rootLay: 0 }), [0, 0])
    const [sx, sy] = delta({ ...p, x: 0 }, ...wing)
    assert.ok(side * sx > 2 && side * sx < 5 && sy > 2 && sy < 5)
    assert.equal(opening(side, side, 0, G), 0)
    assert.equal(opening(side, -side, 1, G), 0)
  }
  for (const [, t] of bowSheetStops) {
    const p = bowPose(t)
    assert.deepEqual(partingPoints(p, G), partingPoints(p, F))
  }
})
test('far-eye treatment leaves the near side, face silhouette and eye stencils intact', () => {
  for (const side of [-1, 1]) {
    const far = side < 0 ? 'L' : 'R',
      near = side < 0 ? 'R' : 'L'
    const p = { ...rest(), x: side, y: 1, z: 0.33 }
    const before = frame(p, F),
      after = frame(p, G)
    const off = frame(p, { ...G, farEye: 0 })
    for (const id of ['eye', 'iris', 'lash', 'lower', 'spark', 'glaze']) {
      const q = part(id + near),
        r = part(id + far)
      assert.deepEqual(after(q)(0.17, 0.55), before(q)(0.17, 0.55))
      assert.deepEqual(off(r)(0.27, 0.65), before(r)(0.27, 0.65))
    }
    assert.equal(part('eye' + far).clip, 1)
    assert.equal(part('iris' + far).clip, part('eye' + far).write)
    assert.deepEqual(before(part('face'))(0.15, 0.6), after(part('face'))(0.15, 0.6))
    const u = side < 0 ? 0.01 : 0.99,
      q = part('lash' + far)
    const [x, y] = before(q)(u, 0.46),
      [px, py] = after(q)(u, 0.46)
    assert.ok(side * ((px - x) * after.head.c + (py - y) * after.head.s) > 3)
  }
})
const det = ([x, y], [a, b], [c, d]) => (a - x) * (d - y) - (b - y) * (c - x)
function check(scene, list, p) {
  for (const q of list) {
    const at = scene(q),
      { n, m } = q
    let prev
    for (let j = 0; j <= m; j++) {
      const pts = Array.from({ length: n + 1 }, (_, k) => at(k / n, j / m))
      if (prev)
        for (let k = 0; k < n; k++) {
          const min = Math.min(det(prev[k], prev[k + 1], pts[k]), det(pts[k], prev[k + 1], pts[k + 1]))
          if (!(min > 0)) assert.fail([q.id, k, j, p.x, p.y, p.l, min].join(' / '))
        }
      prev = pts
    }
  }
}
test('wide angle grid preserves hair contours and far-eye winding, including partial blinks', () => {
  const hair = parts.filter(
    (q) => q.id === 'cap' || q.id.startsWith('wing') || q.id.startsWith('fringe') || q.role === 'cheekLock',
  )
  const eyes = [-1, 1].map((side) => parts.filter((q) => q.ocular && q.side === side))
  for (let x = -11; x <= 11; x++)
    for (let y = -11; y <= 11; y++) {
      const p = { ...rest(), x: x / 10, y: y / 10 }
      if (y >= 0) {
        check(frame(p, G), hair, p)
        for (const [k, { inner, outer }] of lockBanks(p, G).entries()) {
          assert.ok(reverseBend(inner, 2 * k - 1) < 1.25)
          assert.ok(reverseBend(outer, 2 * k - 1) < 1.25)
        }
      }
      if (Math.abs(x) >= 3)
        for (const open of [0, 0.25, 0.51, 1]) {
          p.l = p.r = open
          check(frame(p, G), eyes[x > 0 ? 1 : 0], p)
        }
    }
})
test('G plays through center without a pose switch or a jump at the loop seam', () => {
  assert.deepEqual(bowPose(8), bowPose(0))
  let prev
  for (let i = 0; i <= 480; i++) {
    const p = bowPose(i / 60),
      f = frame(p, G)
    const points = ['wingL', 'wingR', 'lashL', 'lashR', 'cap'].map((id) => f(part(id))(0.34, 0.63))
    if (prev)
      for (const [j, [x, y]] of points.entries()) assert.ok(Math.hypot(x - prev[j][0], y - prev[j][1]) < 14)
    prev = points
  }
})
