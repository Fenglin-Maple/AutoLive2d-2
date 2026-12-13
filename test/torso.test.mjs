import test from 'node:test'
import assert from 'node:assert/strict'
import * as before from '../public/v8/rig.js'
import { frame, rest, newRig, neutralKey, parts, parseRig } from '../public/rig.js'
import { Motion } from '../public/motion.js'
import { bakeCorners, bakeTorso, keyTimes } from '../public/turns.js'
import { ornaments, atlasHeight } from '../public/wardrobe.js'
import { stillCloth } from '../public/torso.js'

const part = (id) => parts.find((p) => p.id === id)
const scene = (x, y, extra = {}) => frame({ ...rest(), x, y, ...extra }, newRig())
const previous = (x, y, extra = {}) => before.frame({ ...before.rest(), x, y, ...extra }, before.newRig())
const sample = (model, id, x, y) => {
  const p = part(id)
  const [l, t, r, b] = p.uv
  return model(p)((x - l) / (r - l), (y - t) / (b - t))
}
const near = (a, b, epsilon = 1e-6) => assert.ok(Math.abs(a - b) < epsilon, a + ' vs ' + b)
const chinX = (h) => (h.rim(1, h.maxY) + h.rim(-1, h.maxY)) * 0.5
const width = (h, d) => h.rim(1, h.maxY - d) - h.rim(-1, h.maxY - d)

