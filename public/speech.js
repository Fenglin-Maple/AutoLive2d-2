import { rest, smooth, mix } from './rig.js'
import { bakeSweep, Motion, vowels } from './motion.js'

// Independent head and articulation clocks. Adjacent poses blend through
// a rounded or sealed transition without instantaneous texture swaps.
export const stops = [
  ['张口', 1.1],
  ['展唇', 1.96],
  ['圆唇', 3.43],
  ['闭唇', 4.3],
  ['侧转', 5.25],
  ['笑口', 6.48],
]
const syllables = [
  [0, '闭'],
  [0.4, '闭'],
  [0.62, '闭', { mouth: 0.22, press: 1 }],
  [0.96, 'A'],
  [1.24, 'A'],
  [1.53, 'E'],
  [1.87, 'I'],
  [2.06, 'I'],
  [2.31, '闭', { mouth: 0.19, press: 1 }],
  [2.56, 'U'],
  [2.82, 'U'],
  [3.2, 'O'],
  [3.58, 'O'],
  [3.91, 'E', { corner: 0.48, slide: 0.34 }],
  [4.16, '闭', { mouth: 0.3, press: 1 }],
  [4.34, '闭', { mouth: 0.29, press: 1 }],
  [4.55, 'A', { smile: 0.57 }],
  [4.88, 'I', { smile: 0.77, corner: 0.32 }],
  [5.17, 'A', { slide: -0.32 }],
  [5.32, 'A', { slide: -0.28 }],
  [5.58, '闭'],
  [5.87, 'U'],
  [6.15, 'E', { smile: 0.88 }],
  [6.39, 'A', { mouth: 0.81, smile: 0.99, tongue: 0.13 }],
  [6.58, 'A', { mouth: 0.81, smile: 0.99, tongue: 0.13 }],
  [6.78, 'A', { mouth: 0.49, smile: 1 }],
  [6.99, 'A', { mouth: 0.69, smile: 0.96 }],
  [7.41, '闭', { smile: 0.72 }],
  [7.86, '闭'],
  [8, '闭'],
].map(([t, id, extra]) => [t, { ...vowels.find((v) => v[0] === id)[1], ...extra }])
const keyframes = [
  [0, 0, 0, 0],
  [0.49, -0.31, 0.05, -0.06],
  [1.12, -0.99, 0.03, -0.09],
  [1.93, -0.83, -0.29, 0.03],
  [2.84, -0.2, 0.22, 0.1],
  [3.39, 0.41, 0.15, 0.2],
  [4.21, 0.86, -0.24, 0.17],
  [5.24, 0.985, 0.14, -0.08],
  [5.91, 0.34, 0.38, -0.19],
  [6.52, -0.36, -0.22, -0.27],
  [7.23, -0.21, 0.16, -0.08],
  [7.9, 0, 0, 0],
  [8, 0, 0, 0],
]
function span(rows, t) {
  const i = rows.findIndex((r) => r[0] > t),
    a = rows[i - 1],
    b = rows[i]
  return [a, b, smooth(a[0], b[0], t)]
}
export function talk(seconds) {
  const t = ((seconds % 8) + 8) % 8,
    p = rest()
  const [[, a], [, b], f] = span(syllables, t)
  for (const name of Object.keys(a)) p[name] = mix(a[name], b[name], f)
  const [from, to, k] = span(keyframes, t)
  ;['x', 'y', 'z'].forEach((name, i) => (p[name] = mix(from[i + 1], to[i + 1], k)))
  const pulse = (a, b, c, d) => smooth(a, b, t) * smooth(d, c, t)
  p.gx = -0.27 * p.x - 0.35 * pulse(0.12, 0.26, 0.62, 0.98) + 0.38 * pulse(2.27, 2.5, 3, 3.43)
  p.gy = -0.21 * p.y + 0.18 * pulse(0.49, 0.58, 0.9, 1.46)
  p.brow =
    0.44 * pulse(0.29, 0.89, 1.18, 1.7) +
    0.31 * pulse(3, 3.4, 3.65, 4.24) +
    0.38 * pulse(5.72, 6.31, 6.67, 7.32)
  p.arch = 0.47 * pulse(1.31, 1.72, 2.22, 2.51) - 0.59 * pulse(4.28, 4.71, 5.12, 5.56)
  p.cheek = 0.34 * pulse(1.33, 1.81, 2.06, 2.35) + 0.86 * pulse(5.84, 6.27, 6.83, 7.52)
  p.l = p.r = 1 - pulse(2.12, 2.2, 2.23, 2.37) - pulse(6.15, 6.37, 6.82, 7.2)
  return p
}
export const bakeSpeech = () => bakeSweep(Motion, 120, false, true, talk)
