import { rest, mix, smooth } from './rig.js'
import { crestCamera } from './crest-study.js'
import { lockBanks } from './sidelock-study.js'
import { whorlRig } from './whorl-study.js'

export const archStops = [
  ['正面', 0, 'front', 0, 0, 0],
  ['低头', 0.94, 'down', 0, 1, 0],
  ['左下', 1.76, 'leftdown', -1, 1, 0],
  ['左转', 2.6, 'left', -1, 0, 0],
  ['左歪', 3.46, 'rollLeft', 0, 0, -0.86],
  ['右歪', 4.54, 'rollRight', 0, 0, 0.86],
  ['右转', 5.4, 'right', 1, 0, 0],
  ['右下', 6.24, 'rightdown', 1, 1, 0],
  ['抬头', 7.32, 'up', 0, -1, 0],
]
const track = [...archStops, ['', 8, '', 0, 0, 0]]
export function archPose(time) {
  const t = ((time % 8) + 8) % 8,
    j = track.findIndex((p) => p[1] > t),
    a = track[j - 1],
    b = track[j]
  const k = smooth(a[1] + 0.07, b[1] - 0.07, t)
  return { ...rest(), x: mix(a[3], b[3], k), y: mix(a[4], b[4], k), z: mix(a[5], b[5], k) }
}
const baseline = whorlRig('I')
export function archCamera(p, mode, w, h, solo = false) {
  if (mode === 'head' || mode === 'crest') return crestCamera(p, mode, w, h)
  const side = mode === 'L' ? 0 : 1
  const { inner, outer } = lockBanks(p, baseline)[side]
  const scale = solo ? Math.min(w / 560, h / 782) : Math.min(w / 382, h / 590)
  const middle = (k) => mix(inner[9][k], outer[9][k], 0.36)
  return { scale, x: w / 2 - scale * middle(0), y: h / 2 - scale * (middle(1) + (solo ? 66 : 19)) }
}
export const inkViews = [
  [0, 0, 0, -1],
  [0.55, 0, 0, -1],
  [1, 0, 0, -1],
  [-0.55, 0, 0, -1],
  [-1, 0, 0, -1],
  [-1, 1, 0, -1],
  [1, 1, 0, -1],
  [0, 0, 0.86, 1],
  [-1, 0, 0, 1],
  [1, 0, 0, 1],
  [-1, 1, 0, 1],
  [1, 1, 0, 1],
]
export function inkFocus(p, side) {
  const { inner, outer } = lockBanks(p, baseline)[side > 0 ? 1 : 0]
  return [0, 1].map((d) => inner[9][d] * 0.64 + outer[9][d] * 0.36)
}
