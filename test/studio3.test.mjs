import { test } from 'node:test'
import assert from 'node:assert/strict'
import { maps, contextZ, relief } from '../public/relief.js'
import { mouthShape, lipUV } from '../public/mouth.js'
import { Motion, vowels } from '../public/motion.js'
import * as now from '../public/rig.js'
import * as prior from '../public/v2/rig.js'
test('full clay, normal and Z masks agree and preserve foreground ordering', () => {
  const z = maps.clayLandmarks
  assert.ok(maps.clay.aligned > 0.98 && maps.clay.depth > 0.98 && maps.clay.normal > 0.98)
  assert.ok(z.bang > z.eye && z.nose > z.cheek && z.cheek > z.neck && z.neck > z.back)
  assert.ok(contextZ(0.5, 0.45) > contextZ(0.12, 0.45))
  assert.ok(Number.isFinite(relief(0.4, 0.77)))
  for (const [L, R] of [maps.silk, maps.long, maps.cheeks]) {
    assert.ok(L.uv[2] < R.uv[0] && L.pixels > 1000 && R.pixels > 1000)
  }
})
test('posterior projection is reduced on side views, neutral size retained', () => {
  function edge(api, x) {
    const f = api.frame({ ...api.rest(), x }, api.newRig())(api.parts.find((p) => p.id === 'crown'))
    return Math.abs(f(x > 0 ? 0.097 : 0.903, 0.5)[0])
  }
  for (const x of [-1, 1]) assert.ok(edge(now, x) < 0.9 * edge(prior, x))
  assert.ok(Math.abs(edge(now, 0) - edge(prior, 0)) < 0.01)
  // Manual x landmarks from the turned white guide, registered on the brooch axis.
  const sample = { irisL: 270, irisR: 432, nose: 320, lip: 340, face: 355, earR: 619 }
  function error(api) {
    const f = api.frame({ ...api.rest(), x: -1 }, api.newRig())
    return Object.entries(sample).reduce((sum, [id, x]) => {
      const expected = ((x - 433) * 765) / 650
      const actual = f(api.parts.find((p) => p.id === id))(0.5, id === 'face' ? 1 : 0.5)[0]
      return sum + Math.abs(expected - actual)
    }, 0)
  }
  assert.ok(error(now) < error(prior) * 0.65)
})
test('lip profiles use the same physical opening, lip corners stay registered', () => {
  for (const [name, params] of vowels) {
    const lips = mouthShape({ ...now.rest(), ...params })
    for (let i = 0; i <= 48; i++) {
      const u = i / 48
      const upper = lips.point('outline', u, 0.5),
        lower = lips.point('lipLower', u, 0.5)
      assert.ok(lower[1] >= upper[1])
      assert.ok(Math.abs(upper[1] - lips.point('lip', u, 0)[1]) < 0.001)
      assert.ok(Math.abs(lower[1] - lips.point('lip', u, 1)[1]) < 0.001)
      for (const id of ['lip', 'outline', 'seal', 'lipLower']) {
        assert.ok(lipUV(id, u, 0)[1] < lipUV(id, u, 1)[1])
      }
    }
    if (name === '闭')
      for (const id of ['lip', 'tongue', 'teeth', 'lowerTeeth']) assert.equal(lips.opacity(id), 0)
  }
})
test('constraints hold for three hair links at varying frame rates', () => {
  const m = new Motion()
  let t = 0
  for (let i = 0; i < 360; i++) {
    t += [7, 8.5, 17, 23, 11][i % 5]
    m.advance({ ...now.rest(), x: Math.sin(t * 0.007), y: Math.cos(t * 0.005), z: Math.cos(t * 0.004) }, t)
    for (const chain of m.braids) {
      for (let j = 1; j <= 3; j++) {
        const a = chain.pos[j - 1],
          b = chain.pos[j]
        assert.ok(Math.abs(Math.hypot(a.x - b.x, a.y - b.y) - chain.lengths[j - 1]) < 0.00001)
      }
    }
  }
})
test('all head meshes retain positive winding with fast turns, grins and maximum spring settings', () => {
  const motion = new Motion(),
    rig = { ...now.newRig(), physics: 2, turn: 1.1, tilt: 1.1 }
  const det = ([ax, ay], [bx, by], [cx, cy]) => (bx - ax) * (cy - ay) - (by - ay) * (cx - ax)
  for (let t = 0; t < 184; t++) {
    const k = Math.floor(t / 23) % 4
    const pose = motion.advance(
      {
        ...now.rest(),
        x: [1, -1, -1, 1][k],
        y: [-1, 1, -1, 1][k],
        z: [-0.98, 1, -1, 1][k],
        l: 0,
        r: 0,
        smile: (t % 23) / 22,
        mouth: 0.85,
      },
      t * 16,
      35,
    )
    if (t % 3) continue
    const model = now.frame(pose, rig)
    for (const p of now.parts) {
      if (p.id === 'hand') continue
      const at = model(p)
      let prev
      for (let j = 0; j <= p.m; j++) {
        const row = Array.from({ length: p.n + 1 }, (_, i) => at(i / p.n, j / p.m))
        if (prev)
          for (let i = 0; i < p.n; i++)
            assert.ok(
              det(prev[i], prev[i + 1], row[i]) > 0 && det(row[i], prev[i + 1], row[i + 1]) > 0,
              p.id + ' ' + i + ',' + j + ' at ' + t,
            )
        prev = row
      }
    }
  }
})
