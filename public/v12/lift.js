import { rest, smooth, mix } from './rig.js'
import { Motion, bakeSweep } from './motion.js'

export const liftStops = [
  ['正抬头', 1.32],
  ['左上', 2.62],
  ['经过正中', 3.84],
  ['右上', 5.06],
  ['仰头说话', 6.48],
  ['回正', 7.91],
]
const path = [
  [0, 0, 0, 0],
  [0.26, 0, 0, 0],
  [1.04, 0, -1, 0],
  [1.55, 0, -1, 0],
  [2.42, -1, -1, 0],
  [2.8, -1, -1, 0],
  [3.84, 0, -1, 0],
  [4.86, 1, -1, 0],
  [5.25, 1, -1, 0],
  [6.06, 0, -1, 0.09],
  [6.42, 0, -1, 0],
  [6.92, 0, -1, 0],
  [7.75, 0, 0, 0],
  [8, 0, 0, 0],
]
export function liftPose(time) {
  const t = ((time % 8) + 8) % 8,
    i = path.findIndex((row) => row[0] > t)
  const a = path[i - 1],
    b = path[i],
    f = smooth(a[0], b[0], t)
  const [x, y, z] = [1, 2, 3].map((j) => mix(a[j], b[j], f))
  const pulse = (a, b, c, d) => smooth(a, b, t) * smooth(d, c, t)
  const mouth = 0.44 * pulse(5.8, 6.06, 6.15, 6.32) + 0.84 * pulse(6.28, 6.45, 6.61, 6.85)
  const open = 1 - pulse(0.35, 0.42, 0.45, 0.58) - pulse(7.05, 7.13, 7.16, 7.29)
  return {
    ...rest(),
    x,
    y,
    z,
    l: open,
    r: open,
    gx: -0.24 * x,
    gy: -0.12 * y,
    mouth,
    smile: 0.24 + 0.43 * pulse(5.46, 6.17, 6.8, 7.6),
  }
}
export function bakeLift(idle = false) {
  const run = bakeSweep(Motion, 120, false, idle, liftPose)
  return (t) => {
    const { x, y, z } = liftPose(t)
    return { ...run(t), x, y, z }
  }
}
