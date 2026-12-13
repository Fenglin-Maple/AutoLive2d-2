import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { PNG } from 'pngjs'
import * as old from '../public/v12/rig.js'
import * as current from '../public/rig.js'
import { measureFringe, residuals } from '../scripts/fringe-points.mjs'
import { fringeFit } from '../public/fringe-fit.js'
import { studioTable, lockTable, locks, section, lockSection, crescent } from '../public/fringe.js'
import { buildRims, depthAxis, fillRims, paintedEdge, overlapGroup } from '../public/strand.js'
import { combPose, hairTracks, hairCues, lightSweep } from '../public/hair-study.js'
const { frame, newRig, parts, rest, parseRig } = current
const rig = newRig(),
  byId = Object.fromEntries(parts.map((p) => [p.id, p]))
const tracks = hairTracks()
const pixels = PNG.sync.read(readFileSync(new URL('../public/assets/fringe.png', import.meta.url))).data
const near = (a, b, epsilon = 0.00001) => assert.ok(Math.abs(a - b) < epsilon, a + ' vs ' + b)

test('V12 migrates without resetting the jaw or either lighting switch', () => {
  const v12 = { ...old.newRig(), jawMode: 'A', v11Features: false, faceShadows: false, frontSoftness: 0.61 }
  const next = parseRig(v12)
  assert.deepEqual(next, { ...rig, ...v12, version: rig.version })
  const saved = { ...next, lockVolume: 0.4, lockOverlap: 0.12, hairGlints: false, pinContact: 0.7 }
  assert.deepEqual(parseRig(JSON.parse(JSON.stringify(saved))), saved)
  for (const k of ['lockVolume', 'lockOverlap', 'pinContact'])
    for (const v of [NaN, -0.1, 1.01]) assert.throws(() => parseRig({ ...rig, [k]: v }))
  assert.throws(() => parseRig({ ...rig, hairGlints: 'true' }))
})
test('the measured tip displacement improves on both sets of full-head guides', async () => {
  const a = residuals(await measureFringe(old)),
    b = residuals(await measureFringe(current))
  assert.deepEqual(
    b.map((q) => q.count),
    [21, 10],
  )
  for (let i = 0; i < 2; i++) assert.ok(b[i].mean < a[i].mean)
  assert.ok(Math.abs(fringeFit.over) < 2 && fringeFit.middle < 0 && fringeFit.temple < 0)
})
test('section centers follow curved banks, widen on turning, and keep the original coverage table', () => {
  const table = studioTable(),
    base = lockTable()
  assert.equal(table.height, base.height + 1)
  assert.deepEqual(table.data.subarray(0, base.data.length), base.data)
  assert.ok(table.data.every(Number.isFinite))
  for (const lock of [locks.center, locks.wingL, locks.wispR, locks.reverse, crescent]) {
    for (const y of [457, 556, 627]) {
      const [l, r] = section(lock, y)
      const at = (t, theta = 0.64) =>
        lockSection(lock, ((l + (r - l) * t) * 750) / 1254 - 375, (y * 719) / 1254 - 2, theta)
      const mid = at(0.5)
      near(mid.q, 0)
      assert.ok(mid.crown > 0 && mid.crown <= 0.31 * mid.radius + 0.001)
      near(at(0).expansion, -at(1).expansion)
      near(at(1, 0.64).expansion, at(1, -0.64).expansion)
      near(at(1, 0).expansion, 0)
      assert.ok(at(1).expansion > 0)
    }
  }
  for (const channel of [1, 2, 3])
    for (const sign of [-1, 1]) assert.ok(Object.values(overlapGroup).includes(channel * sign))
})
test('rims attach to the actual opaque strand, taper at broken banks and follow manual cage changes', () => {
  let count = 0
  for (const p of parts.filter((p) => p.lock?.wall)) {
    const rims = buildRims(p, pixels),
      { n, m } = p
    for (const strip of rims.samples)
      for (const [i, a] of strip.entries()) {
        if (!a.radius) continue
        const x = Math.floor(a.px * 1254),
          y = Math.floor(a.py * 1254)
        assert.ok(pixels[(x + 1254 * y) * 4 + 3] >= 128, p.id + ' ' + x + ' ' + y)
        if (i) assert.ok(Math.abs(a.sx - strip[i - 1].sx) <= 12)
        count++
      }
    const f = frame(combPose(1.25), rig),
      axis = depthAxis(f.head),
      at = f(p)
    const data = new Float32Array((n + 1) * (m + 1) * 8)
    for (let j = 0; j <= m; j++)
      for (let i = 0; i <= n; i++) data.set(at(i / n, j / m), 8 * (i + (n + 1) * j))
    const raw = fillRims(rims, data, axis, 1).slice()
    for (let i = 0; i < data.length; i += 8) {
      data[i] += 7
      data[i + 1] -= 4
    }
    const shifted = fillRims(rims, data, axis, 1)
    assert.ok(shifted.every(Number.isFinite))
    for (let i = 0; i < raw.length; i += 8) {
      near(shifted[i] - raw[i], 7, 0.00013)
      near(shifted[i + 1] - raw[i + 1], -4, 0.00013)
    }
  }
  assert.ok(count > 1200)
  const [l, r] = section(locks.wispL, 613)
  const sample = paintedEdge(pixels, 613, l, r, -1)
  assert.ok(sample.edge > l && sample.amount > 0)
})
test('zero hair corrections reproduce V12 and jaw, nose and eyes remain unchanged by new hair', () => {
  const off = { ...rig, lockVolume: 0, lockOverlap: 0, pinContact: 0, hairGlints: false }
  for (const [mode, cues] of Object.entries(hairCues))
    for (const [, time] of cues) {
      const p = tracks[mode](time),
        ref = old.frame(p, old.newRig()),
        a = frame(p, off),
        b = frame(p, rig)
      for (const id of ['face', 'nose', 'eyeL', 'eyeR', 'lip', 'chin', 'neck'])
        for (const u of [0, 0.5, 1]) assert.deepEqual(b(byId[id])(u, 0.67), ref(byId[id])(u, 0.67))
      for (const q of parts.filter((p) => p.lock || ['cheekLock', 'lock', 'lockShadow'].includes(p.role))) {
        const at = a(q),
          before = ref(q)
        for (const u of [0.11, 0.5, 0.93])
          for (const v of [0.2, 0.7, 0.99]) assert.deepEqual(at(u, v), before(u, v))
      }
    }
})
test('a frozen head sees both sides of the light, static turns have no physics drift', () => {
  assert.deepEqual(tracks.glow(0), tracks.glow(4))
  assert.equal(lightSweep(0).lightX, -1)
  assert.equal(lightSweep(4).lightX, 1)
  assert.deepEqual(combPose(0), combPose(8))
  for (const [key, value] of Object.entries(rest()))
    if (!['x', 'y', 'smile'].includes(key)) assert.deepEqual(combPose(2.38)[key], value)
  const part = byId.center
  let last,
    peak = 0
  for (let i = 0; i <= 960; i++) {
    const at = frame(combPose(i / 120), rig)(part)(0.87, 0.94)
    if (last) peak = Math.max(peak, Math.hypot(at[0] - last[0], at[1] - last[1]))
    last = at
  }
  assert.ok(peak < 5, 'frame jump ' + peak)
})
test('each front strand clears the animated bow, back strands and roots do not move', () => {
  for (const side of [-1, 1]) {
    const part = byId[side < 0 ? 'left' : 'right'],
      outer = byId[side < 0 ? 'trailingL' : 'trailingR']
    let peak = 0
    for (let i = 0; i < 240; i++) {
      const p = tracks.motion(i / 30),
        a = frame(p, rig),
        b = frame(p, { ...rig, pinContact: 0 })
      for (const q of [part, outer]) assert.deepEqual(a(q)(0.5, 0.1), b(q)(0.5, 0.1))
      assert.deepEqual(a(outer)(0.6, 0.86), b(outer)(0.6, 0.86))
      const u = side < 0 ? 0.75 : 0.25
      const delta = side * (a(part)(u, 0.82)[0] - b(part)(u, 0.82)[0])
      assert.ok(delta >= 0 && delta <= 28)
      peak = Math.max(peak, delta)
    }
    assert.ok(peak > 9)
  }
})
