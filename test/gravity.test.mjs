import test from 'node:test'
import assert from 'node:assert/strict'
import { frame, rest, parts, parseRig } from '../public/rig.js'
import { TempleGravity, templeBasis, stillTemple } from '../public/gravity.js'
import { bakeGravity, templeReading } from '../public/gravity-study.js'
import { whorlRig, hairPreset, partingPoints } from '../public/whorl-study.js'
import { bowPose } from '../public/bow-study.js'
const G = whorlRig('G'),
  H = whorlRig('H')
const components = ['templeFill', 'orbitSupport', 'sideGravity']
const find = (id) => parts.find((q) => q.id === id)
const distance = (p, q) => Math.hypot(...p.map((v, k) => v - q[k]))
test('H migrates G without changing it and preserves independent rig settings', () => {
  const old = { ...G }
  for (const k of components) delete old[k]
  assert.deepEqual(parseRig(old), G)
  assert.deepEqual({ ...H, ...hairPreset('G') }, G)
  const custom = { ...H, templeFill: 0.85, orbitSupport: 0.94, sideGravity: 0.8, faceShadows: false }
  assert.deepEqual(parseRig(JSON.parse(JSON.stringify(custom))), custom)
  for (const k of components)
    for (const value of [null, NaN, -0.1, 1.1, false]) assert.throws(() => parseRig({ ...G, [k]: value }))
})
test('the far sclera approaches the rim on both turns and still foreshortens', () => {
  for (const sign of [-1, 1]) {
    const key = sign > 0 ? 'R' : 'L',
      near = sign > 0 ? 'L' : 'R'
    for (const fixed of [0, 0.5, 0.9, 1, 1.1, null]) {
      let last = Infinity
      for (let j = 0; j <= 50; j++) {
        const x = 0.6 + j * 0.01
        const p = { ...rest(), x: sign * x, y: fixed ?? 0.91 + (0.09 * Math.max(0, x - 0.62)) / 0.38 }
        const gap = templeReading(p, H).gap
        assert.ok(gap > 0 && gap < last, [sign, x, fixed, gap, last].join(' / '))
        last = gap
      }
    }
    const start = { ...rest(), x: sign * 0.62, y: 0.91 },
      end = { ...rest(), x: sign, y: 1 }
    assert.ok(templeReading(end, G).gap > templeReading(start, G).gap + 4)
    assert.ok(templeReading(end, H).gap < 2)
    const f = frame(end, H),
      g = frame(end, G)
    for (const id of ['eye', 'iris', 'lash', 'crease', 'socket']) {
      assert.deepEqual(f(find(id + near))(0.27, 0.51), g(find(id + near))(0.27, 0.51))
      const width = (scene) => {
        const at = scene(find(id + key))
        return Math.abs(at(1, 0.5)[0] - at(0, 0.5)[0])
      }
      assert.ok(width(f) > width(g))
      assert.ok(width(f) < width(frame(start, H)))
    }
    assert.deepEqual(partingPoints(end, H), partingPoints(end, G))
    const neutral = frame({ ...end, l: 0, r: 0 }, H)
    assert.deepEqual(f(find('iris' + key))(0.27, 0.51), neutral(find('iris' + key))(0.27, 0.51))
  }
})
test('rigid eye anchors do not change with fill, gravity or head roll', () => {
  for (const t of [1.65, 2.51, 3.48, 4.45, 5.31]) {
    const p = bowPose(t)
    const a = templeReading(p, H),
      b = templeReading({ ...p, z: -0.84, bob: 3 }, { ...H, templeFill: 0, sideGravity: 0 })
    assert.ok(Math.abs(a.gap - b.gap) < 1e-8)
    const h = frame(p, H),
      base = frame(p, { ...H, templeFill: 0 })
    const side = p.x < 0 ? 'L' : 'R'
    // The inner part stays nearly fixed. Only the outer edge is extended.
    const displacement = (u) =>
      distance(h(find('fringe' + side))(u, 0.84), base(find('fringe' + side))(u, 0.84))
    assert.ok(displacement(0.5) < 0.6)
    assert.ok(displacement(side === 'L' ? 0.125 : 0.875) > 5)
    assert.deepEqual(h(find('wing' + side))(0.5, 0.84), base(find('wing' + side))(0.5, 0.84))
  }
})
test('the two lengths hold during a reversal, settle under gravity and compensate roll', () => {
  const body = new TempleGravity(-1)
  let peak = 0
  const p = rest()
  for (let j = 0; j <= 300; j++) {
    p.x = j < 12 ? -0.91 : 0.85
    p.y = j < 12 ? 0.96 : 0.35
    p.z = j < 12 ? 0.7 : -0.7
    body.advance(p, 1 / 60)
    assert.ok(Math.abs(distance(body.root, body.points[0].pos) - 139) < 1e-6)
    assert.ok(Math.abs(distance(body.points[0].pos, body.points[1].pos) - 168) < 1e-6)
    peak = Math.max(peak, Math.abs(p.gL2x))
  }
  assert.ok(peak > 15)
  for (const k of Object.keys(stillTemple)) assert.ok(Math.abs(p[k]) < 0.02)
  for (const sign of [-1, 1]) {
    const { axis, rest: links } = templeBasis(0, 0, sign)
    assert.ok(Math.abs(links[0][0] / 139) < Math.abs(axis[0]))
    const tilted = { ...rest(), z: sign }
    const tip = (r) => frame(tilted, r)(find('wingL'))(0.53, 0.97)
    assert.ok(sign * (tip(H)[0] - tip(G)[0]) > 8)
    assert.deepEqual(tip({ ...H, physics: 0 }), tip({ ...G, physics: 0 }))
  }
})
test('gravity playback is repeatable, converges across sample rates and fits the pose relay', () => {
  const tracks = [30, 60, 120].map(bakeGravity)
  const keys = Object.keys(stillTemple),
    wings = [find('wingL'), find('wingR')]
  let peak = 0
  for (let j = 0; j < 240; j++) {
    const t = j / 30,
      p = tracks[2](t)
    const bytes = JSON.stringify({ kind: 'pose', p })
    assert.ok(Buffer.byteLength(bytes) < 4096)
    const base = frame(p, H)
    for (const index of [0, 1]) {
      const other = tracks[index](t)
      const copy = { ...p }
      for (const k of keys) copy[k] = other[k]
      const render = frame(copy, H)
      for (const q of wings)
        assert.ok(distance(base(q)(0.5, 0.95), render(q)(0.5, 0.95)) < (index === 0 ? 1.7 : 0.7))
    }
    const disabled = frame(p, { ...H, sideGravity: 0 })
    for (const q of wings) peak = Math.max(peak, distance(base(q)(0.5, 0.95), disabled(q)(0.5, 0.95)))
  }
  assert.ok(peak > 12 && peak < 33)
  assert.deepEqual(tracks[2](0), tracks[2](8))
  const saved = tracks[2](1.42)
  tracks[2](7.41)
  assert.deepEqual(tracks[2](1.42), saved)
})
