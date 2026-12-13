import { rest, smooth, mix, frame, parts } from './rig.js'
import { bakeSweep, Motion } from './motion.js'
import { unrollPoint } from './temple-curve.js'

// Stops include a held diagonal turn, reversal, tilt each way and release.
const track = [
  [0, 0, 0, 0],
  [0.25, 0, 0, 0],
  [0.92, 0.64, 0.91, -0.08],
  [1.36, 1, 1, 0.05],
  [1.68, 1, 1, 0.05],
  [2.36, -1, 0.96, -0.16],
  [2.73, -1, 0.96, -0.16],
  [3.51, -0.2, -0.27, 0.09],
  [4.15, 0.18, 0.06, 0.81],
  [4.53, 0.18, 0.06, 0.81],
  [5.03, -0.24, 0.05, -0.85],
  [5.48, -0.24, 0.05, -0.85],
  [6.1, 0.72, 0.9, 0.15],
  [6.38, 0.72, 0.9, 0.15],
  [7.18, 0, 0, 0],
  [8, 0, 0, 0],
]
export function gravityTarget(seconds) {
  const t = ((seconds % 8) + 8) % 8,
    i = track.findIndex((p) => p[0] > t)
  const a = track[i - 1],
    b = track[i],
    k = smooth(a[0], b[0], t)
  return { ...rest(), x: mix(a[1], b[1], k), y: mix(a[2], b[2], k), z: mix(a[3], b[3], k) }
}
export const bakeGravity = (rate = 120) => bakeSweep(Motion, rate, false, false, gravityTarget)

const eyes = parts.filter((p) => p.role === 'eye')
// Trace the same painted sclera point on both sides. Use the rendered
// triangles, including the artist's cage, and compare in the unrolled frame.
export function templeReading(p, rig) {
  const model = frame(p, rig),
    s = p.x < 0 ? -1 : 1
  const part = eyes.find((e) => e.side === s),
    at = model(part)
  const { n, m } = part
  const u = (s < 0 ? 0.034 : 0.966) * n,
    v = 0.47 * m
  const i = Math.floor(u),
    j = Math.floor(v),
    a = u - i,
    b = v - j
  const left = at((i + 1) / n, j / m),
    right = at(i / n, (j + 1) / m)
  const point =
    a + b <= 1
      ? at(i / n, j / m).map((q, k) => q * (1 - a - b) + a * left[k] + b * right[k])
      : at((i + 1) / n, (j + 1) / m).map((q, k) => q * (a + b - 1) + (1 - b) * left[k] + (1 - a) * right[k])
  const [x, y] = unrollPoint(model.head, point)
  const rim = model.head.rim(s, y)
  return { point, edge: model.head.world(rim, y), gap: s * (rim - x) }
}
export function markTemple(c, r, origin, old) {
  c.save()
  c.translate(origin.x, origin.y)
  c.scale(origin.scale, origin.scale)
  c.lineCap = 'round'
  c.beginPath()
  c.moveTo(...r.point)
  c.lineTo(...r.edge)
  c.strokeStyle = '#fff'
  c.lineWidth = 5 / origin.scale
  c.stroke()
  c.strokeStyle = old ? '#d56019' : '#184ee2'
  c.lineWidth = 2.6 / origin.scale
  c.stroke()
  for (const [i, pt] of [r.point, r.edge].entries()) {
    c.beginPath()
    c.moveTo(pt[0], pt[1] - (i ? 2 : 9) / origin.scale)
    c.lineTo(pt[0], pt[1] + (i ? 9 : 2) / origin.scale)
    c.stroke()
  }
  c.restore()
}
