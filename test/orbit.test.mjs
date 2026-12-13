import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { measure, reference, solve } from '../scripts/fit-orbit.mjs'
import { studies, orbitFit } from '../public/orbitfit.js'
import { parts, rest, frame, newRig, parseRig } from '../public/rig.js'
import { Motion, bakeActing, bakeSweep, expressions, preset } from '../public/motion.js'
import { mapFace } from '../public/tracking.js'
import * as old from '../public/v5/rig.js'
const part = (id) => parts.find((p) => p.id === id)
test('nine Flow pairs are anchored to the saved files and the side-nod pair is excluded from fitting', async () => {
  assert.equal(studies.length, 9)
  assert.equal(new Set(studies.map((r) => r.sha256)).size, 9)
  for (const r of reference) {
    const bytes = await readFile(new URL('../public/guides/orbits/' + r.id + '.webp', import.meta.url))
    const hash = createHash('sha256').update(bytes).digest('hex')
    assert.deepEqual(
      studies.find((x) => x.id === r.id),
      { ...r, ...measure(r), sha256: hash },
    )
  }
  const train = reference.filter((r) => !r.check)
  assert.deepEqual(solve(train), orbitFit)
  const hold = studies.find((r) => r.check)
  assert.equal(hold.id, 'dive')
  assert.ok(Math.abs(hold.opening ** orbitFit.exponent - hold.iris) < 0.05)
  assert.ok(Math.abs(hold.opening ** orbitFit.exponent - hold.iris) < Math.abs(hold.opening - hold.iris))
})
test('changing iris projection is independent of eyelid closure and left-right symmetric', () => {
  for (const x of [-1, 1])
    for (const y of [-1, 0, 1]) {
      const sample = (pose, rig) => frame({ ...rest(), x, y, ...pose }, rig)
      const ratio = (f, id) => {
        const span = (s) => {
          const at = f(part(id + s))
          return at(1, 0.5)[0] - at(0, 0.5)[0]
        }
        return x > 0 ? span('R') / span('L') : span('L') / span('R')
      }
      const f = sample({}, newRig())
      const projected = ratio(f, 'iris')
      assert.ok(projected > 0.66 && projected < 0.74)
      assert.ok(projected - ratio(f, 'eye') > 0.1)
      assert.equal(projected, ratio(sample({ l: 0, r: 0 }, newRig()), 'iris'))
      assert.ok(projected > ratio(sample({}, { ...newRig(), depthCue: 0 }), 'iris') + 0.12)
    }
  const g = parseRig(old.newRig())
  assert.equal(g.version, newRig().version)
  assert.equal(g.depthCue, 1)
  assert.throws(() => parseRig({ ...g, emote: 1.26 }))
})
test('raised cheek lifts its own lower lid and smile changes closure shape', () => {
  const read = (pose, id, u = 0.5, v = 0.5) => frame({ ...rest(), ...pose }, newRig())(part(id))(u, v)[1]
  const wink = { l: 0, squintL: 0.8 }
  assert.ok(read(wink, 'lowerL') < read({}, 'lowerL') - 12)
  assert.equal(read(wink, 'lowerR'), read({}, 'lowerR'))
  assert.ok(read({ l: 0, r: 0, smile: 1 }, 'lashL') < read({ l: 0, r: 0, smile: 0 }, 'lashL') - 18)
  assert.ok(read({ corner: 0.95 }, 'seal', 1) < read({ corner: 0.95 }, 'seal', 0) - 8)
})
test('mirror switches the squint and the signs of the lifted brow and lip corner', () => {
  const zero = { yaw: 0, pitch: 0, roll: 0 }
  const face = {
    ...zero,
    b: { eyeSquintLeft: 0.5, browOuterUpRight: 0.57, mouthSmileLeft: 0.28, cheekSquintLeft: 0.73 },
  }
  const a = mapFace(face, zero),
    b = mapFace(face, zero, 1, false)
  assert.equal(a.squintL, b.squintR)
  assert.equal(a.squintR, b.squintL)
  assert.ok(a.squintL > a.squintR && a.cheek > 0)
  assert.ok(a.arch > 0 && a.corner < 0)
  assert.equal(a.arch, -b.arch)
  assert.equal(a.corner, -b.corner)
  const m = new Motion()
  const pose = m.advance({ ...rest(), ...a }, 2950, 18, true, false)
  assert.equal(pose.dartX, 0)
  assert.equal(pose.dartY, 0)
})
test('a fast gaze leads the turn and the baked performance scrubs without rerunning springs', () => {
  const run = bakeActing()
  assert.equal(expressions.length, 8)
  assert.ok(run(0.6).gx < -0.55 && Math.abs(run(0.6).x) < 0.15)
  assert.ok(run(2.88).l < 0.05 && run(2.88).r > 0.8)
  assert.ok(run(6.24).smile > 0.98 && run(6.24).l < 0.01 && run(6.24).r < 0.01 && run(6.24).mouth > 0.55)
  assert.deepEqual(run(2.75), run(10.75))
  const arc = bakeSweep()
  for (let i = 0; i < 480; i++) {
    for (const p of [arc(i / 60), run(i / 60)]) assert.ok(Object.values(p).every(Number.isFinite))
  }
})
test('all expression presets keep positive eye and face mesh winding at the extended corners', () => {
  const rig = { ...newRig(), turn: 1.1, tilt: 1.1, depthCue: 1.25, emote: 1.25 }
  const det = ([a, b], [c, d], [e, f]) => (c - a) * (f - b) - (d - b) * (e - a)
  for (let i = 0; i < expressions.length; i++)
    for (const x of [-1, 1])
      for (const y of [-1, 1]) {
        const get = frame({ ...rest(), ...preset(i), x, y, z: x * y }, rig)
        for (const p of parts.filter((p) => p.ocular || ['mouth', 'bang', 'cheekLock'].includes(p.role))) {
          const point = get(p)
          let prev
          for (let j = 0; j <= p.m; j++) {
            const row = Array.from({ length: p.n + 1 }, (_, i) => point(i / p.n, j / p.m))
            if (prev)
              for (let k = 0; k < p.n; k++) {
                if (det(prev[k], prev[k + 1], row[k]) <= 0 || det(row[k], prev[k + 1], row[k + 1]) <= 0)
                  assert.fail([i, x, y, p.id, k, j].join(' / '))
              }
            prev = row
          }
        }
      }
})
