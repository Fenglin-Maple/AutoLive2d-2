import { PNG } from 'pngjs'
import { readFile } from 'node:fs/promises'
import { buildSurface, projectHead } from '../public/anatomy.js'
import * as original from '../public/v3/rig.js'
import { makeHead as oldHead } from '../public/v3/volume.js'

export const unit = 0.85
const fmt = (x) => Number(x.toFixed(3))
export function imagePoint(view, [x, y]) {
  return [view.x0 + unit * x, 6 + unit * y]
}
const clamp = (x, a, b) => Math.max(a, Math.min(b, x))
const norm = (x, y) => Math.hypot(x, y) || 1
// Only the tip of the nose is used to register a new camera. It is never
// included in the validation score. The chest pin defines a stationary origin.
export function camera(view) {
  const target = view.nose
  let a = 0,
    b = 0
  for (let i = 0; i < 7; i++) {
    const h = projectHead(buildSurface(), {}, a, b, 0, 0, 0)
    const [x, y] = imagePoint(view, h.anchor('nose'))
    a = clamp(a + (target[0] - x) / 142, -1.85, 1.85)
    b = clamp(b + (target[1] - y) / 104, -1.25, 1.25)
  }
  return [a, b]
}
// Refine manual edges using local luminance gradients along each normal.
// Limit travel to avoid latching onto a nearby lock of hair or a collar.
export async function observe(v) {
  const { data, width, height } = PNG.sync.read(await readFile(new URL('../public' + v.src, import.meta.url)))
  if (width !== 864 || height !== 1152) throw Error(v.id + ' guide size')
  const intensity = (x, y) => {
    const j = 4 * (Math.round(y) * width + Math.round(x))
    return data[j + 1]
  }
  const jaw = v.jaw.map(([x, y], i, pts) => {
    const [x1, y1] = pts[Math.max(i - 1, 0)],
      [x2, y2] = pts[Math.min(i + 1, pts.length - 1)]
    const n = norm(y1 - y2, x2 - x1),
      nx = (y1 - y2) / n,
      ny = (x2 - x1) / n
    const value = (t) => intensity(x + nx * t, y + ny * t)
    let score = 7,
      delta = 0
    for (let t = -5; t <= 5; t += 0.5) {
      const diff = value(t - 1.5) - value(t + 1.5) - 2.25 * Math.abs(t)
      if (diff > score) {
        delta = t
        score = diff
      }
    }
    return [fmt(x + nx * delta), fmt(y + ny * delta)]
  })
  const caps = []
  // Read the large hair silhouette only in unobstructed regions at the crown.
  for (const x of [306, 360, 430, 500, 560]) {
    let start = 0
    for (let y = 0; y < 190; y++)
      if (data[4 * (y * width + x) + 3] > 174) {
        start = y
        break
      }
    if (start > 0 && start < 170) caps.push([x, start])
  }
  return { ...v, jaw, caps, pose: camera(v) }
}
export function supports(points) {
  const table = []
  for (let d = -54; d <= 54; d += 9) {
    const nx = Math.sin((d * Math.PI) / 180),
      ny = Math.cos((d * Math.PI) / 180)
    let max = -Infinity,
      index = 0
    points.forEach(([x, y], i) => {
      const h = x * nx + y * ny
      if (h > max) {
        index = i
        max = h
      }
    })
    // Only compare directions bracketed by visible samples.
    if (index > 0 && index < points.length - 1) table.push({ nx, ny, max })
  }
  return table
}
function prediction(v, point, line) {
  const pixels = {},
    pairs = []
  for (const id of ['L', 'R', 'lip', 'chin', 'part', 'ear', 'nose']) {
    if (v[id]) {
      const p = imagePoint(v, point(id))
      pixels[id] = p
      pairs.push([id, p[0] - v[id][0], p[1] - v[id][1]])
    }
  }
  const shape = line.map((p) => imagePoint(v, p))
  const contour = supports(v.jaw).map(
    ({ nx, ny, max }) => Math.max(...shape.map(([x, y]) => x * nx + y * ny)) - max,
  )
  return { pixels, pairs, shape, contour }
}
export function predict(v, p = {}, rings = buildSurface(p), pose = v.pose) {
  const [a, b] = pose
  const h = projectHead(rings, p, a, b, 0, 0, 0)
  const both = []
  for (let j = 34; j <= 80; j++) both.push(h.face(0, j / 80), h.face(1, j / 80))
  return prediction(
    v,
    (id) => {
      if (id === 'chin') return b < -0.18 ? h.world(...h.chin) : h.face(0.5, 1)
      const role = ['L', 'R'].includes(id) ? 'eye' : id
      return h.world(...h.anchor(role, id === 'L' ? -1 : 1))
    },
    both,
  )
}
export function predictV3(v) {
  const [a, b] = v.pose,
    h = oldHead(a, b, 0, 0, 0)
  const at = original.frame({ ...original.rest(), x: a, y: b }, original.newRig())
  const fn = (id) => at(original.parts.find((p) => p.id === id))
  const both = []
  for (let j = 34; j <= 80; j++) both.push(h.face(0, j / 80), h.face(1, j / 80))
  return prediction(
    v,
    (id) => {
      if (id === 'chin') return b < -0.18 ? h.world(...h.chin) : h.face(0.5, 1)
      if (id === 'part') return fn('cap')(0.5, 0.297)
      return fn({ L: 'irisL', R: 'irisR', ear: 'earR' }[id] || id)(0.5, 0.5)
    },
    both,
  )
}
const rms = (values) => Math.sqrt(values.reduce((s, x) => s + x * x, 0) / values.length)
export function metrics(pred) {
  const visible = pred.pairs.filter(([id]) => ['L', 'R', 'lip', 'chin'].includes(id))
  const distances = visible.map(([, dx, dy]) => Math.hypot(dx, dy))
  return {
    points: fmt(rms(distances)),
    jaw: fmt(rms(pred.contour)),
    count: visible.length,
    edges: pred.contour.length,
  }
}
export function report(v, p, set) {
  const pack = (pred) => ({ metrics: metrics(pred), points: pred.pixels, profile: pred.shape })
  return { ...v, set, old: pack(predictV3(v)), fit: pack(predict(v, p)) }
}
export function summary(rows, key) {
  let d = 0,
    c = 0,
    j = 0,
    n = 0
  for (const row of rows) {
    const { points, jaw, count, edges } = row[key].metrics
    d += points * points * count
    c += count
    j += jaw * jaw * edges
    n += edges
  }
  return { points: fmt(Math.sqrt(d / c)), jaw: fmt(Math.sqrt(j / n)), count: c, edges: n }
}
