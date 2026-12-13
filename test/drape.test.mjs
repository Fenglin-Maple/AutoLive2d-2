import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { pairs, metrics, fitDrape } from '../scripts/fit-drape.mjs'
import { drapeFit, drapeStudies } from '../public/drapefit.js'
import { parts, frame, newRig, rest, parseRig, neutralKey } from '../public/rig.js'
import { newRig as priorRig } from '../public/v7/rig.js'
import { Motion, bakeSweep } from '../public/motion.js'
import { hairTurn, bakeHair } from '../public/sway.js'
import { stillHair } from '../public/locks-motion.js'
import { shoulderContact } from '../public/drape.js'

const channels = Object.keys(stillHair)
const part = (id) => parts.find((p) => p.id === id)
test('hair references, annotations, and three excluded pairs correspond to recorded files', async () => {
  assert.equal(drapeStudies.length, 6)
  assert.equal(new Set(drapeStudies.map((r) => r.sha256)).size, 6)
  const train = pairs.filter((r) => !r.holdout)
  assert.equal(train.length, 3)
  assert.deepEqual(fitDrape(train), drapeFit)
  for (const p of pairs) {
    const bytes = await readFile(new URL('../public/guides/drape/' + p.id + '.webp', import.meta.url))
    const sha256 = createHash('sha256').update(bytes).digest('hex')
    const measured = p.frames.map(metrics)
    assert.deepEqual(
      drapeStudies.find((d) => d.id === p.id),
      { ...p, measured, sha256 },
    )
    if (p.holdout && p.kind === 'roll') for (const view of measured) assert.ok(view.tilt * view.delta > 0)
  }
})
test('all six 3D hair chains preserve link lengths, fit the wire limit, and settle after a turn', () => {
  const m = new Motion()
  assert.equal(m.longHair.length, 6)
  assert.equal(channels.length, 48)
  let t = 0
  for (let i = 0; i < 740; i++) {
    t += [8, 17, 22, 33, 9][i % 5]
    const pose = m.advance(i < 240 ? hairTurn(t / 1000) : rest(), t, 24, false, false)
    assert.ok(Buffer.byteLength(JSON.stringify({ kind: 'pose', p: pose })) < 4096)
    for (const chain of m.longHair)
      for (let k = 1; k < 5; k++) {
        const { x, y, z } = chain.nodes[k],
          prev = chain.nodes[k - 1]
        assert.ok(y > prev.y)
        assert.ok(Math.abs(Math.hypot(x - prev.x, y - prev.y, z - prev.z) - chain.profile.length) < 1e-7)
      }
  }
  assert.ok(channels.every((n) => Math.abs(m.pose[n]) < 1e-4))
})
test('30 and 60 Hz solves stay close to the 144 Hz trajectory and seek is deterministic', () => {
  const [slow, fast, ref] = [30, 60, 144].map((rate) => bakeSweep(Motion, rate, false, false, hairTurn))
  for (const run of [slow, fast]) {
    let sum = 0,
      count = 0
    for (let i = 0; i < 960; i++) {
      const a = run(i / 120),
        b = ref(i / 120)
      for (const k of channels) {
        sum += (a[k] - b[k]) ** 2
        count++
      }
    }
    assert.ok(Math.sqrt(sum / count) < 1.65)
    assert.deepEqual(run(2.25), run(10.25))
  }
})
test('the front and rear branches deflect oppositely, including on the shoulder rim', () => {
  assert.ok(shoulderContact(220, 1062, 72, false).adjusted > 72)
  assert.ok(shoulderContact(220, 1062, 0, true).adjusted < 0)
  assert.equal(shoulderContact(510, 1062, 0, false).push, 0)
  assert.ok(shoulderContact(423.99, 1062, 0, false).push < 0.01)
  for (const z of [-1, 1]) {
    const f = frame({ ...rest(), z }, newRig())
    const delta = f(part('right'))(0.5, 0.94)[1] - f(part('left'))(0.5, 0.94)[1]
    assert.ok(z * delta > 95 && z * delta < 130)
  }
})
test('three back windows share the entire seam; front, outer and rear locks reverse separately', () => {
  const run = bakeHair()
  const sample = (f, id, x, v) => {
    const p = part(id)
    return f(p)((x - p.uv[0]) / (p.uv[2] - p.uv[0]), v)
  }
  for (let i = 0; i < 480; i += 3) {
    const f = frame(run(i / 60), newRig())
    for (const [id, x] of [
      ['backL', 242],
      ['backR', 879],
    ])
      for (let j = 0; j <= 38; j++) {
        const [a, b] = sample(f, id, x, j / 38),
          [c, d] = sample(f, 'back', x, j / 38)
        assert.ok(Math.hypot(a - c, b - d) < 1e-7)
      }
  }
  const p = run(1.99),
    f = frame(p, newRig()),
    zero = frame(p, { ...newRig(), longSwing: 0 })
  const delta = (id, t) => f(part(id))(0.5, t)[0] - zero(part(id))(0.5, t)[0]
  assert.ok(delta('left', 0.89) < -28 && delta('backL', 0.747) > 12)
  assert.ok(Math.abs(delta('trailingL', 0.85) - delta('left', 0.89)) > 8)
})
test('source cages move their shadows before the independent shadow correction', () => {
  const g = parseRig(priorRig())
  assert.equal(g.longSwing, 1)
  assert.equal(g.shoulder, 1)
  assert.equal(g.shadeLocks, 0.84)
  for (const k of ['shoulder', 'longSwing', 'shadeLocks']) assert.throws(() => parseRig({ ...g, [k]: 1.51 }))
  assert.ok(parts.indexOf(part('trailingL')) < parts.indexOf(part('body')))
  assert.ok(parts.indexOf(part('body')) < parts.indexOf(part('left')))
  for (const s of parts.filter((p) => p.source)) {
    const alone = newRig()
    alone.groups[s.source] = { hidden: false, shapes: { 4: { ...neutralKey(), dx: 10 } } }
    const dx = frame(rest(), alone)(s)(0.5, 0.5)[0] - frame(rest(), g)(s)(0.5, 0.5)[0]
    assert.ok(Math.abs(dx - 10) < 0.6)
    assert.equal(s.clip, s.id === 'mantleShadow' ? 32 : 4)
  }
})
test('extreme alternating input does not invert the clothing, locks, shadows or back panels', () => {
  const motion = new Motion()
  const det = ([a, b], [c, d], [e, f]) => (c - a) * (f - b) - (d - b) * (e - a)
  const group = parts.filter(
    (p) => ['tail', 'lock', 'trailing', 'lockShadow', 'body'].includes(p.role) || p.id === 'mantleShadow',
  )
  for (let i = 1; i < 395; i++) {
    const p = motion.advance(
      {
        ...rest(),
        x: Math.sin(i * 0.223) > 0.1 ? 1 : -1,
        y: Math.cos(i * 0.13) > 0 ? 1 : -1,
        z: Math.sin(i * 0.34) > 0.0 ? 1 : -1,
      },
      i * 17,
      38,
      false,
      false,
    )
    const rig = {
      ...newRig(),
      turn: 1.1,
      tilt: 1.1,
      physics: 2,
      longSwing: 1.5,
      shoulder: 1.25,
      relight: 1,
      lightX: i % 2 ? -1 : 1,
    }
    const f = frame(p, rig)
    for (const part of group) {
      const at = f(part)
      let prev
      for (let j = 0; j <= part.m; j++) {
        const row = Array.from({ length: part.n + 1 }, (_, k) => at(k / part.n, j / part.m))
        if (prev)
          for (let k = 0; k < part.n; k++) {
            const area = Math.min(det(prev[k], prev[k + 1], row[k]), det(row[k], prev[k + 1], row[k + 1]))
            if (!(area > 0)) assert.fail([part.id, i, j, k, area].join(' / '))
          }
        prev = row
      }
    }
  }
})
