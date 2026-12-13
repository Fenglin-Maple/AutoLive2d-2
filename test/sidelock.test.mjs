import test from 'node:test'
import assert from 'node:assert/strict'
import { rest, parts, frame, parseRig } from '../public/rig.js'
import { whorlRig, partingPoints, hairPreset } from '../public/whorl-study.js'
import { lockSpan, outsideSpan, forkRow } from '../public/sidelock.js'
import { lockPose, lockBanks, lockSheetStops } from '../public/sidelock-study.js'
import { reverseBend, atlasProjector } from '../public/temple-curve-view.js'
import { bakeHair } from '../public/sway.js'
const E = whorlRig('E'),
  F = whorlRig('F')
const changed = ['wingL', 'wingR', 'cap'].map((id) => parts.find((p) => p.id === id))

test('legacy E has no spread or roll, F preserves facial and hair lighting preferences', () => {
  const old = { ...E }
  delete old.templeWidth
  delete old.templeDepth
  assert.deepEqual(parseRig(old), E)
  assert.deepEqual({ ...F, ...hairPreset('E') }, E)
  const save = {
    ...F,
    faceShadows: false,
    partingLight: false,
    hairGlints: false,
    templeWidth: 0.93,
    templeDepth: 0.61,
  }
  assert.deepEqual(parseRig(JSON.parse(JSON.stringify(save))), save)
  for (const flag of ['faceShadows', 'hairGlints', 'partingLight'])
    assert.equal({ ...save, ...hairPreset('F') }[flag], false)
  for (const key of ['templeWidth', 'templeDepth'])
    for (const value of [-0.01, 1.01, false, NaN, null, '1'])
      assert.throws(() => parseRig({ ...F, [key]: value }))
})
test('E and F share the crown part and static straight-on projection', () => {
  for (const [, t] of lockSheetStops) {
    const p = lockPose(t)
    assert.deepEqual(partingPoints(p, F), partingPoints(p, E))
    const before = frame(p, E),
      after = frame(p, F)
    for (const part of parts) {
      if (t && changed.includes(part)) continue
      const a = before(part),
        b = after(part)
      for (const [u, v] of [
        [0.1, 0.4],
        [0.5, 0.78],
        [0.81, 0.95],
      ])
        assert.deepEqual(a(u, v), b(u, v), part.id)
    }
  }
  assert.deepEqual(lockPose(8), lockPose(0))
})
test('both locks widen at the temple, then taper back before the separated tips', () => {
  for (const profile of [lockSpan, outsideSpan]) {
    assert.equal(profile(forkRow), 0)
    assert.equal(profile(603), 1)
    assert.ok(profile(forkRow - 0.01) < 1e-7)
  }
  for (const [, t] of lockSheetStops.slice(0, -1)) {
    const p = lockPose(t),
      before = lockBanks(p, E),
      after = lockBanks(p, F)
    for (const [k, { widths }] of after.entries()) {
      const gain = widths.map((w, j) => w - before[k].widths[j])
      assert.ok(gain[10] > (p.x * (2 * k - 1) < 0 ? 24 : 12))
      assert.ok(gain[0] < gain[6] && gain[6] < gain[10] && gain[10] > gain[14] && gain[14] > gain[18])
      assert.ok(gain[18] < 6)
    }
    const base = atlasProjector(frame(p, E)),
      spread = atlasProjector(frame(p, { ...F, templeDepth: 0 }))
    for (const [id, x, y] of [
      ['wingL', 350, 1040],
      ['wingR', 911, 1040],
      ['wingL', 375, 1155],
      ['wingR', 887, 1155],
    ])
      assert.deepEqual(spread(id, x, y), base(id, x, y))
  }
})
function checkGrid(p, rig) {
  const scene = frame(p, rig)
  const det = ([x, y], [a, b], [c, d]) => (a - x) * (d - y) - (b - y) * (c - x)
  for (const part of changed) {
    const at = scene(part),
      { n, m } = part
    let prev
    for (let j = 0; j <= m; j++) {
      const row = Array.from({ length: n + 1 }, (_, k) => at(k / n, j / m))
      if (prev)
        for (let k = 0; k < n; k++) {
          const a = Math.min(det(prev[k], prev[k + 1], row[k]), det(row[k], prev[k + 1], row[k + 1]))
          if (!(a > 0)) assert.fail([part.id, j, k, p.x, p.y, a].join(' / '))
        }
      prev = row
    }
  }
}
test('529 turns keep both sides fair with width, relief and their combination', () => {
  for (let i = -11; i <= 11; i++)
    for (let j = -11; j <= 11; j++) {
      const p = { ...rest(), x: i / 10, y: j / 10 }
      for (const [k, { inner, outer, widths }] of lockBanks(p, F).entries()) {
        assert.ok(widths.every((w) => w > 0))
        assert.ok(reverseBend(inner, 2 * k - 1) < 1.2)
        assert.ok(reverseBend(outer, 2 * k - 1) < 1.2)
      }
      for (const rig of [F, { ...F, templeDepth: 0 }, { ...F, templeWidth: 0 }]) checkGrid(p, rig)
    }
})
test('the sidelock tip carries independent lag through center while its root stays fixed', () => {
  const p = { ...rest(), lagR2: 36 }
  const loc = (rig) => atlasProjector(frame(p, rig))
  const base = loc(E),
    after = loc(F),
    off = loc({ ...F, physics: 0 })
  assert.deepEqual(after('wingR', 853, 305), base('wingR', 853, 305))
  assert.ok(after('wingR', 887, 1155)[0] - base('wingR', 887, 1155)[0] > 4)
  assert.deepEqual(after('wingL', 375, 1155), base('wingL', 375, 1155))
  assert.deepEqual(off('wingR', 887, 1155), base('wingR', 887, 1155))
  const track = bakeHair()
  for (let i = 0; i < 480; i++) checkGrid(track(i / 60), F)
})
