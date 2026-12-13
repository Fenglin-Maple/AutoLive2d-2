import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { PNG } from 'pngjs'
import { frame, newRig, parseRig, rest, parts } from '../public/rig.js'
import { templeSheets, templeExposure, frontStack, pieceUV, supportProfile } from '../public/temple-arc.js'
import { rootPose } from '../public/root-study.js'
const base = newRig(),
  b = { ...base, rootArc: 1 },
  c = { ...b, templeWrap: 1 }
const near = (x, y, e = 0.00001) => assert.ok(Math.abs(x - y) < e, x + ' vs ' + y)
test('old V13 files stay on A, and the wrap gain and detail toggle survive a round trip', () => {
  const old = { ...base }
  for (const k of ['rootArc', 'templeWrap', 'templeDetails']) delete old[k]
  assert.deepEqual(parseRig(old), base)
  const saved = { ...b, templeWrap: 0.67, templeDetails: false, faceShadows: false, hairGlints: false }
  assert.deepEqual(parseRig(JSON.parse(JSON.stringify(saved))), saved)
  for (const bad of [
    { templeWrap: -0.1 },
    { templeWrap: 1.01 },
    { templeWrap: null },
    { templeDetails: 'false' },
  ])
    assert.throws(() => parseRig({ ...base, ...bad }))
})
test('six disjoint pieces yield a 22-layer hair stack and respect the transparent parting', () => {
  const stack = frontStack(parts)
  assert.equal(parts.length, 88)
  assert.equal(templeSheets.length, 6)
  assert.equal(stack.length, 22)
  assert.equal(new Set(stack.map((p) => p.id)).size, 22)
  assert.deepEqual(stack.slice(0, 6), templeSheets)
  for (const name of ['arcsides', 'arcdetails']) {
    const img = PNG.sync.read(readFileSync(new URL('../public/assets/' + name + '.png', import.meta.url)))
    const sheets = templeSheets.filter((p) => p.atlas === name)
    assert.ok(img.data.some((v, i) => i % 4 === 3 && v === 0))
    for (const part of sheets) {
      let covered = 0
      for (let j = 0; j <= part.m; j++)
        for (let i = 0; i <= part.n; i++) {
          const [x, y] = pieceUV(part, i / part.n, j / part.m)
          assert.ok(x >= 0 && x <= img.width && y >= 0 && y <= img.height)
        }
      for (let j = 0; j < 240; j++)
        for (let i = 0; i < 240; i++) {
          const [x, y] = pieceUV(part, (i + 0.5) / 240, (j + 0.5) / 240)
          if (img.data[4 * (Math.floor(y) * img.width + Math.floor(x)) + 3] > 128) covered++
        }
      assert.ok(covered > 450, part.id)
    }
    if (name === 'arcsides')
      for (let j = 0; j < 168; j++) {
        const [cut] = pieceUV(sheets[0], 1, j / 978)
        near(cut, pieceUV(sheets[1], 0, j / 978)[0])
        assert.ok(img.data[4 * (j * img.width + Math.floor(cut)) + 3] < 128, 'split row ' + j)
      }
  }
})
test('ellipse support matches the maximum of independently sampled projected points', () => {
  for (const p of [rootPose(1.28), rootPose(2.38), rootPose(6.96), rest()]) {
    const h = frame(p, c).head,
      rx = 291,
      rz = 246
    const [r, rise] = supportProfile(h)(rx, rz)
    let best = [-Infinity, 0]
    for (let i = 0; i < 8192; i++) {
      const t = (2 * Math.PI * i) / 8192
      const pt = h.at(rx * Math.cos(t), 430, rz * Math.sin(t))
      if (pt[0] > best[0]) best = pt
    }
    const center = h.at(0, 430, 0)
    near(r, best[0] - center[0], 0.0001)
    near(rise, best[1] - center[1], 0.11)
  }
})
test('added layers reveal on the near side, details can be switched off and neutral stays clear', () => {
  for (const part of templeSheets) {
    assert.equal(templeExposure(part, rest(), c), 0)
    for (let i = 0; i <= 100; i++) {
      const p = { ...rest(), x: (-part.side * i) / 100 }
      const amount = templeExposure(part, p, c)
      assert.ok(amount >= 0 && amount <= 1)
      assert.equal(templeExposure(part, { ...p, x: -p.x }, c), 0)
      assert.equal(templeExposure(part, p, b), 0)
      near(templeExposure(part, p, { ...c, templeWrap: 0.5 }), 0.5 * amount)
      assert.equal(
        templeExposure(part, p, { ...c, templeDetails: false }),
        part.kind === 'panel' ? amount : 0,
      )
    }
  }
})
test('the new temple field preserves frontal, eye and jaw points while shifting the existing side hair', () => {
  for (const p of [rootPose(1.28), rootPose(4.97), rootPose(0), { ...rest(), y: 1, z: 0.28 }]) {
    const before = frame(p, b),
      after = frame(p, c)
    for (const part of parts) {
      if (p.x && ['bang', 'silk', 'temple', 'cheekLock'].includes(part.role)) continue
      for (const v of [0.15, 0.54, 0.95]) assert.deepEqual(before(part)(0.3, v), after(part)(0.3, v), part.id)
    }
    if (p.x)
      for (const role of ['temple', 'silk']) {
        const q = parts.find((q) => q.role === role && q.side * p.x < 0)
        const dx = after(q)(0.5, 0.5)[0] - before(q)(0.5, 0.5)[0]
        assert.ok(dx * q.side > 10)
      }
  }
})
