import test from 'node:test'
import assert from 'node:assert/strict'
import { frame, parseRig, parts, rest } from '../public/rig.js'
import { Motion, bakeActing } from '../public/motion.js'
import { templeSheets } from '../public/temple-arc.js'
import { hairPreset, whorlRig } from '../public/whorl-study.js'
import { HeadHair, stillHeadHair } from '../public/head-hair.js'
import { bakeInertia, inertiaStops, inertiaTarget } from '../public/inertia-study.js'
import { crest } from '../public/crest.js'

const J = whorlRig('J'),
  K = whorlRig('K'),
  take = bakeInertia()
const controls = ['bangSwing', 'fineSwing', 'earSwing']
const all = [...parts, ...templeSheets, crest]
const part = (id) => all.find((q) => q.id === id)
const delta = (p, id, rig = K, v = 1) => {
  const layer = part(id),
    start = frame(p, J)(layer)(0.5, v)
  return frame(p, rig)(layer)(0.5, v).map((x, i) => x - start[i])
}
test('K opts in, reads older bindings, rejects invalid gains and can be undone', () => {
  const old = { ...J }
  for (const key of controls) delete old[key]
  assert.deepEqual(parseRig(old), J)
  assert.deepEqual({ ...K, ...hairPreset('J') }, J)
  assert.deepEqual({ ...J, ...hairPreset('K') }, K)
  const saved = { ...K, faceShadows: false, crestCurl: -0.4, bangSwing: 0.48, fineSwing: 0.6, earSwing: 0.82 }
  assert.deepEqual(parseRig(JSON.parse(JSON.stringify(saved))), saved)
  for (const key of controls)
    for (const value of [true, NaN, null, '1', -0.01, 1.1])
      assert.throws(() => parseRig({ ...K, [key]: value }))
})
test('the J artwork at rest, roots, fill, face and independent crest are unchanged', () => {
  for (const x of [-1, 0, 1])
    for (const y of [-1, 0, 1]) {
      const p = { ...rest(), x, y, z: 0.72 },
        j = frame(p, J),
        k = frame(p, K)
      for (const layer of all) assert.deepEqual(k(layer)(0.6, 0.95), j(layer)(0.6, 0.95), layer.id)
    }
  for (const [, time] of inertiaStops) {
    const p = take(time),
      j = frame(p, J),
      k = frame(p, K)
    const frozen = frame(p, { ...K, physics: 0 }),
      before = frame(p, { ...J, physics: 0 })
    for (const layer of all) {
      assert.deepEqual(k(layer)(0.42, 0), j(layer)(0.42, 0), layer.id)
      assert.deepEqual(frozen(layer)(0.4, 0.91), before(layer)(0.4, 0.91), layer.id)
    }
    for (const id of [
      'cap',
      'crown',
      'fringeL',
      'fringeR',
      'face',
      'irisL',
      'irisR',
      'crest',
      'panelL',
      'panelR',
    ])
      assert.deepEqual(k(part(id))(0.45, 0.88), j(part(id))(0.45, 0.88))
  }
})
test('separate controls, staggered reversal, nod and foreshortened lashes', () => {
  const p = take(1.4)
  for (const [key, layers] of [
    ['bangSwing', ['center', 'reverse', 'innerL', 'innerR']],
    ['fineSwing', ['wispL', 'wispR', 'threadL', 'threadR', 'curl']],
    [
      'earSwing',
      [
        'silkL',
        'silkR',
        'templeL',
        'templeR',
        'tendrilL',
        'tendrilR',
        'wingL',
        'wingR',
        'cheekLockL',
        'cheekLockR',
      ],
    ],
  ])
    for (const id of layers) {
      assert.ok(Math.hypot(...delta(p, id)) > 1, id)
      assert.deepEqual(delta(p, id, { ...K, [key]: 0 }), [0, 0])
      assert.deepEqual(delta(p, id, { ...J, [key]: 1 }), delta(p, id))
    }
  assert.ok(delta(p, 'center')[0] < -10)
  assert.ok(delta(p, 'wispL')[0] < delta(p, 'center')[0])
  assert.ok(Math.abs(delta(take(1.63), 'center')[0]) < 2)
  assert.ok(delta(take(1.63), 'silkL')[0] < -8)
  assert.ok(delta(take(1.72), 'wispL')[0] > 6)
  assert.ok(delta(take(3.33), 'wispR')[1] < -5)
  assert.ok(delta(take(3.56), 'wispR')[1] > 1)
  for (const sign of [-1, 1]) {
    const down = { ...p, x: sign, y: 1 },
      id = sign === 1 ? 'threadR' : 'threadL'
    assert.ok(Math.hypot(...delta(down, id)) < 0.25 * Math.hypot(...delta({ ...down, x: 0 }, id)))
  }
})
test('seven guides keep their segment lengths and settle after a held diagonal', () => {
  const hair = new HeadHair()
  assert.equal(hair.chains.length, 7)
  let p
  for (let i = 0; i < 295; i++) {
    p = { ...rest(), x: i < 10 ? 1 : -1, y: 0.97, z: i < 10 ? -0.88 : 0.88 }
    hair.advance(p, 1 / 60)
    for (const { chain } of hair.chains) {
      let root = chain.root
      chain.points.forEach(({ pos }, j) => {
        assert.ok(Math.abs(Math.hypot(...pos.map((v, k) => v - root[k])) - chain.lengths[j]) < 1e-7)
        root = pos
      })
    }
  }
  for (const k of Object.keys(stillHeadHair)) assert.ok(Math.abs(p[k]) === 0, k)
})
test('the same head trajectory yields stable tip offsets at 30, 60 and 120 fps', () => {
  // Feed identical rotations directly, excluding upstream capture smoothing.
  const rates = [30, 60, 120],
    players = rates.map(() => new HeadHair())
  for (let i = 0; i < 960; i++) {
    const samples = rates.map((rate, n) => {
      if (i % (120 / rate)) return
      const p = inertiaTarget(i / 120)
      players[n].advance(p, 1 / rate)
      return p
    })
    if (i % 4) continue
    const models = samples.map((p) => frame(p, K))
    for (const id of ['center', 'wispL', 'wispR', 'cheekLockL', 'silkL', 'silkR']) {
      const [slow, mid, fast] = models.map((model) => model(part(id))(0.5, 1))
      for (const [pt, limit] of [
        [slow, 0.28],
        [mid, 0.08],
      ])
        assert.ok(Math.hypot(pt[0] - fast[0], pt[1] - fast[1]) < limit, id + ' at ' + i)
    }
  }
})
test('scrubbing, repeated reads and resuming live control preserve the displayed hair', () => {
  const turn = take(1.4)
  take(7.19)
  assert.deepEqual(take(1.4), turn)
  assert.deepEqual(take(0), take(8))
  const live = new Motion()
  live.advance(take(6.78), 500)
  const held = { ...turn }
  live.resume(held, 3000)
  const pose = live.advance(held, 3000, 16, false, false)
  for (const k of [...Object.keys(stillHeadHair), 'swing', 'crestArch', 'gR2x', 'lagL2'])
    assert.equal(pose[k], turn[k])
  for (let i = 1; i <= 50; i++) live.advance(held, 3000 + i * 16, 16, false, false)
  assert.ok(Math.abs(pose.kCu) < 0.05)
  assert.deepEqual(held, turn)
  for (const track of [take, bakeActing()])
    for (let i = 0; i < 480; i++) {
      const p = track((i + 0.397) / 60)
      assert.ok(Buffer.byteLength(JSON.stringify({ kind: 'pose', p })) < 4096)
    }
})
