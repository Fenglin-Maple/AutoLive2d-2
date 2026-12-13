import { rest, smooth, mix, frame, parts } from './rig.js'
import { bakeSweep, Motion } from './motion.js'
import { whorlRig } from './whorl-study.js'
import { crestCamera } from './crest-study.js'

// One clock for J, K, scrub and export. Holds are intentional: the head
// stops before the hair. No idle oscillator or automatic blinks in this take.
const path = [
  [0, 0, 0, 0],
  [0.2, 0, 0, 0],
  [0.83, -0.76, 0.05, -0.07],
  [1.08, -0.76, 0.05, -0.07],
  [1.56, 0.87, 0.12, 0.15],
  [2.22, 0.87, 0.12, 0.15],
  [2.81, 0, 0, -0.02],
  [3.07, 0, 0, 0],
  [3.38, 0, 1, 0],
  [3.6, 0, 1, 0],
  [3.99, 0, -0.38, 0],
  [4.47, -0.14, 0, -0.88],
  [4.68, -0.14, 0, -0.88],
  [5.13, 0.15, 0.05, 0.85],
  [5.46, 0.15, 0.05, 0.85],
  [5.99, 1, 1, 0.08],
  [6.19, 1, 1, 0.08],
  [6.74, -1, 1, -0.06],
  [7.04, -1, 1, -0.06],
  [7.52, 0, 0, 0],
  [8, 0, 0, 0],
]
export function inertiaTarget(time) {
  const t = ((time % 8) + 8) % 8,
    i = path.findIndex((q) => q[0] > t)
  const a = path[i - 1],
    b = path[i],
    s = smooth(a[0], b[0], t)
  return { ...rest(), x: mix(a[1], b[1], s), y: mix(a[2], b[2], s), z: mix(a[3], b[3], s) }
}
export const bakeInertia = (rate = 120) => bakeSweep(Motion, rate, false, false, inertiaTarget)
export const inertiaStops = [
  ['急转', 1.4, 'turn'],
  ['急停', 1.63, 'stop'],
  ['回弹', 1.72, 'return'],
  ['停稳', 2.19, 'hold'],
  ['点头', 3.33, 'nod'],
  ['歪头', 5.07, 'roll'],
  ['斜低头', 6.57, 'down'],
  ['回正', 7.43, 'front'],
]
// Fixed material samples on the same mesh in both views.
const samples = [
  ['center', 0.81, 0.97],
  ['wispL', 0.25, 0.95],
  ['wispR', 0.74, 0.95],
  ['cheekLockL', 0.81, 0.95],
  ['cheekLockR', 0.16, 0.95],
].map(([id, u, v]) => [parts.find((q) => q.id === id), u, v])
export function inertiaPoints(p, rig) {
  const model = frame(p, rig)
  return samples.map(([part, u, v]) => model(part)(u, v))
}
const base = whorlRig('J')
export function inertiaCamera(p, mode, w, h) {
  if (mode === 'head') return crestCamera(p, mode, w, h)
  if (mode === 'body')
    return { x: w / 2, y: h * 0.5 - 630 * Math.min(w / 1110, h / 1400), scale: Math.min(w / 1110, h / 1400) }
  const [x, y] = inertiaPoints(p, base)[0]
  const side = mode === 'L' ? -1 : mode === 'R' ? 1 : 0
  const scale = side ? Math.min(w / 439, h / 522) : Math.min(w / 558, h / 454)
  return {
    scale,
    x: w / 2 - (side ? side * 212 + 0.42 * x : x) * scale,
    y: h / 2 - (y + (side ? 10 : -61)) * scale,
  }
}
export function drawInertia(ctx, p, rig, o) {
  const ref = inertiaPoints(p, base),
    actual = inertiaPoints(p, rig)
  ctx.save()
  ctx.translate(o.x, o.y)
  ctx.scale(o.scale, o.scale)
  const unit = 1.48 / o.scale
  for (let i = 0; i < actual.length; i++) {
    const dot = (point, r, color) => {
      ctx.beginPath()
      ctx.arc(...point, r * unit, 0, Math.PI * 2)
      ctx.fillStyle = color
      ctx.fill()
      ctx.lineWidth = 1.5 * unit
      ctx.strokeStyle = '#fff'
      ctx.stroke()
    }
    ctx.beginPath()
    ctx.moveTo(...ref[i])
    ctx.lineTo(...actual[i])
    ctx.lineWidth = 4.5 * unit
    ctx.strokeStyle = 'white'
    ctx.stroke()
    ctx.lineWidth = 2.5 * unit
    ctx.strokeStyle = '#294cc0'
    ctx.stroke()
    dot(ref[i], 6, '#df632e')
    if (Math.hypot(actual[i][0] - ref[i][0], actual[i][1] - ref[i][1]) > 0.01) dot(actual[i], 5.5, '#2750e9')
  }
  ctx.restore()
}
