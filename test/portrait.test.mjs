import { guideError, bottomAt } from '../public/jaw-guide.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import * as v10 from '../public/v10/rig.js'
import { rest, newRig, frame, parts, neutralKey, parseRig } from '../public/rig.js'
import { bakeProfile } from '../public/dialogue.js'
import { bakeSideSpeech, lightPose, lampAt } from '../public/studio-light.js'
import { rimSlopes } from '../public/portrait.js'

// Preserve regression coverage for the full hand-fitted V11 arc.
const defaults = {...newRig(),jawMode:'V11'}
const scene = (p, overrides = {}) => frame({ ...rest(), ...p }, { ...defaults, ...overrides })
const old = (p) => v10.frame({ ...v10.rest(), ...p }, v10.newRig())
const part = (id) => parts.find((p) => p.id === id)
const near = (x, y, tol = 1e-6) => assert.ok(Math.abs(x - y) < tol, x + ' vs ' + y)
const floorX = (h) => (h.rim(-1, h.maxY) + h.rim(1, h.maxY)) * 0.5
const profile = bakeProfile()
const speech = bakeSideSpeech()

test('oblique lift places a single chin below the lips and ahead of the neck, including during speech', () => {
  for (const x of [-1, 1])
    for (const mouth of [0, 0.4, 1]) {
      const p = { x, y: -1, mouth }
      const prior = old(p).head,
        h = scene(p).head
      const mirror = scene({ ...p, x: -x }).head
      const advance = x * (floorX(h) - floorX(prior))
      assert.ok(advance > 52 && advance < 62)
      assert.ok(h.floor.lift > 7 && h.floor.lift < 12)
      assert.ok(h.maxY - h.chin[1] > 35 && h.maxY - h.chin[1] < 50)
      assert.ok(h.maxY - h.anchor('lip')[1] > 90)
      near(h.floor.x, floorX(h))
      near(h.maxY, h.floor.y)
      near(h.maxY, mirror.maxY)
      assert.deepEqual(h.lower, h.world(h.floor.x, h.floor.y))
      for (let i = 0; i <= 80; i++)
        for (const u of [0, 1]) {
          const [px, py] = h.face(u, i / 80),
            [qx, qy] = mirror.face(1 - u, i / 80)
          near(px, -qx)
          near(py, qy)
          if (i <= 55) assert.deepEqual(h.face(u, i / 80), prior.face(u, i / 80))
        }
      for (const s of [-1, 1]) {
        let radius = 0
        for (let d = 0; d <= 116; d++) {
          const r = s * (h.rim(s, h.maxY - d) - h.floor.x)
          assert.ok(r > radius, 'pinch near the jaw ' + [s, d, x, mouth])
          radius = r
        }
      }
    }
})
test('the former bulge is removed at fixed screen positions on both sides of the neck', () => {
  for (const x of [-1, 1]) {
    const p = { x, y: -1 }
    const before = old(p).head,
      after = scene(p).head
    // Same X in model space before and after. Do not measure against a
    // different row counted from each version's moving lowest point.
    for (const X of [-48, -24, 0, 24, 48]) {
      const dy = bottomAt(before, X) - bottomAt(after, X)
      assert.ok(dy > 14 && dy < 31, [x, X, dy].join('/'))
    }
  }
})
test('both raised turns follow the marked V10 arc, including the mirrored side', () => {
  for (const x of [-1, 1]) {
    const p = { x, y: -1 }
    const h = scene(p).head,
      baseline = old(p).head
    const e = guideError(h, x)
    assert.equal(e.samples, 44)
    assert.ok(e.rms < 1.2 && e.peak < 2.5)
    assert.ok(guideError(baseline, x).peak > 24)
    for (const X of [110, 130, 160, 180, 195]) {
      near(bottomAt(h, x * X), bottomAt(baseline, x * X), 2)
    }
  }
})
test('straight poses and side nods preserve the V10 silhouette, and the recovery can be disabled', () => {
  for (const x of [-1, -0.6, 0, 0.6, 1])
    for (const y of [-1, -0.52, 0, 0.72, 1]) {
      const p = { x, y, z: -0.56, mouth: 0.68, slide: 0.24 }
      const b = old(p).head,
        f = scene(p, { chinReturn: 0 }).head,
        g = scene(p).head
      for (let j = 0; j <= 80; j++)
        for (const u of [0, 1]) {
          assert.deepEqual(f.face(u, j / 80), b.face(u, j / 80))
          if (y >= 0 || !x) assert.deepEqual(g.face(u, j / 80), b.face(u, j / 80))
        }
    }
})
test('extreme turn and opening sweeps keep floor and cheek junction continuous', () => {
  const knobs = { turn: 1.1, tilt: 1.1, chinReturn: 1.25, jawCurve: 1.25, earTrim: 1.25, contour: 1.25 }
  for (const x of [-1, -0.57, 0.57, 1])
    for (const mouth of [0, 1]) {
      let last
      for (let i = 0; i <= 120; i++) {
        const h = scene({ x, y: (i - 110) / 110, mouth }, knobs).head
        if (last) {
          assert.ok(Math.abs(last.floor.x - h.floor.x) < 4)
          assert.ok(Math.abs(last.floor.y - h.floor.y) < 2.5)
        }
        assert.ok(h.rim(1, h.maxY) - h.rim(-1, h.maxY) > 7)
        for (let j = 57; j <= 80; j++) {
          assert.ok(h.face(0, j / 80)[1] > h.face(0, (j - 1) / 80)[1])
          assert.ok(h.face(0, j / 80)[0] < h.face(1, j / 80)[0])
        }
        last = h
      }
    }
})
test('manual face corrections and roll feed the live surface derivatives without a sign flip', () => {
  const p = { x: 0.9, y: -0.8 }
  const a = scene(p),
    b = scene({ ...p, z: -1, bob: 22 })
  const slopes = (f) => rimSlopes(f(part('face')), f.head)
  const na = slopes(a),
    nb = slopes(b)
  assert.equal(na.length, 162)
  for (let i = 0; i < na.length; i++) {
    assert.ok(Number.isFinite(na[i]) && Math.abs(na[i]) <= 4)
    near(na[i], nb[i], 0.00001)
  }
  const key = neutralKey()
  key.offset[30] = 35
  const edited = scene(p, { groups: { face: { shapes: { 2: key } } } })
  const nc = slopes(edited)
  assert.ok(nc.some((v, i) => Math.abs(v - na[i]) > 0.08))
  for (let i = 1; i < 162; i += 2) near(nc[i], na[i])
})
test('the projected dental arch shortens the far side, preserves centering and remains invertible', () => {
  for (const x of [-1, 1])
    for (const y of [-1, 0, 1]) {
      const f = scene({ x, y }, { faceDepth: 1.25 }),
        g = scene({ x: -x, y }, { faceDepth: 1.25 })
      const warp = f.portrait.oral,
        zero = warp(0, 0)
      near(zero[0], 0)
      near(zero[1], 0)
      assert.ok(Math.abs(warp(x * 46, 0)[0]) < 42)
      assert.ok(Math.abs(warp(-x * 46, 0)[0]) > 50)
      for (let i = -98; i <= 98; i++) {
        const [u, v] = warp(i, 32),
          [a, b] = g.portrait.oral(-i, 32)
        near(-u, a)
        near(v, b)
        assert.ok(warp(i + 1, 32)[0] - u > 0.63)
        near(warp(i, 34)[1] - v, 2)
      }
    }
})
test('near/far socket relief mirrors, leaves the axis fixed and does not squash the pupil on a blink', () => {
  for (const side of [-1, 1])
    for (const y of [-1, 0, 1]) {
      const p = { x: side, y },
        a = scene(p),
        b = scene({ ...p, x: -side }),
        closed = scene({ ...p, l: 0, r: 0 })
      for (const u of [-61, 0, 76])
        for (const ball of [true, false]) {
          const [x0, y0] = a.portrait.socket(side, u, 4, ball)
          const [x1, y1] = b.portrait.socket(-side, -u, 4, ball)
          near(x0, -x1)
          near(y0, y1)
        }
      const iris = part(side < 0 ? 'irisL' : 'irisR')
      const span = (f) => f(iris)(1, 0.5)[0] - f(iris)(0, 0.5)[0]
      near(span(a), span(closed))
      assert.deepEqual(a(iris)(0.5, 0.5), old(p)(iris)(0.5, 0.5))
    }
})
test('turning off new geometry reproduces V10 without disturbing the user binding', () => {
  const migrated = parseRig(v10.newRig())
  for (const k of ['chinReturn', 'faceDepth', 'faceLight']) {
    assert.equal(migrated[k], 1)
    for (const v of [NaN, 1.26, -0.05, '1']) assert.throws(() => parseRig({ ...migrated, [k]: v }))
  }
  for (const p of [profile(1.94), profile(4.22), speech(0.89), speech(5.22)]) {
    const a = scene(p, { chinReturn: 0, faceDepth: 0, faceLight: 0 }),
      b = old(p)
    for (const id of [
      'irisL',
      'browR',
      'lashL',
      'eyeR',
      'nose',
      'face',
      'chin',
      'lip',
      'tongue',
      'teeth',
      'flushL',
    ]) {
      const f = a(part(id)),
        g = b(v10.parts.find((q) => q.id === id))
      for (const [u, v] of [
        [0.5, 0.5],
        [0.13, 0.92],
        [1, 1],
      ]) {
        const [x, y] = f(u, v),
          [s, t] = g(u, v)
        near(x, s)
        near(y, t)
      }
    }
  }
})
test('the light comparison isolates the key direction, and the speech path scrubs and fits the relay', () => {
  for (const t of [1, 5]) {
    assert.deepEqual(lightPose(t), lightPose(t + 2))
    near(lampAt(t).lightY, lampAt(t + 2).lightY)
    near(lampAt(t).lightX, -lampAt(t + 2).lightX)
  }
  assert.deepEqual(speech(5.25), speech(13.25))
  for (let i = 0; i < 960; i++) {
    const t = i / 120,
      p = speech(t)
    assert.ok(Object.values(p).every(Number.isFinite))
    assert.ok(Buffer.byteLength(JSON.stringify({ kind: 'pose', p })) < 4096)
    assert.ok(Math.abs(lampAt(t).lightX) <= 1)
    assert.ok(Math.abs(lampAt(t).lightY) <= 1)
  }
})
