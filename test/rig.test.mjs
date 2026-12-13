import { test } from 'node:test'
import assert from 'node:assert/strict'
import { frame, parts, rest, weights, neutralKey, newRig, parseRig } from '../public/rig.js'
import { demo, Motion } from '../public/motion.js'
import { mapFace, mapHand } from '../public/tracking.js'
import { readFile } from 'node:fs/promises'
import png from 'pngjs'
test('nine keys and bilinear corrections are continuous and partition unity', () => {
  for (let i = 0; i < 9; i++) {
    const w = weights((i % 3) - 1, Math.floor(i / 3) - 1)
    assert.equal(w[i], 1)
  }
  for (const x of [-0.99, -0.75, -0.1, 0, 0.02, 0.38, 0.7])
    for (const y of [-0.65, 0.3, 0.999]) {
      const w = weights(x, y)
      assert.ok(Math.abs(w.reduce((a, b) => a + b, 0) - 1) < 1e-9 && w.every((a) => a >= 0))
    }
  const g = newRig(),
    p = parts[0],
    s = neutralKey()
  s.offset[24] = 12
  s.dy = 16
  const evalPt = () => frame({ ...rest(), x: 0.5, y: 0.5 }, g)(p)(0.5, 0.5)
  const a = evalPt()
  g.groups.back = { hidden: false, shapes: { 8: s } }
  const b = evalPt()
  assert.deepEqual([b[0] - a[0], b[1] - a[1]], [3, 4])
  assert.deepEqual(parseRig(JSON.parse(JSON.stringify(g))), g)
  s.w = Infinity
  assert.throws(() => parseRig(g))
})
test('every atlas is present, transparent and fits declared UV windows', async () => {
  for (const atlas of new Set(parts.map((p) => p.atlas).filter((a) => a !== 'ink'))) {
    const source = await readFile(new URL('../public/assets/' + atlas + '.png', import.meta.url))
    const { width, height, data } = png.PNG.sync.read(source)
    assert.ok(data.some((n, i) => i % 4 === 3 && n === 0))
    assert.ok(data.some((n, i) => i % 4 === 3 && n > 248))
    for (const { uv } of parts.filter((p) => p.atlas === atlas && p.uv))
      assert.ok(uv[2] <= width && uv[3] <= height)
  }
})
test('default artwork triangles keep their winding on all nine poses', () => {
  const det = ([a, b], [c, d], [e, f]) => (c - a) * (f - b) - (d - b) * (e - a)
  const bad = {}
  for (const strength of [1, 1.1])
    for (const x of [-1, 0, 1])
      for (const y of [-1, 0, 1])
        for (const z of [-1, 0, 1]) {
          const f = frame(
            { ...rest(), x, y, z, hand: 1, raise: 1 },
            { ...newRig(), turn: strength, tilt: strength },
          )
          for (const part of parts) {
            const { id, n, m } = part
            const sample = f(part)
            const points = Array.from({ length: m + 1 }, (_, j) =>
              Array.from({ length: n + 1 }, (_, i) => sample(i / n, j / m)),
            )
            for (let j = 0; j < m; j++)
              for (let i = 0; i < n; i++) {
                const a = points[j][i],
                  b = points[j][i + 1],
                  c = points[j + 1][i],
                  d = points[j + 1][i + 1]
                const area = Math.min(det(a, b, c), det(c, b, d))
                if (!(area > 0) && (!bad[id] || area < bad[id].area)) bad[id] = { x, y, z, i, j, area }
              }
          }
        }
  assert.deepEqual(bad, {})
})
test('18 seconds of motion remain finite, both hand poses play', () => {
  const model = new Motion(),
    hands = new Set()
  for (let i = 0; i <= 1080; i++) {
    const t = i / 60,
      target = demo(t)
    const state = model.advance(target, t * 1000)
    hands.add(target.hand)
    assert.ok(Object.values(state).every(Number.isFinite))
    assert.ok(Math.abs(state.sway) < 90)
  }
  assert.deepEqual([...hands], [0, 1, 2])
})
test('calibration, mirror direction, wink and mouth opening', () => {
  const info = {
    yaw: 0.2,
    pitch: -0.1,
    roll: 0.06,
    b: { jawOpen: 0.35, eyeBlinkLeft: 1, eyeBlinkRight: 0.02 },
  }
  const zero = { yaw: 0.2, pitch: -0.1, roll: 0.06, jaw: 0.02 }
  const p = mapFace(info, zero)
  assert.ok(!p.x && !p.y && !p.z && p.l === 0 && p.r === 1 && p.mouth > 0.7)
  zero.yaw = 0
  assert.equal(mapFace(info, zero, 1, true).x, -mapFace(info, zero, 1, false).x)
  const h = Array.from({ length: 21 }, () => ({ x: 0.8, y: 0.65 }))
  for (const i of [8, 12]) h[i].y = 0.2
  assert.equal(mapHand(h, true).hand, 2)
  assert.equal(mapHand(h, false).side, 1)
  h[16].y = 0.18
  assert.equal(mapHand(h, true).hand, 1)
})
