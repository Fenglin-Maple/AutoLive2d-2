import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { fit, fitStats } from '../public/headfit.js'
import { rings, fittedHead } from '../public/headmodel.js'
import { frame, newRig, rest, parts, parseRig } from '../public/rig.js'
import { bakeSweep } from '../public/motion.js'
import { samples } from '../public/sweep.js'
import { holdout } from '../scripts/holdout.mjs'
import { train } from '../scripts/landmarks.mjs'
import { observe, report, summary } from '../scripts/projections.mjs'
import { newRig as previous } from '../public/v3/rig.js'
const base = new URL('../', import.meta.url)
const data = JSON.parse(await readFile(new URL('public/guides/fit.json', base)))
test('independent validation views use the frozen coefficients and a common camera', async () => {
  assert.equal(train.length, 7)
  assert.equal(holdout.length, 4)
  assert.equal(new Set(data.rows.map((v) => v.sha256)).size, 11)
  assert.deepEqual(
    fitStats.views,
    train.map((v) => v.id),
  )
  assert.ok(fitStats.end < fitStats.start)
  assert.ok(holdout.every((v) => !fitStats.views.includes(v.id)))
  const live = []
  for (const v of holdout) {
    const r = report(await observe(v), fit, 'holdout')
    assert.deepEqual(r.fit.metrics, data.rows.find((item) => item.id === v.id).fit.metrics)
    live.push(r)
  }
  assert.deepEqual(data.holdout.fit, summary(live, 'fit'))
  assert.deepEqual(data.holdout.old, summary(live, 'old'))
  for (const metric of ['points', 'jaw']) assert.ok(data.holdout.fit[metric] < data.holdout.old[metric])
})
test('renderer actually projects the fitted orbital, nasal and lip centers', () => {
  for (const [x, y, z] of [
    [0, 0, 0],
    [1, -1, 0.5],
    [-1, 1, -0.9],
    [0.56, -0.72, 0.18],
    [-0.42, -0.97, 0.4],
  ]) {
    const pose = { ...rest(), x, y, z }
    const h = fittedHead(x, y, z, 0, 0)
    const scene = frame(pose, newRig())
    for (const [id, name, side] of [
      ['irisL', 'eye', -1],
      ['irisR', 'eye', 1],
      ['nose', 'nose', 0],
      ['lip', 'lip', 0],
    ]) {
      const expected = h.world(...h.anchor(name, side))
      const observed = scene(parts.find((p) => p.id === id))(0.5, 0.5)
      const err = Math.hypot(expected[0] - observed[0], expected[1] - observed[1])
      assert.ok(err < (id === 'nose' ? 6 : id === 'lip' ? 1 : 1e-6), id + ' distance ' + err)
    }
  }
})
test('closed OBJ manifold agrees with fitted cross sections', async () => {
  const obj = await readFile(new URL('output/LinF-v4-head.obj', base), 'utf8')
  const edges = new Map(),
    verts = []
  let faces = 0
  for (const line of obj.split('\n')) {
    const [type, ...args] = line.split(' '),
      pt = args.map(Number)
    if (type === 'v') {
      assert.ok(pt.every(Number.isFinite))
      verts.push(pt)
    }
    if (type !== 'f') continue
    faces++
    for (let i = 0; i < 3; i++) {
      const a = pt[i],
        b = pt[(i + 1) % 3],
        k = Math.min(a, b) + ',' + Math.max(a, b)
      assert.ok(a !== b && a > 0 && a <= verts.length)
      const edge = edges.get(k) || [0, 0]
      edge[0]++
      edge[1] += a < b ? 1 : -1
      edges.set(k, edge)
    }
  }
  assert.equal(verts.length, rings.length * 96 + 2)
  assert.equal(verts.length - edges.size + faces, 2)
  assert.ok([...edges.values()].every(([n, sum]) => n === 2 && sum === 0))
  for (const [i, [y, x, z, d]] of rings.entries()) {
    assert.ok(Math.abs(verts[i * 96][2] - (z + d)) < 0.00011)
    assert.ok(Math.abs(verts[i * 96 + 24][0] - x) < 0.00011)
    assert.ok(Math.abs(verts[i * 96 + 48][1] - (430 - y)) < 0.00011)
  }
})
test('the 180-sample reference trace scrubs deterministically including secondary motion', () => {
  assert.equal(samples.length, 180)
  assert.ok(samples.every((pair) => pair.every((n) => Number.isFinite(n) && Math.abs(n) <= 1)))
  const seek = bakeSweep(),
    initial = seek(3.75)
  for (let i = 0; i <= 800; i++) {
    const p = seek(i / 100)
    assert.ok(Object.values(p).every(Number.isFinite))
    assert.ok(Math.abs(p.torsoX) <= 32 && Math.abs(p.followEyeX) <= 0.44)
  }
  assert.deepEqual(initial, seek(3.75))
  assert.deepEqual(initial, seek(11.75))
  assert.ok(seek(2.6).y > 0.8 && seek(2.6).x < -0.9)
  assert.ok(seek(3.6).x > 0.85)
  assert.ok(seek(6.2).y < -0.65)
  assert.ok(Math.abs(seek(3.5).torsoX) > 1)
  assert.equal(parseRig(previous()).version, newRig().version)
})
