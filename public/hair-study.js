import { rest, smooth, mix } from './rig.js'
import { bakeHair, stops } from './sway.js'

export const hairCues = {
  turn: [
    ['正面', 0],
    ['左转', 1.25],
    ['左上', 2.38],
    ['经过正中', 3.55],
    ['右转', 4.76],
    ['右下', 5.92],
    ['右上', 6.93],
  ],
  glow: [
    ['左侧光', 0],
    ['左上光', 1],
    ['顶光', 2],
    ['右上光', 3],
    ['右侧光', 4],
    ['回左', 6.8],
  ],
  motion: stops,
}
const sweep = [
  [0, 0, 0],
  [0.18, 0, 0],
  [1.12, -1, 0],
  [1.43, -1, 0],
  [2.27, -1, -1],
  [2.52, -1, -1],
  [3.55, 0, 0],
  [4.64, 1, 0],
  [4.93, 1, 0],
  [5.81, 1, 1],
  [6, 1, 1],
  [6.86, 1, -1],
  [7.01, 1, -1],
  [7.94, 0, 0],
  [8, 0, 0],
]
// Change the view only. No springs, eyelid cues, or evolving state.
export function combPose(time) {
  const t = ((time % 8) + 8) % 8,
    i = sweep.findIndex((p) => p[0] > t)
  const p = sweep[i - 1],
    q = sweep[i],
    k = smooth(p[0], q[0], t)
  return { ...rest(), x: mix(p[1], q[1], k), y: mix(p[2], q[2], k), smile: 0.24 }
}
export function lightSweep(t) {
  const phase = (t * Math.PI) / 4
  return { lightX: -Math.cos(phase), lightY: 0.2 + 0.8 * Math.sin(phase) ** 2, relight: 1 }
}
export function hairTracks() {
  return { turn: combPose, glow: () => ({ ...rest(), x: -0.45, y: -0.14, z: 0.12 }), motion: bakeHair() }
}
export function hairCamera(mode, p, close, w, h) {
  const cloth = mode === 'motion'
  const span = cloth ? (close ? 668 : 1540) : close ? 501 : 885
  const scale = Math.min(w, h) / span
  return {
    scale,
    x: w / 2 - scale * (cloth ? 0 : p.x * (close ? 133 : 74)),
    y: h / 2 - scale * (cloth ? (close ? 1056 : 694) : (close ? 357 : 407) + p.y * 106),
  }
}
