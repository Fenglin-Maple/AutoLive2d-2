import assert from 'node:assert/strict'
import { readFile, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { observe, report, summary, unit } from './projections.mjs'
import { train } from './landmarks.mjs'
import { holdout } from './holdout.mjs'
import { fit, fitStats } from '../public/headfit.js'
import { buildSurface } from '../public/anatomy.js'
const base = new URL('../', import.meta.url)
assert.deepEqual(
  fitStats.views,
  train.map((v) => v.id),
)
assert.ok(holdout.every((v) => !fitStats.views.includes(v.id)))
const rows = []
for (const [set, list] of [
  ['train', train],
  ['holdout', holdout],
]) {
  for (const v of list) {
    const data = await readFile(new URL('public' + v.src, base))
    rows.push({
      ...report(await observe(v), fit, set),
      sha256: createHash('sha256').update(data).digest('hex'),
    })
  }
}
assert.equal(new Set(rows.map((r) => r.sha256)).size, rows.length)
const clean = (key, value) => (typeof value === 'number' ? Number(value.toFixed(4)) : value)
const result = { unit, rows }
for (const set of ['train', 'holdout']) {
  const subset = rows.filter((row) => row.set === set)
  result[set] = { old: summary(subset, 'old'), fit: summary(subset, 'fit') }
  console.log(set, result[set])
  for (const row of subset)
    console.log(
      row.id,
      ...row.pose.map((v, i) => ((v * (i ? 0.455 : 0.64) * 180) / Math.PI).toFixed(1)),
      row.old.metrics.points,
      row.fit.metrics.points,
      row.old.metrics.jaw,
      row.fit.metrics.jaw,
    )
}
const rings = buildSurface(fit)
result.rings = rings
await writeFile(new URL('public/guides/fit.json', base), JSON.stringify(result, clean))
// Export the fitted ring surface as an inspectable, closed triangle mesh, with
// positive Y upward, and centered on the same rotation pivot as the rig.
const obj = ['# LinF V4 parametric head proxy, model pixels, front is +Z', 'o LinF_head']
const seg = 96
for (const [y, r, z, d] of rings) {
  assert.ok(r > 0 && d > 0)
  for (let i = 0; i < seg; i++) {
    const a = (2 * Math.PI * i) / seg
    obj.push('v ' + [r * Math.sin(a), 430 - y, z + d * Math.cos(a)].map((v) => v.toFixed(4)).join(' '))
  }
}
obj.push(
  'v 0 ' + (430 - rings[0][0]) + ' ' + rings[0][2],
  'v 0 ' + (430 - rings.at(-1)[0]) + ' ' + rings.at(-1)[2],
  's 1',
)
const offset = seg * rings.length
for (let j = 0; j < seg; j++) {
  const b = (j + 1) % seg
  for (let i = 0; i < rings.length - 1; i++) {
    const x = i * seg + j + 1,
      y = i * seg + b + 1
    obj.push('f ' + x + ' ' + (x + seg) + ' ' + y, 'f ' + y + ' ' + (x + seg) + ' ' + (y + seg))
  }
  obj.push('f ' + (offset + 1) + ' ' + (j + 1) + ' ' + (b + 1))
  obj.push('f ' + (offset + 2) + ' ' + (offset - seg + b + 1) + ' ' + (offset - seg + j + 1))
}
await writeFile(new URL('output/LinF-v4-head.obj', base), obj.join('\n') + '\n')
