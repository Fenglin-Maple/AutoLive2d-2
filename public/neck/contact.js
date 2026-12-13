import { frame, parts, smooth, clamp } from '../v10/rig.js'
import { uniformBox, uniformUV } from '../v10/torso.js'

const face = parts.find((p) => p.id === 'face')
// Neck edges measured at the base of the head and down to the collar
// in body.png. The two sides of the painted neckline are not identical.
const outline = [
  [18, 659, 789],
  [50, 660, 788],
  [75, 660, 788],
  [95, 660, 789],
  [108, 658, 790],
  [116, 657, 792],
  [123, 655, 793],
  [132, 652, 796],
  [138, 649, 800],
  [144, 645, 803],
  [152, 639, 810],
  [158, 632, 816],
  [164, 624, 824],
  [174, 607, 841],
]
export const standard = { line: 1, color: 1, span: 0.96, shade: 0.49 }
const [ox, oy, w, h] = uniformBox
const [, , tw, th] = uniformUV
const columns = 128
export const stride = 6
export const stripSize = (columns + 1) * 2 * stride
export function exposure(pose, rig) {
  const turn = smooth(0.08, 0.9, Math.abs(pose.x * rig.turn))
  const up = smooth(0.1, 0.91, -pose.y * rig.tilt)
  return turn * up
}

function neckBank(body, side) {
  const path = outline.map((row) => body(ox + (row[side] * w) / tw, oy + (row[0] * h) / th))
  return (y) => {
    if (y <= path[0][1]) return path[0][0]
    for (let i = 1; i < path.length; i++) {
      const [x1, y1] = path[i]
      if (y > y1) continue
      const [x0, y0] = path[i - 1]
      return x0 + ((x1 - x0) * (y - y0)) / (y1 - y0)
    }
    return path.at(-1)[0]
  }
}
// Intersect the *rolled* contour with a vertical line. The bottom edge
// of the mesh really is a segment between the two banks.
function lowerEdge(at) {
  const path = []
  for (let j = 0; j <= face.m; j++) path.push(at(0, j / face.m))
  for (let i = 1; i < face.n; i++) path.push(at(i / face.n, 1))
  for (let j = face.m; j >= 0; j--) path.push(at(1, j / face.m))
  const seg = []
  for (let i = 1; i < path.length; i++) {
    const [x, y] = path[i - 1],
      [xx, yy] = path[i]
    if (Math.abs(x - xx) < 1e-6) continue
    seg.push({ lo: Math.min(x, xx), hi: Math.max(x, xx), x, y, slope: (yy - y) / (xx - x) })
  }
  return (x) => {
    let edge = -Infinity
    for (const s of seg) if (s.lo <= x && x <= s.hi) edge = Math.max(edge, s.y + s.slope * (x - s.x))
    return edge
  }
}
export function junction(pose, rig) {
  const scene = frame(pose, rig)
  const edge = lowerEdge(scene(face))
  const left = neckBank(scene.torso.body, 1),
    right = neckBank(scene.torso.body, 2)
  const middle = scene.torso.body(0, 760)[0]
  const weight = exposure(pose, rig)
  return { edge, left, right, middle, weight }
}
// Pairs of vertices trace a narrow strip above and below the join.
// Distances are in model units, independent of preview size. All samples
// on the neck are inset from the hair and the painted outline.
export function contactStrip(zone, span, vertices = new Float32Array(stripSize)) {
  const { edge, left, right, middle } = zone
  const amount = clamp(span, 0.5, 1.35)
  const above = 23 * amount,
    below = 54 * amount
  let i = 0
  for (let j = 0; j <= columns; j++) {
    const x = middle + 200 * (j / columns - 0.5)
    const seam = edge(x)
    if (!Number.isFinite(seam)) return null
    const l = left(seam),
      r = right(seam)
    const margin = Math.min(x - l, r - x)
    const slope = (edge(x + 1) - edge(x - 1)) * 0.5
    if (!Number.isFinite(slope)) return null
    const safeX = clamp(x, left(seam + below) + 10, right(seam + below) - 10)
    for (const dy of [-above, below]) {
      vertices[i++] = x
      vertices[i++] = seam + dy
      vertices[i++] = dy
      vertices[i++] = margin
      vertices[i++] = safeX - x
      vertices[i++] = Math.min(1.75, Math.hypot(1, slope))
    }
  }
  return { vertices, above, below, weight: zone.weight }
}
