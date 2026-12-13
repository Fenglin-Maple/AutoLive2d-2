import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { PNG } from 'pngjs'
import { frame, rest, parts, editableParts, parseRig, neutralKey } from '../public/rig.js'
import { crest, crestSource, crestCrop, splitCrest, CrestMotion } from '../public/crest.js'
import { whorlRig, hairPreset } from '../public/whorl-study.js'
import { bowSheetStops, bowPose } from '../public/bow-study.js'
import { bakeGravity } from '../public/gravity-study.js'
import { atlasProjector } from '../public/temple-curve-view.js'
const H = whorlRig('H'),
  I = whorlRig('I')
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1])
const area = ([x, y], [a, b], [c, d]) => (a - x) * (d - y) - (b - y) * (c - x)
function winding(at, p) {
  let prev
  for (let j = 0; j <= crest.m; j++) {
    const line = Array.from({ length: crest.n + 1 }, (_, i) => at(i / crest.n, j / crest.m))
    if (prev)
      for (let i = 0; i < crest.n; i++) {
        const a = Math.min(area(prev[i], prev[i + 1], line[i]), area(line[i], prev[i + 1], line[i + 1]))
        if (!(a > 0)) assert.fail([p.x, p.y, i, j, a].join('/'))
      }
    prev = line
  }
}
test('I is optional, without renumbering the 88 source pieces; old bindings keep H', () => {
  assert.equal(parts.length, 88)
  assert.equal(editableParts.length, parts.length + 1)
  assert.ok(editableParts.includes(crest))
  const legacy = { ...H }
  for (const k of ['crestFree', 'crestLift', 'crestCurl', 'crestSpring']) delete legacy[k]
  assert.deepEqual(parseRig(legacy), H)
  assert.deepEqual({ ...I, ...hairPreset('H') }, H)
  const saved = {
    ...I,
    crestLift: 0.43,
    crestCurl: -0.76,
    crestSpring: 0.88,
    groups: { crest: { hidden: true, shapes: { 5: { ...neutralKey(), dy: 6 } } } },
  }
  assert.deepEqual(parseRig(JSON.parse(JSON.stringify(saved))), saved)
  for (const [k, v] of [
    ['crestFree', 1],
    ['crestLift', -1],
    ['crestCurl', -1.1],
    ['crestSpring', 1.2],
  ])
    assert.throws(() => parseRig({ ...I, [k]: v }))
})
test('detach the same painted stroke from both source atlases, preserving the solid crown', () => {
  for (const name of ['fringe', 'arcsides']) {
    const { data, width } = PNG.sync.read(
      readFileSync(new URL('../public/assets/' + name + '.png', import.meta.url)),
    )
    const original = Buffer.from(data)
    const { base, blade } = splitCrest(data, width, name === 'fringe')
    const sample = (a, x, y) =>
      a[4 * (Math.floor((y * width) / 1254) * width + Math.floor((x * width) / 1254)) + 3]
    for (const [x, y] of [
      [525, 22],
      [390, 54],
      [300, 108],
      [209, 204],
      [161, 295],
    ]) {
      assert.ok(sample(data, x, y) > 110, name + ' at ' + x)
      assert.equal(sample(base, x, y), 0)
      if (blade) assert.ok(blade[4 * (y * crestCrop[2] + x - crestCrop[0]) + 3] > 110)
    }
    for (const [x, y] of [
      [521, 82],
      [310, 243],
      [220, 329],
    ])
      assert.equal(sample(base, x, y), sample(data, x, y))
    assert.deepEqual(data, original)
  }
})
test('editing the crest moves only the unlocked portion and tracks an edited head', () => {
  const tweak = { ...neutralKey(), dx: 14, dy: -11 }
  const k = { hidden: false, shapes: { 4: tweak } }
  const ref = frame(rest(), I),
    moved = frame(rest(), { ...I, groups: { crest: k } })
  const sameBase = frame(rest(), { ...I, groups: { cap: k } })
  const root = [0.59, 3 / 48]
  assert.deepEqual(ref(crest)(...root), moved(crest)(...root))
  assert.ok(dist(ref(crest)(0.5, 0.9), moved(crest)(0.5, 0.9)) > 15)
  assert.ok(dist(ref(crest)(...root), sameBase(crest)(...root)) > 15)
  for (const part of parts) assert.deepEqual(moved(part)(0.5, 0.5), ref(part)(0.5, 0.5))
})
test('529 head angles keep crest triangles upright with a pinned join', () => {
  for (let x = -11; x <= 11; x++)
    for (let y = -11; y <= 11; y++) {
      const p = { ...rest(), x: x / 10, y: y / 10 }
      const f = frame(p, I),
        at = f(crest),
        point = atlasProjector(f)
      for (const row of [4, 5, 6, 7, 8])
        for (const col of [2, 3, 4]) {
          const u = col / 6,
            v = row / 96
          assert.ok(dist(at(u, v), point('cap', ...crestSource(u, v))) < 0.5)
        }
      winding(at, p)
    }
})
test('extreme arch, curl and spring offsets retain positive winding at the corners', () => {
  for (const x of [-1.1, 0, 1.1])
    for (const y of [-1.1, 0, 1.1])
      for (const crestLift of [0, 1])
        for (const crestCurl of [-1, 1])
          for (const crestArch of [-17, 17])
            for (const crestSway of [-31, 31])
              for (const crestTail of [-30, 30]) {
                const p = { ...rest(), x, y, z: 0.89, crestArch, crestSway, crestTail }
                winding(frame(p, { ...I, physics: 2, crestLift, crestCurl })(crest), p)
              }
})
test('an impulse reaches the free tip after the root and settles without an idle wobble', () => {
  const driver = new CrestMotion(),
    p = rest()
  driver.advance(p, 0)
  p.y = 0.95
  p.z = -0.54
  let arch = 0,
    tail = 0,
    early,
    late
  for (let i = 1; i <= 300; i++) {
    driver.advance(p, 1 / 60)
    if (i === 1) early = p.crestTail
    if (i === 10) late = p.crestTail
    arch = Math.max(arch, Math.abs(p.crestArch))
    tail = Math.max(tail, Math.abs(p.crestTail))
  }
  assert.ok(arch > 5 && tail > arch && early !== late)
  for (const k of ['crestArch', 'crestSway', 'crestTail']) assert.ok(Math.abs(p[k]) < 0.02)
})
test('three response channels scrub and relay deterministically without affecting the cap', () => {
  const track = bakeGravity(),
    off = { ...I, crestSpring: 0 }
  const cap = parts.find((q) => q.id === 'cap')
  const saved = track(2)
  let tip = 0
  for (let i = 0; i < 480; i++) {
    const p = track(i / 60),
      a = frame(p, I),
      b = frame(p, off)
    const at = a(crest)
    winding(at, p)
    assert.deepEqual(a(cap)(0.5, 0.5), b(cap)(0.5, 0.5))
    assert.deepEqual(at(0.59, 3 / 48), b(crest)(0.59, 3 / 48))
    tip = Math.max(tip, dist(at(0.5, 0.956), b(crest)(0.5, 0.956)))
    assert.ok(Buffer.byteLength(JSON.stringify({ kind: 'pose', p })) < 4096)
  }
  assert.ok(tip > 15 && tip < 50)
  assert.deepEqual(track(2), saved)
})
