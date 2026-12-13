import { rest, smooth, mix } from './rig.js'
import { Motion, bakeSweep } from './motion.js'
export const keyTimes = {
  corners: [
    ['左上', 1.12],
    ['右上', 2.4],
    ['右下', 3.66],
    ['正低头', 4.85],
    ['左下', 6.04],
    ['回正', 7.62],
  ],
  torso: [
    ['呼气', 0.12],
    ['吸气', 1.62],
    ['左转', 3.08],
    ['换向', 3.72],
    ['回弹', 4.07],
    ['侧倾', 5.46],
    ['急停', 6.18],
  ],
  sweep: [
    ['左上', 1.81],
    ['左下', 2.61],
    ['右下', 3.74],
    ['低头', 4.81],
    ['抬头', 5.88],
  ],
}
const corners = [
  [0, 0, 0, 0],
  [0.86, -1, -1, 0],
  [1.24, -1, -1, 0],
  [2.1, 1, -1, 0],
  [2.54, 1, -1, 0],
  [3.36, 1, 1, 0],
  [3.81, 1, 1, 0],
  [4.54, 0, 1, 0],
  [5, 0, 1, 0],
  [5.74, -1, 1, 0],
  [6.2, -1, 1, 0],
  [6.87, -0.94, 0.03, -0.11],
  [7.58, 0, 0, 0],
  [8, 0, 0, 0],
]
const torso = [
  [0, 0, 0, 0],
  [2.03, 0, 0, 0],
  [2.86, -0.98, 0.14, -0.25],
  [3.14, -0.98, 0.14, -0.25],
  [3.66, 0.99, -0.13, 0.21],
  [4.37, 0.99, -0.13, 0.21],
  [5.27, 0.13, 0.36, 0.88],
  [5.61, 0.13, 0.36, 0.88],
  [6.09, -0.5, -0.04, -0.86],
  [6.44, -0.5, -0.04, -0.86],
  [7.36, 0, 0, 0],
  [8, 0, 0, 0],
]
function sample(track, seconds) {
  const t = ((seconds % 8) + 8) % 8
  const i = track.findIndex((row) => row[0] > t)
  const a = track[i - 1],
    b = track[i],
    k = smooth(a[0], b[0], t)
  const p = rest()
  ;['x', 'y', 'z'].forEach((key, j) => (p[key] = mix(a[j + 1], b[j + 1], k)))
  p.gx = -0.25 * p.x
  p.gy = -0.14 * p.y
  if (track === torso) {
    const cue = (a, b, c, d) => smooth(a, b, t) * smooth(d, c, t)
    p.l = p.r = 1 - cue(1.79, 1.85, 1.91, 2.03) - cue(3.2, 3.26, 3.31, 3.44) - cue(5.71, 5.78, 5.82, 5.97)
    p.smile += 0.69 * cue(4.26, 5.14, 6.42, 7.34)
    p.mouth = 0.42 * cue(4.72, 5.24, 5.56, 6.02)
    p.brow = 0.26 * cue(3.12, 3.64, 3.94, 4.68)
  }
  return p
}
export const cornerTurn = (t) => sample(corners, t)
export const chestTurn = (t) => sample(torso, t)
export const bakeTorso = (idle = true, rate = 120) => bakeSweep(Motion, rate, false, idle, chestTurn)
export const bakeCorners = () => {
  const motion = bakeSweep(Motion, 120, false, false, cornerTurn)
  // Snap the camera controls to the authored path. This gives exact ±1
  // corners even while cloth and hair still have a fraction of lag.
  return (t) => ({ ...motion(t), ...axes(cornerTurn(t)) })
}
function axes({ x, y, z }) {
  return { x, y, z }
}
