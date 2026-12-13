import test from 'node:test'
import assert from 'node:assert/strict'
import { frame, rest, parseRig, parts } from '../public/rig.js'
import { templeLines } from '../public/temple-curve-view.js'
import { templeSheets } from '../public/temple-arc.js'
import { whorlPose, whorlRig, whorlStops, partingPoints, hairPreset } from '../public/whorl-study.js'
import { capFloor, crownProfile } from '../public/whorl.js'

const D = whorlRig('D'),
  E = whorlRig('E')
const byId = Object.fromEntries(parts.map((q) => [q.id, q]))
const spans = (t, rig) => {
  const s = partingPoints(whorlPose(t), rig)
  return s.at(-1).map((v, k) => v - s[0][k])
}
test('V13 saves without a whorl retain D, with light independent of geometry presets', () => {
  const legacy = { ...D }
  delete legacy.partingLight
  delete legacy.partingDepth
  assert.deepEqual(parseRig(legacy), D)
  assert.deepEqual(E, { ...D, partingDepth: 1 })
  const saved = { ...E, partingDepth: 0.55, partingLight: false, faceShadows: false, hairGlints: false }
  assert.deepEqual(parseRig(JSON.parse(JSON.stringify(saved))), saved)
  for (const id of ['C', 'D', 'E']) assert.equal({ ...saved, ...hairPreset(id) }.partingLight, false)
  for (const bad of [false, null, -0.05, 1.05, '1', NaN])
    assert.throws(() => parseRig({ ...D, partingDepth: bad }))
  for (const bad of [0, null, 'on']) assert.throws(() => parseRig({ ...D, partingLight: bad }))
})
test('parting opens on yaw and nod, closes on lift, and keeps its forelock joint', () => {
  assert.equal(crownProfile(capFloor), 0)
  assert.ok(crownProfile(capFloor - 0.01) < 1e-6)
  for (const t of [1.16, 2.98, 5.12, 6.46]) {
    const a = spans(t, D),
      b = spans(t, E)
    assert.ok(Math.sign(whorlPose(t).x) * (b[0] - a[0]) > 32)
    assert.ok(Math.abs(b[1] - a[1]) < 11)
  }
  assert.ok(spans(4.1, E)[1] > spans(4.1, D)[1] + 10)
  assert.ok(spans(7.46, E)[1] < spans(7.46, D)[1] - 7)
  for (const [, time] of whorlStops) {
    const p = { ...whorlPose(time), z: 0.72, bob: 4, tip: -11, flyaway: 9 }
    const old = frame(p, D),
      now = frame(p, E)
    assert.deepEqual(templeLines(p, D), templeLines(p, E))
    for (const q of [byId.cap, byId.crown, ...templeSheets, byId.center, byId.face, byId.wingL, byId.wingR]) {
      const before = old(q),
        after = now(q)
      const first =
        time === 0
          ? 0
          : q.id === 'cap'
            ? 10
            : q.id === 'crown'
              ? 11
              : q.kind === 'panel'
                ? 9
                : q.kind === 'ribbon'
                  ? 24
                  : 0
      for (let j = first; j <= q.m; j++)
        for (let i = 0; i <= q.n; i += 3) assert.deepEqual(after(i / q.n, j / q.m), before(i / q.n, j / q.m))
    }
  }
})
const area = ([x, y], [a, b], [c, d]) => (a - x) * (d - y) - (b - y) * (c - x)
test('23 × 23 poses keep the parting ordered and the changed grids facing forward', () => {
  for (let i = -11; i <= 11; i++)
    for (let j = -11; j <= 11; j++) {
      const p = { ...rest(), x: i / 10, y: j / 10 }
      const original = partingPoints(p, D),
        next = partingPoints(p, E)
      const drift = next.at(-1).map((v, k) => v - original.at(-1)[k])
      assert.ok(Math.hypot(...drift) < 0.07)
      if (i) assert.ok((original[0][0] - next[0][0]) * i > 0)
      for (let k = 1; k < next.length; k++) assert.ok(next[k][1] > next[k - 1][1] + 2)
      const scene = frame(p, E)
      for (const q of [byId.cap, byId.crown, ...templeSheets]) {
        if (q.kind && (q.kind === 'tendril' || i * q.side >= 0)) continue
        const at = scene(q)
        let last
        const end = q.kind === 'ribbon' ? 24 : q.kind === 'panel' ? 9 : 11
        for (let row = 0; row <= end; row++) {
          const pts = Array.from({ length: q.n + 1 }, (_, k) => at(k / q.n, row / q.m))
          if (last)
            for (let k = 0; k < q.n; k++) {
              const det = Math.min(area(last[k], last[k + 1], pts[k]), area(pts[k], last[k + 1], pts[k + 1]))
              if (!(det > 0)) assert.fail([q.id, i, j, k, row, det].join(' / '))
            }
          last = pts
        }
      }
    }
})
test('the 8 s path is continuous through transitions and loop closure', () => {
  let prev = partingPoints(whorlPose(0), E)
  for (let i = 1; i <= 480; i++) {
    const row = partingPoints(whorlPose(i / 60), E)
    for (const [k, [x, y]] of row.entries()) assert.ok(Math.hypot(x - prev[k][0], y - prev[k][1]) < 8)
    prev = row
  }
  assert.deepEqual(prev, partingPoints(rest(), E))
})
