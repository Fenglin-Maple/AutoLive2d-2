import { rest, smooth, mix } from './rig.js'
import { Motion, bakeSweep } from './motion.js'
export const checks = {
  profile: [
    ['左转', 0.92],
    ['左上', 1.94],
    ['抬头', 3.08],
    ['右上', 4.22],
    ['右转', 5.28],
    ['右下', 6.13],
    ['左下', 7.11],
  ],
  dialogue: [
    ['开口', 0.89],
    ['圆唇', 1.59],
    ['闭唇', 2.23],
    ['侧笑', 3.53],
    ['笑眼', 5.22],
    ['收笑', 5.98],
    ['再开口', 6.87],
  ],
  sweep: [
    ['左上', 1.81],
    ['左下', 2.61],
    ['右下', 3.74],
    ['低头', 4.81],
    ['抬头', 5.88],
  ],
}
const sideArc = [
  [0, 0, 0, 0],
  [0.68, -1, 0, 0],
  [1.02, -1, 0, 0],
  [1.74, -1, -1, 0],
  [2.13, -1, -1, 0],
  [2.91, 0, -1, 0],
  [3.16, 0, -1, 0],
  [4, 1, -1, 0],
  [4.37, 1, -1, 0],
  [5.04, 1, 0, 0],
  [5.38, 1, 0, 0],
  [5.98, 1, 1, 0],
  [6.27, 1, 1, 0],
  [6.98, -1, 1, 0],
  [7.18, -1, 1, 0],
  [8, 0, 0, 0],
]
const head = [
  [0, 0, 0, 0],
  [0.43, -0.03, 0.05, 0.03],
  [1.13, -0.23, -0.14, -0.08],
  [1.73, -0.36, -0.09, -0.11],
  [2.26, -0.26, 0.16, -0.14],
  [2.67, -0.15, 0.07, -0.09],
  [3.5, 0.55, -0.21, 0.21],
  [4.11, 0.58, -0.12, 0.19],
  [4.52, 0.33, 0.06, 0.06],
  [5.06, 0.13, 0.27, -0.16],
  [5.4, 0.08, 0.08, -0.21],
  [5.82, 0.01, 0.04, -0.12],
  [6.42, -0.05, 0.02, -0.09],
  [6.94, -0.33, -0.08, 0.13],
  [7.52, -0.14, 0.11, 0.06],
  [8, 0, 0, 0],
]
// Separate controls for mouth opening, rounding, stretching and seal.
// There is deliberately no brow or cheek track. All secondary expression
// comes from the same causal response used by the camera and sliders.
const lips = [
  [0, 0, 0, 0, 0],
  [0.44, 0, 0, 0, 0],
  [0.56, 0.13, 0, 0.1, 1],
  [0.71, 0.56, 0.06, 0.34, 0],
  [0.88, 0.77, 0.02, 0.25, 0],
  [1.04, 0.13, 0, 0.57, 0],
  [1.18, 0.49, 0.05, 0.74, 0],
  [1.29, 0.08, 0.22, 0.08, 0],
  [1.55, 0.55, 0.95, 0, 0],
  [1.69, 0.46, 0.88, 0, 0],
  [1.8, 0.11, 0.28, 0, 0],
  [1.95, 0.61, 0.12, 0.38, 0],
  [2.07, 0.4, 0, 0.7, 0],
  [2.16, 0.16, 0.05, 0.08, 1],
  [2.34, 0.11, 0, 0, 1],
  [2.5, 0, 0, 0, 0],
  [2.83, 0.07, 0, 0, 0],
  [2.98, 0.59, 0.16, 0.43, 0],
  [3.09, 0.3, 0, 0.7, 0],
  [3.21, 0.04, 0, 0.64, 0],
  [3.39, 0.67, 0, 0.76, 0],
  [3.63, 0.38, 0, 0.61, 0],
  [3.89, 0, 0, 0.32, 0],
  [4.24, 0, 0, 0.12, 0],
  [4.51, 0.3, 0, 0.35, 0],
  [4.77, 0.81, 0.05, 0.08, 0],
  [4.95, 0.4, 0, 0.23, 0],
  [5.16, 0.96, 0, 0.04, 0],
  [5.34, 0.74, 0, 0, 0],
  [5.58, 0.41, 0, 0.15, 0],
  [5.79, 0, 0, 0.1, 0],
  [6.37, 0, 0, 0, 0],
  [6.47, 0.15, 0.1, 0, 1],
  [6.63, 0.36, 0.9, 0, 0],
  [6.71, 0.22, 0.08, 0.22, 0],
  [6.84, 0.71, 0, 0.48, 0],
  [7.02, 0.18, 0.03, 0.74, 0],
  [7.2, 0.52, 0.06, 0.42, 0],
  [7.48, 0, 0, 0.06, 0],
  [8, 0, 0, 0, 0],
]
function values(rows, t) {
  const i = rows.findIndex((a) => a[0] > t),
    a = rows[i - 1],
    b = rows[i]
  const k = smooth(a[0], b[0], t)
  return a.slice(1).map((v, j) => mix(v, b[j + 1], k))
}
const clock = (s) => ((s % 8) + 8) % 8
export function profileTurn(seconds) {
  const [x, y, z] = values(sideArc, clock(seconds))
  return { ...rest(), x, y, z, gx: -0.24 * x, gy: -0.12 * y }
}
export function dialogue(seconds) {
  const t = clock(seconds),
    [x, y, z] = values(head, t)
  const [mouth, round, spread, press] = values(lips, t)
  const cue = (a, b, c, d) => smooth(a, b, t) * smooth(d, c, t)
  const small = cue(0.54, 1.1, 1.85, 2.56)
  const half = cue(2.47, 3.29, 4.04, 4.94),
    laugh = cue(4.01, 4.92, 5.47, 6.05)
  const smile = 0.24 + 0.19 * small + 0.52 * half + 0.75 * laugh + 0.32 * cue(6.47, 7.09, 7.46, 7.99)
  const corner = 0.7 * cue(2.8, 3.33, 3.6, 4.19)
  const blink = cue(0.27, 0.344, 0.373, 0.51) + cue(2.44, 2.506, 2.55, 2.69) + cue(6.19, 6.26, 6.3, 6.44)
  const open = 1 - blink - cue(4.77, 5.02, 5.39, 5.68)
  const gx =
    -0.42 * cue(0.15, 0.28, 0.84, 1.56) +
    0.56 * cue(2.34, 2.51, 2.88, 3.95) -
    0.29 * cue(6.08, 6.3, 6.56, 7.22)
  return {
    ...rest(),
    x,
    y,
    z,
    mouth,
    spread,
    round,
    press,
    smile,
    corner,
    l: open,
    r: open,
    gx,
    gy: 0.14 * small - 0.25 * half,
    tongue: 0.27 * mouth,
  }
}
export function bakeProfile() {
  const pose = bakeSweep(Motion, 120, false, false, profileTurn)
  return (t) => {
    const { x, y, z } = profileTurn(t)
    return { ...pose(t), x, y, z }
  }
}
export const bakeDialogue = (idle = true, rate = 120) => bakeSweep(Motion, rate, false, idle, dialogue)
