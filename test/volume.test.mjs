import { test } from 'node:test'
import assert from 'node:assert/strict'
import { makeHead } from '../public/volume.js'
import { newRig, rest, frame, parts, parseRig, neutralKey } from '../public/rig.js'
import { Motion, demo } from '../public/motion.js'

test('mandible has a return surface when pitching up, and is foreshortened when down', () => {
  for (const a of [-1, -0.5, 0, 0.5, 1]) {
    const up = makeHead(a, -1, 0, 0, 0, true, 1, null, { chinReturn: 0 }),
      down = makeHead(a, 1, 0, 0, 0),
      neutral = makeHead(a, 0, 0, 0, 0)
    assert.ok(up.maxY - up.chin[1] > 48)
    assert.ok(down.maxY - down.chin[1] < 3)
    assert.ok(Math.abs(neutral.maxY - neutral.chin[1]) < 3)
  }
})
test('each editable part has a unique, independently addressable 5x5 shape', () => {
  const ids = parts.map((p) => p.id)
  assert.equal(new Set(ids).size, 88)
  assert.equal(parts.filter((p) => p.group !== '身体').length, 69)
  const all = newRig()
  for (const id of ids) all.groups[id] = { hidden: false, shapes: { 4: { ...neutralKey(), dx: 24 } } }
  const shifted = frame(rest(), parseRig(all)),
    raw = frame(rest(), newRig())
  for (const p of parts) {
    // Shirt ornaments inherit the shirt cage. Every projected shadow
    // inherits the fully corrected source and then adds its own cage.
    const inherited = ['ornament', 'clothShadow'].includes(p.role) ? 24 : 0
    const dx = (p.source ? 48 : 24) + inherited
    assert.ok(Math.abs(shifted(p)(0.5, 0.5)[0] - raw(p)(0.5, 0.5)[0] - dx) < 1e-5, p.id)
    if (p.source) {
      const alone = frame(rest(), { ...newRig(), groups: { [p.id]: all.groups[p.id] } })
      assert.ok(Math.abs(alone(p)(0.5, 0.5)[0] - raw(p)(0.5, 0.5)[0] - 24) < 1e-5, p.id)
    }
  }
  const old = parseRig({
    version: 1,
    physics: 1,
    tilt: 1,
    turn: 1,
    groups: { lip: { shapes: { 4: neutralKey() } } },
  })
  assert.equal(old.version, newRig().version)
  assert.ok(old.groups.lip.shapes[4])
})
test('iris is never squashed by closing eyelids, both eyes blink independently', () => {
  for (const side of ['L', 'R']) {
    const part = (id) => parts.find((p) => p.id === id + side)
    const size = (open, role) => {
      const fn = frame({ ...rest(), [side.toLowerCase()]: open }, newRig())(part(role))
      return fn(0.5, 0.95)[1] - fn(0.5, 0.05)[1]
    }
    assert.equal(size(0, 'iris'), size(1, 'iris'))
    assert.ok(size(0, 'eye') < 0.03 * size(1, 'eye'))
  }
})
test('separate hair springs settle without numerical drift and move independently', () => {
  const m = new Motion()
  const poses = []
  for (let i = 1; i <= 240; i++) {
    const p = m.advance(
      { ...rest(), x: i < 45 ? 1 : 0, y: i < 45 ? -1 : 0 },
      (i * 1000) / 60,
      19,
      false,
      false,
    )
    poses.push({ ...p })
  }
  assert.ok(Math.abs(poses[12].tip - poses[12].swing) > 8)
  for (const k of ['tip', 'swing', 'lift', 'sway']) assert.ok(Math.abs(poses.at(-1)[k]) < 0.01)
})
test('compound poses keep head attachments finite in motion', () => {
  const motion = new Motion()
  const rig = newRig()
  for (let i = 0; i <= 540; i++) {
    const p = motion.advance(demo(i / 30), (i * 1000) / 30)
    if (i % 3 !== 0) continue
    const fn = frame(p, rig)
    for (const part of parts) {
      const at = fn(part)
      for (const [u, v] of [
        [0, 0],
        [0.5, 0.5],
        [1, 1],
      ])
        assert.ok(at(u, v).every(Number.isFinite), part.id)
    }
  }
})