test('straight nod, straight lift and level turns keep V8 face geometry, including speech', () => {
  for (const [x, y] of [
    [0, 0],
    [0, -1],
    [0, 0.48],
    [0, 1],
    [-1, 0],
    [1, 0],
  ])
    for (const mouth of [0, 0.98]) {
      const a = scene(x, y, { mouth, z: 0.71 }).head,
        b = previous(x, y, { mouth, z: 0.71 }).head
      for (let i = 0; i <= 80; i++)
        for (const u of [0, 1]) assert.deepEqual(a.face(u, i / 80), b.face(u, i / 80))
    }
})
test('diagonal lift pulls back the exposed ear and cheek together without losing the jaw floor', () => {
  for (const x of [-1, 1])
    for (const mouth of [0, 0.5, 1]) {
      const now = frame({ ...rest(), x, y: -1, mouth }, { ...newRig(), chinReturn: 0 }),
        old = previous(x, -1, { mouth })
      const y = now.head.anchor('ear', -x)[1]
      const reduction = (now.head.rim(-x, y) - old.head.rim(-x, y)) * x
      assert.ok(reduction > 30 && reduction < 40)
      const id = x > 0 ? 'earL' : 'earR',
        u = x > 0 ? 0 : 1
      const ear = now(part(id))(u, 0.5)[0]
      const prev = old(before.parts.find((p) => p.id === id))(u, 0.5)[0]
      assert.ok(x * (ear - prev) > 34)
      near(now.head.maxY, old.head.maxY)
      near(now.head.rim(x, y), old.head.rim(x, y))
      const previousCurve = frame({ ...rest(), x, y: -1, mouth }, { ...newRig(), jawCurve: 0 }).head
      near(width(previousCurve, 12), width(old.head, 12), 0.4)
      near(width(now.head, 0), width(old.head, 0), 0.1)
      const delta = width(previousCurve, 12) - width(now.head, 12)
      assert.ok(delta > 5 && delta < 13)
    }
})
test('the near cheek curves outward, chin approaches lip axis and the two turns mirror', () => {
  for (const x of [-1, 1])
    for (const mouth of [0, 0.4, 1]) {
      const a = scene(x, 1, { mouth }).head,
        b = previous(x, 1, { mouth }).head,
        other = scene(-x, 1, { mouth }).head
      const offset = (h) => Math.abs(chinX(h) - h.anchor('lip')[0])
      assert.ok(offset(a) < 0.56 * offset(b))
      near(a.maxY, b.maxY)
      const front = scene(0, 1, { mouth }).head
      assert.ok(Math.abs(width(a, 12) - width(front, 12)) < Math.abs(width(b, 12) - width(front, 12)))
      const bank = (h, d) => -x * h.rim(-x, h.maxY - d)
      const bow = (h) => bank(h, 66) - (bank(h, 28) + bank(h, 104)) / 2
      assert.ok(bow(a) > bow(b) + 6)
      assert.ok(bank(a, 82) - bank(b, 82) > 19)
      for (let j = 0; j <= 80; j++) near(a.face(1, j / 80)[0], -other.face(0, j / 80)[0], 0.001)
    }
})
test('the far cheek matches V8 through diagonal nods, including the hidden area and jaw motion', () => {
  for (const side of [-1, 1])
    for (const yaw of [0.33, 0.69, 1])
      for (const y of [0.25, 0.6, 0.83, 1]) {
        for (const mouth of [0, 0.67, 1]) {
          const x = side * yaw,
            extra = { mouth, z: side * 0.63, slide: side * 0.42 }
          const a = scene(x, y, extra).head,
            b = previous(x, y, extra).head
          for (let d = 56; d <= 320; d += 2) {
            assert.equal(a.rim(side, a.maxY - d), b.rim(side, b.maxY - d))
          }
          // The tip joins the unexpanded bank smoothly without a local pinch.
          let before = 0
          for (let d = 0; d <= 100; d++) {
            const radius = side * (a.rim(side, a.maxY - d) - chinX(a))
            assert.ok(radius > before)
            before = radius
          }
        }
      }
})
test('the two diagonal sliders act on separate banks and can restore the previous silhouette', () => {
  for (const x of [-1, 1])
    for (const y of [-1, 1]) {
      const p = { ...rest(), x, y, z: -0.37 }
      const toggle = y < 0 ? 'earTrim' : 'cheekVolume'
      const other = y < 0 ? 'cheekVolume' : 'earTrim'
      const disabled = frame(p, { ...newRig(), [toggle]: 0 })
      const same = frame(p, { ...newRig(), [other]: 0 })
      const a = previous(x, y, { z: p.z }),
        b = frame(p, newRig())
      for (let j = 0; j <= 80; j++)
        for (const u of [0, 1]) {
          assert.deepEqual(a.head.face(u, j / 80), disabled.head.face(u, j / 80))
          assert.deepEqual(b.head.face(u, j / 80), same.head.face(u, j / 80))
        }
    }
})
test('poses reach each corner and the central nod exactly; cloth fields survive the OBS packet', () => {
  const turn = bakeCorners(),
    t = bakeTorso()
  const expected = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [0, 1],
    [-1, 1],
    [0, 0],
  ]
  for (const [i, [, seconds]] of keyTimes.corners.entries()) {
    const p = turn(seconds)
    assert.deepEqual([p.x, p.y], expected[i])
  }
  for (const player of [t, turn])
    for (let i = 0; i < 960; i++) {
      const p = player(i / 120),
        wire = JSON.stringify({ kind: 'pose', p })
      assert.ok(Buffer.byteLength(wire) < 4096)
      for (const key in stillCloth) {
        assert.ok(Object.hasOwn(rest(), key))
        assert.ok(Number.isFinite(p[key]))
      }
    }
})
test('inhalation lifts the shoulder and collar, spares the belt and can be disabled', () => {
  const t = bakeTorso(),
    off = bakeTorso(false)
  const a = frame(t(0.12), newRig()),
    b = frame(t(1.62), newRig())
  for (const [x, y] of [
    [376, 232],
    [1072, 232],
    [724, 424],
  ]) {
    const delta = sample(a, 'body', x, y)[1] - sample(b, 'body', x, y)[1]
    assert.ok(delta > 23 && delta < 34)
  }
  near(...[a, b].map((f) => sample(f, 'body', 724, 951)[1]), 1.2)
  for (const t of [0.12, 1.62]) for (const k of ['inhale', 'shrug', 'bob']) assert.equal(off(t)[k], 0)
  assert.ok(t(0.96).inhale > t(0.96).shrug)
})
test('independent cloth springs respond after a reversal and converge across input rates', () => {
  const reference = bakeTorso(true, 144)
  const mid = reference(3.72),
    after = reference(4.07)
  assert.ok(mid.ribTurn > 0 && mid.collarX < 0 && mid.tieR < mid.tieL && mid.tieL < mid.tieRed)
  assert.ok(mid.tieR < -16 && after.tieR > 3)
  const keys = ['collarX', 'collarY', 'tieL', 'tieR', 'tieRed', 'spreadBow']
  for (const hz of [30, 60]) {
    const run = bakeTorso(true, hz)
    let sum = 0
    for (let j = 0; j < 960; j++) {
      const p = run(j / 120),
        q = reference(j / 120)
      for (const k of keys) sum += (p[k] - q[k]) ** 2
    }
    assert.ok(Math.sqrt(sum / (960 * keys.length)) < 0.6)
    assert.deepEqual(run(3.5), run(11.5))
  }
  const fixed = frame(mid, { ...newRig(), fabric: 0 })
  const still = frame({ ...mid, ...Object.fromEntries(keys.map((k) => [k, 0])) }, { ...newRig(), fabric: 0 })
  for (const { id } of ornaments) assert.deepEqual(fixed(part(id))(0.6, 0.98), still(part(id))(0.6, 0.98))
})
test('old shirt offsets attach the bow once; each new cage and its shadow can still be adjusted independently', () => {
  const old = before.newRig()
  old.groups.body = { hidden: false, shapes: { 4: { ...neutralKey(), dx: 15, dy: -5 } } }
  const migrated = parseRig(old)
  const p = rest(),
    a = frame(p, newRig()),
    b = frame(p, migrated)
  for (const k of ['bodyTurn', 'fabric', 'breathe', 'earTrim', 'cheekVolume']) {
    assert.equal(migrated[k], 1)
    for (const n of [1.26, -0.01, null, Infinity]) assert.throws(() => parseRig({ ...migrated, [k]: n }))
  }
  for (const piece of ornaments) {
    const {
      id,
      patch: [x, y, r, d],
    } = piece
    assert.ok(x >= 0 && y >= 1086 && r < 1448 && d <= atlasHeight)
    for (const next of ornaments)
      if (next !== piece) {
        const [left, , right] = next.patch
        assert.ok(left - r >= 20 || x - right >= 20)
      }
    for (const k of [id, id + 'Shadow']) {
      const fresh = a(part(k))(0.4, 0.45),
        edited = b(part(k))(0.4, 0.45)
      near(edited[0] - fresh[0], 15)
      near(edited[1] - fresh[1], -5)
    }
  }
})
test('pin and lapel share an anchor, neck meets shirt, and every triangle stays upright during hard reversals', () => {
  const motion = new Motion()
  const cfg = {
    ...newRig(),
    turn: 1.1,
    tilt: 1.1,
    breathe: 1.25,
    fabric: 1.25,
    bodyTurn: 1.25,
    earTrim: 1.25,
    cheekVolume: 1.25,
    contour: 1.25,
    physics: 2,
    shoulder: 1.25,
    longSwing: 1.5,
  }
  const group = parts.filter(
    (p) =>
      ['ornament', 'clothShadow', 'body', 'lockShadow', 'lock', 'ear', 'trailing'].includes(p.role) ||
      ['mantleShadow', 'face'].includes(p.id),
  )
  const det = ([a, b], [c, d], [e, f]) => (c - a) * (f - b) - (d - b) * (e - a)
  for (let i = 1; i <= 380; i++) {
    const pose = motion.advance(
      {
        ...rest(),
        x: i % 26 > 11 ? -1 : 1,
        y: i % 35 > 17 ? -1 : 1,
        z: i % 19 > 7 ? 1 : -1,
        mouth: i % 13 < 7 ? 1 : 0,
        smile: i % 17 < 9 ? 1 : 0,
        slide: i % 18 < 8 ? 1 : -1,
      },
      i * 19,
      45,
      true,
      false,
    )
    const f = frame(pose, cfg)
    const match = (a, b) => near(Math.hypot(...a.map((n, k) => n - b[k])), 0)
    match(sample(f, 'body', 724, 424), sample(f, 'jewel', 724, 424))
    match(sample(f, 'neck', 725, 110), sample(f, 'body', 725, 110))
    for (const piece of group) {
      const at = f(piece),
        { n, m } = piece
      let last
      for (let j = 0; j <= m; j++) {
        const line = Array.from({ length: n + 1 }, (_, i) => at(i / n, j / m))
        if (last)
          for (let k = 0; k < n; k++) {
            const area = Math.min(det(last[k], last[k + 1], line[k]), det(line[k], last[k + 1], line[k + 1]))
            if (!(area > 0)) assert.fail([piece.id, i, j, k, area].join(' / '))
          }
        last = line
      }
    }
  }
})
