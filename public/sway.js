import { rest, smooth, mix } from './rig.js'
import { bakeSweep, Motion } from './motion.js'
export const stops = [
  ['左转', 1.15],
  ['换向', 1.99],
  ['回弹', 2.35],
  ['低头', 3.85],
  ['歪头', 5.52],
  ['急停', 6.19],
]
const turns = [
  [0, 0, 0, 0],
  [0.33, 0, 0, 0],
  [1.04, -0.96, 0.07, -0.23],
  [1.45, -0.92, 0.02, -0.14],
  [2.03, 0.97, -0.12, 0.17],
  [2.55, 0.97, -0.12, 0.17],
  [3.18, 0.15, -0.49, 0.14],
  [3.8, -0.06, 0.95, 0.01],
  [4.15, -0.06, 0.95, 0.01],
  [4.69, -0.38, 0.06, -0.28],
  [5.39, -0.32, -0.1, -0.94],
  [5.61, -0.32, -0.1, -0.94],
  [6.13, 0.49, 0.08, 0.89],
  [6.47, 0.49, 0.08, 0.89],
  [7.14, 0, 0, 0],
  [8, 0, 0, 0],
]
export function hairTurn(seconds) {
  const t = ((seconds % 8) + 8) % 8,
    p = rest()
  const i = turns.findIndex((row) => row[0] > t),
    a = turns[i - 1],
    b = turns[i]
  const f = smooth(a[0], b[0], t)
  ;['x', 'y', 'z'].forEach((name, i) => (p[name] = mix(a[i + 1], b[i + 1], f)))
  const cue = (a, b, c, d) => smooth(a, b, t) * smooth(d, c, t)
  p.gx = -0.3 * p.x + 0.38 * cue(1.32, 1.45, 1.63, 2.0)
  p.gy = -0.21 * p.y
  p.l = p.r = 1 - cue(1.55, 1.61, 1.65, 1.8) - 0.28 * cue(3.42, 3.81, 4.12, 4.5) - cue(5.75, 5.82, 5.87, 6.02)
  p.smile += 0.59 * cue(4.34, 5.12, 6.1, 7.15)
  p.brow = 0.19 * cue(1.55, 2.08, 2.3, 2.87)
  p.mouth = 0.35 * cue(4.82, 5.26, 5.57, 6.02)
  return p
}
export const bakeHair = () => bakeSweep(Motion, 120, false, false, hairTurn)
