// Shared screen-space geometry for the original experiments and the studio.
// All texture coordinates here refer to the unmodified shirt atlas.
const clamp = (x, l, h) => Math.min(h, Math.max(l, x))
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
const columns = 128
export const stride = 6
export const stripSize = (columns + 1) * 2 * stride
function neckBank(body, side) {
  const path = outline.map((row) => body(row[side], row[0]))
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
function lowerEdge(at, face) {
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
export function locateContact(face, at, body, weight) {
  const edge = lowerEdge(at, face)
  const left = neckBank(body, 1),
    right = neckBank(body, 2)
  const middle = body(724, ((760 - 648) * 1086) / 1068)[0]
  return { edge, left, right, middle, weight }
}

export function studioContact(scene, layers, weight) {
  const { face, neck, body } = layers
  const map = (part) => {
    const [left, top, right, bottom] = part.uv
    const sample = scene(part)
    return (x, y) => sample((x - left) / (right - left), (y - top) / (bottom - top))
  }
  const upper = map(neck),
    lower = map(body)
  return locateContact(face, scene(face), (x, y) => (y < 108 ? upper : lower)(x, y), weight)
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
