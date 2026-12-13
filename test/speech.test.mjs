import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { pairs, measures, fitSpeech } from '../scripts/fit-speech.mjs'
import { speechFit, speechStudies } from '../public/speechfit.js'
import { parts, rest, frame, newRig, parseRig } from '../public/rig.js'
import { newRig as v6Rig } from '../public/v6/rig.js'
import { fileStem, rigVersion } from '../public/version.js'
import { mapFace } from '../public/tracking.js'
import { vowels } from '../public/motion.js'
import { bakeSpeech } from '../public/speech.js'
const byId = Object.fromEntries(parts.map((p) => [p.id, p]))
const model = (pose = {}, options = {}) => frame({ ...rest(), ...pose }, { ...newRig(), ...options })
test('paired jaw marks refer to the saved Flow files and keep three checks out of fitting', async () => {
  assert.equal(pairs.length, 8)
  assert.equal(new Set(speechStudies.map((x) => x.sha256)).size, 8)
  assert.equal(pairs.filter((x) => x.holdout).length, 3)
  assert.deepEqual(fitSpeech(pairs.filter((x) => !x.holdout)), speechFit)
  for (const row of pairs) {
    const bytes = await readFile(new URL('../public/guides/speech/' + row.id + '.webp', import.meta.url))
    const sha256 = createHash('sha256').update(bytes).digest('hex')
    const values = measures(row)
    assert.deepEqual(
      speechStudies.find((p) => p.id === row.id),
      { ...row, values, sha256 },
    )
    if (!row.holdout) continue
    if (row.kind === 'round') assert.ok(Math.abs(values.ratio - speechFit.roundWidth) < 0.05)
    else
      assert.ok(
        Math.abs(values.drop - values.gap * (row.kind === 'open' ? speechFit.drop : speechFit.grinDrop)) <
          2.2,
      )
  }
})
test('V6 binding migration preserves overrides and validates the new parameters', async () => {
  const old = v6Rig()
  old.groups.lip = { hidden: true, shapes: {} }
  const rig = parseRig(old)
  assert.equal(rig.version, rigVersion)
  assert.equal(rig.jawDrive, 1)
  assert.equal(rig.lipDepth, 1)
  assert.equal(rig.groups.lip.hidden, true)
  for (const param of ['jawDrive', 'lipDepth'])
    for (const v of [-0.01, 1.3, Infinity, undefined]) assert.throws(() => parseRig({ ...rig, [param]: v }))
  assert.equal(fileStem, 'LinF-v' + rigVersion)
  const pkg = JSON.parse(await readFile(new URL('../package.json', import.meta.url)))
  assert.equal(pkg.version.split('.')[1], String(rigVersion))
})
test('jaw rotates down and back while the eye, ear, nose and upper teeth remain anchored', () => {
  for (const x of [-1, 0, 1]) {
    const closed = model({ x }),
      open = model({ x, mouth: 1 }),
      off = model({ x, mouth: 1 }, { jawDrive: 0 })
    for (const id of ['irisL', 'irisR', 'nose'])
      assert.deepEqual(open(byId[id])(0.5, 0.5), closed(byId[id])(0.5, 0.5))
    assert.deepEqual(open.head.anchor('ear', 1), closed.head.anchor('ear', 1))
    assert.deepEqual(off.head.chin, closed.head.chin)
    assert.ok(open.head.chin[1] - closed.head.chin[1] > 11)
    if (x) assert.ok(x * (open.head.chin[0] - closed.head.chin[0]) < -5)
    assert.deepEqual(open(byId.teeth)(0.5, 0.5), off(byId.teeth)(0.5, 0.5))
    assert.ok(model({ x, mouth: 1, smile: 1 }).lips.hinge.travel < open.lips.hinge.travel)
  }
})
test('closed lips can conceal the moving jaw; vowels and mirrored jaw shifts remain distinct', () => {
  const held = model({ mouth: 0.64, press: 1 })
  assert.ok(held.lips.hinge.travel > 3)
  assert.equal(held.lips.opacity('seal'), 1)
  for (const id of ['teeth', 'lowerTeeth', 'tongue', 'lip', 'shadeMouth', 'outline', 'lipLower'])
    assert.equal(held.lips.opacity(id), 0)
  const rounded = model({ mouth: 0.6, round: 1, x: 1 }),
    flat = model({ mouth: 0.6, round: 1, x: 1 }, { lipDepth: 0 })
  assert.ok(rounded(byId.lip)(0.5, 0.5)[0] > flat(byId.lip)(0.5, 0.5)[0] + 4)
  const width = (spread) => model({ spread }).lips.width
  assert.ok(width(1) > width(0) + 8)
  const zero = { yaw: 0, pitch: 0, roll: 0 }
  const p = { ...zero, b: { jawOpen: 0.25, mouthClose: 0.6, mouthStretchRight: 0.73, jawRight: 0.28 } }
  const a = mapFace(p, zero),
    b = mapFace(p, zero, 1, false)
  assert.ok(a.mouth > 0.3 && a.press === 1 && a.spread > 0.6 && a.slide > 0.5)
  assert.equal(a.slide, -b.slide)
})
test('manual pose and extreme speech combinations stay inside the face with positive triangle winding', () => {
  const cases = [
    ...vowels,
    ['wide', { mouth: 1, smile: 1, spread: 1, slide: 1, corner: -1 }],
    ['round', { mouth: 1, smile: -0.85, round: 1, slide: 1, corner: -1 }],
    ['skew', { mouth: 1, smile: 0.1, slide: -1, corner: 1 }],
  ]
  const det = ([a, b], [c, d], [e, f]) => (c - a) * (f - b) - (d - b) * (e - a)
  for (const [name, base] of cases)
    for (const x of [-1, 0, 1])
      for (const y of [-1, 0, 1]) {
        const f = model(
          { ...base, x, y },
          { turn: 1.1, tilt: 1.1, emote: 1.25, jawDrive: 1.25, lipDepth: 1.25 },
        )
        for (const p of parts.filter((p) => p.role === 'mouth' || p.id === 'shadow' || p.id === 'face')) {
          const at = f(p)
          let prev
          for (let j = 0; j <= p.m; j++) {
            const row = Array.from({ length: p.n + 1 }, (_, i) => at(i / p.n, j / p.m))
            if (prev)
              for (let i = 0; i < p.n; i++) {
                const min = Math.min(det(prev[i], prev[i + 1], row[i]), det(row[i], prev[i + 1], row[i + 1]))
                if (!(min > 0)) assert.fail([name, x, y, p.id, i, j, min].join(' / '))
              }
            if (p.id === 'lip')
              for (const [sx, sy] of row) {
                const u = sx - f.head.tx,
                  v = sy - f.head.ty
                assert.ok(Math.min(u - f.head.rim(-1, v), f.head.rim(1, v) - u, f.head.maxY - v) > 12)
              }
            prev = row
          }
        }
      }
})
test('continuous articulation scrubs repeatably, sealing before the chin returns', () => {
  const run = bakeSpeech()
  assert.deepEqual(run(4.25), run(12.25))
  const contact = model(run(4.3))
  assert.ok(contact.lips.hinge.travel > 2 && contact.lips.opacity('lip') === 0)
  let prev
  for (let i = 0; i <= 480; i++) {
    const p = run(i / 60),
      f = model(p)
    assert.ok(Object.values(p).every(Number.isFinite))
    const chin = f(byId.face)(0.5, 1)
    if (prev) assert.ok(Math.hypot(chin[0] - prev[0], chin[1] - prev[1]) < 15)
    prev = chin
  }
})
