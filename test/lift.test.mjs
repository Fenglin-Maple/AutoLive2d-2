import test from 'node:test'
import assert from 'node:assert/strict'
import { frame, neutralKey, newRig, parseRig, parts, rest } from '../public/rig.js'
import * as previous from '../public/v11/rig.js'
import { appearance, defaultLook } from '../public/look.js'
import { bakeLift, liftStops } from '../public/lift.js'
import { contactStrip, studioContact, stripSize } from '../public/neck-band.js'
import { defaults } from '../public/neck/choice.js'
import { exposure } from '../public/neck/contact.js'

const rig = newRig(),
  sample = bakeLift(),
  layers = Object.fromEntries(parts.map((q) => [q.id, q]))
const near = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, a + ' vs ' + b)

test('V12 defaults to B, upgrades a V11 binding without mutating its gains or keys', () => {
  const input = { ...previous.newRig(), chinReturn: 0.87, faceDepth: 0.37, faceLight: 1.1 }
  const copy = structuredClone(input)
  const updated = parseRig(input)
  assert.deepEqual(input, copy)
  assert.deepEqual(updated, { ...newRig(), ...input, version: newRig().version, ...defaultLook })
  assert.equal(updated.jawMode, 'B')
  assert.equal(appearance(sample(2.62), updated).chinReturn, 0.435)
  const custom = {
    ...updated,
    jawMode: 'A',
    frontSoftness: 0,
    neckSoftness: 0.37,
    faceShadows: false,
    v11Features: false,
  }
  assert.deepEqual(parseRig(JSON.parse(JSON.stringify(custom))), custom)
  for (const pair of [
    { jawMode: 'bad' },
    { jawMode: 'constructor' },
    { v11Features: 0 },
    { faceShadows: 'false' },
    { frontSoftness: -0.2 },
    { neckSoftness: 1.1 },
  ])
    assert.throws(() => parseRig({ ...custom, ...pair }))
})

