import { frame, parts } from './rig.js'
import { traceLock } from './temple-curve.js'

const byId = Object.fromEntries(parts.map((p) => [p.id, p]))
// Interpolate the two actual triangles in a painted grid cell, including
// any user cage offsets already applied by frame().
export function atlasProjector(scene) {
  const cache = {}
  return (id, x, y) => {
    const part = byId[id],
      at = (cache[id] ??= scene(part))
    const [l, t, r, b] = part.uv
    const u = (x - l) / (r - l),
      v = (y - t) / (b - t)
    const i = Math.floor(u * part.n),
      j = Math.floor(v * part.m)
    const k = u * part.n - i,
      h = v * part.m - j
    const a = at((i + 1) / part.n, j / part.m),
      b1 = at(i / part.n, (j + 1) / part.m)
    if (k + h <= 1) return at(i / part.n, j / part.m).map((q, d) => q * (1 - k - h) + k * a[d] + h * b1[d])
    return at((i + 1) / part.n, (j + 1) / part.m).map(
      (q, d) => q * (k + h - 1) + (1 - h) * a[d] + (1 - k) * b1[d],
    )
  }
}
export function templeLines(p, rig) {
  const scene = frame(p, rig)
  const point = atlasProjector(scene)
  return [-1, 1].map((side) => {
    const key = side < 0 ? 'wingL' : 'wingR'
    const guide = traceLock(point, side)
    const tips =
      side < 0
        ? [
            [350, 1040],
            [375, 1155],
          ]
        : [
            [911, 1040],
            [887, 1155],
          ]
    const jaw = scene(byId.face)
    const cheek = Array.from({ length: 22 }, (_, i) => jaw(side < 0 ? 0 : 1, (44 + i) / 80))
    return { guide, tips: tips.map(([x, y]) => point(key, x, y)), cheek }
  })
}
export function paintGuides(c, lines, origin, i, trace, markers) {
  c.save()
  c.translate(origin.x, origin.y)
  c.scale(origin.scale, origin.scale)
  const color = i ? '#194fd4' : '#c96022'
  const line = (points, ink, dashed = false) => {
    c.beginPath()
    for (const q of points) c.lineTo(...q)
    c.setLineDash(dashed ? [6 / origin.scale, 6 / origin.scale] : [])
    c.lineWidth = 3 / origin.scale
    c.strokeStyle = ink
    c.stroke()
  }
  for (const { guide, cheek, tips } of lines) {
    if (trace) line(guide, color)
    if (markers) {
      line(cheek, '#6751ab', true)
      for (const tip of tips) {
        c.beginPath()
        c.arc(...tip, 6 / origin.scale, 0, Math.PI * 2)
        c.fillStyle = color
        c.fill()
        c.setLineDash([])
        c.lineWidth = 1.8 / origin.scale
        c.strokeStyle = '#fff'
        c.stroke()
      }
    }
  }
  c.restore()
}
// Maximum inward distance to a chord between two other sampled points.
// The sign comes from the side of the head, so a rigid roll cancels out.
export function reverseBend(points, side) {
  let worst = 0
  for (let i = 0; i < points.length - 2; i++)
    for (let j = i + 2; j < points.length; j++) {
      const [x, y] = points[i],
        dx = points[j][0] - x,
        dy = points[j][1] - y
      const len = Math.hypot(dx, dy)
      if (len < 1e-5) continue
      for (let k = i + 1; k < j; k++) {
        const [u, v] = points[k]
        worst = Math.max(worst, (side * ((v - y) * dx - (u - x) * dy)) / len)
      }
    }
  return worst
}