test('B retains the oblique experiment, A and V11 recover both ends of its geometry', () => {
  for (const x of [-1, 1]) {
    const p = { ...rest(), x, y: -1, mouth: 0.64 }
    const { chinReturn, settings, weight } = appearance(p, rig)
    assert.deepEqual({ chinReturn, ...settings }, defaults)
    assert.equal(weight, 1)
    for (const [jawMode, gain] of [
      ['A', 0],
      ['B', 0.5],
      ['V11', 1],
    ]) {
      const s = frame(p, { ...rig, jawMode })
      const old = previous.frame(p, { ...previous.newRig(), chinReturn: gain })
      assert.equal(s.look.weight, jawMode === 'V11' ? 0 : 1)
      for (const u of [0, 1])
        for (let row = 0; row <= 80; row++)
          assert.deepEqual(s.head.face(u, row / 80), old.head.face(u, row / 80))
    }
  }
})
test('raised front softening changes color only, holds through center and ramps out below eye level', () => {
  for (const t of [1.32, 3.84, 6.48]) {
    const p = sample(t),
      s = frame(p, rig),
      old = previous.frame(p, previous.newRig())
    assert.equal(p.x, 0)
    assert.equal(p.y, -1)
    assert.equal(s.look.weight, 1)
    assert.equal(exposure(p, rig), 0)
    near(s.look.settings.color, 0.958)
    near(s.look.settings.shade, 0.4956)
    for (const u of [0, 0.5, 1])
      for (let row = 0; row <= 80; row++)
        assert.deepEqual(s(layers.face)(u, row / 80), old(layers.face)(u, row / 80))
  }
  for (let i = -100; i <= 100; i++) {
    const p = { ...rest(), x: i / 100, y: -1 }
    near(appearance(p, rig).weight, 1)
    near(appearance(p, { ...rig, neckSoftness: 0.37 }).weight, 0.37)
    near(appearance(p, { ...rig, frontSoftness: 0 }).weight, exposure(p, rig))
    for (const y of [-0.1, 0, 1]) assert.equal(appearance({ ...p, y }, rig).weight, 0)
  }
})
test('V11 features and face shadows switch independently without changing the jaw or saved settings', () => {
  const p = sample(2.62),
    local = { ...rig, faceDepth: 0.92, faceLight: 0.44 },
    base = frame(p, local)
  const old = previous.frame(p, { ...previous.newRig(), chinReturn: 0.5, faceDepth: 0, faceLight: 0 })
  for (const v11Features of [false, true])
    for (const faceShadows of [false, true]) {
      const s = frame(p, { ...local, v11Features, faceShadows })
      assert.equal(s.look.shadows, faceShadows)
      assert.equal(s.look.faceDepth, v11Features ? 0.92 : 0)
      assert.equal(s.look.faceLight, v11Features ? 0.44 : 0)
      assert.deepEqual(s.head.floor, base.head.floor)
      for (const id of ['eyeL', 'eyeR', 'lip', 'nose', 'flushL', 'flushR']) {
        const q = layers[id],
          ref = v11Features ? base : old
        for (const u of [0, 0.5, 1]) assert.deepEqual(s(q)(u, 0.5), ref(q)(u, 0.5))
      }
    }
})
test('the entire lift clip follows the rolled chin and projected neck without missing or jumping a frame', () => {
  let prev,
    peak = 0,
    peakMouth = 0
  for (let i = 0; i < 960; i++) {
    const p = sample(i / 120),
      s = frame(p, rig),
      zone = studioContact(s, layers, s.look.weight)
    const band = contactStrip(zone, s.look.settings.span)
    assert.equal(band.vertices.length, stripSize)
    assert.ok(band.vertices.every(Number.isFinite))
    const y = zone.edge(zone.middle)
    assert.ok(zone.left(y) < zone.middle - 40 && zone.middle + 40 < zone.right(y))
    if (prev !== undefined) peak = Math.max(peak, Math.abs(y - prev))
    prev = y
    peakMouth = Math.max(peakMouth, p.mouth)
    assert.ok(Buffer.byteLength(JSON.stringify({ kind: 'pose', p })) < 4096)
    if (i % 8 === 0) {
      const shadow = s(layers.shadow)
      for (let j = 18; j <= 30; j++) {
        const [x, y] = shadow(j / 48, 7 / 98)
        near(zone.edge(x), y)
      }
    }
  }
  assert.ok(peak < 2 && peakMouth > 0.7)
  for (const [, t] of liftStops) assert.deepEqual(sample(t), bakeLift()(t))
})

test('the join tracks edited face and neck keys, and invalid intersections skip the pass', () => {
  const p = sample(1.32)
  const key = (patch) => ({ shapes: { 1: { ...neutralKey(), ...patch } } })
  const zone = (groups) => studioContact(frame(p, { ...rig, groups }), layers, 1)
  const base = zone({})
  const moved = zone({ face: key({ dy: 6 }), neck: key({ dx: 8 }), body: key({ dx: 4 }) })
  near(moved.edge(0), base.edge(0) + 6)
  // The join lies between the last neck and first shirt samples in this
  // pose. The two banks interpolate their distinct corrections there.
  for (const side of ['left', 'right']) {
    near(moved[side](630), base[side](630) + 8)
    near(moved[side](702), base[side](702) + 4)
    const shift = moved[side](base.edge(0)) - base[side](base.edge(0))
    assert.ok(shift > 4 && shift < 8)
  }
  near(moved.middle, base.middle + 4)
  assert.equal(contactStrip(zone({ face: key({ dx: 200 }) }), 0.96), null)
})

test('rolled, speaking and oblique poses keep a finite strip across the working range', () => {
  for (const x of [-1, -0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75, 1])
    for (const y of [-1, -0.75, -0.5, -0.25])
      for (const z of [-1, -0.5, 0, 0.5, 1])
        for (const mouth of [0, 0.5, 1]) {
          const s = frame({ ...rest(), x, y, z, mouth }, rig)
          const zone = studioContact(s, layers, s.look.weight)
          const band = contactStrip(zone, s.look.settings.span)
          assert.ok(band?.vertices.every(Number.isFinite))
          const seam = zone.edge(zone.middle)
          assert.ok(zone.left(seam) < zone.middle - 40 && zone.middle + 40 < zone.right(seam))
        }
})
