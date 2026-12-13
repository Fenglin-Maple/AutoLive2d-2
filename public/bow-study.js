import { rest, mix, smooth } from './rig.js'
export const bowStops = [
  ['正面', 0, 'front', 0, 0],
  ['左转', 0.82, 'left', -1, 0],
  ['左下', 1.65, 'leftdown', -1, 1],
  ['左斜下', 2.51, 'leftmid', -0.62, 0.91],
  ['低头', 3.48, 'down', 0, 1],
  ['右斜下', 4.45, 'rightmid', 0.62, 0.91],
  ['右下', 5.31, 'rightdown', 1, 1],
  ['右转', 6.2, 'right', 1, 0],
  ['抬头', 7.18, 'up', 0, -1],
]
export const bowSheetStops = [2, 6, 3, 5, 4, 1, 7, 8, 0].map((i) => bowStops[i])
const sequence = [...bowStops, ['', 8, '', 0, 0]]
export function bowPose(time) {
  const t = ((time % 8) + 8) % 8,
    j = sequence.findIndex((q) => q[1] > t)
  const p = sequence[j - 1],
    q = sequence[j],
    k = smooth(p[1] + 0.1, q[1] - 0.1, t)
  return { ...rest(), x: mix(p[3], q[3], k), y: mix(p[4], q[4], k) }
}
export function bowCamera(p, mode, w, h) {
  const top = mode === 'root',
    close = mode === 'eye'
  const scale = Math.min(w, h) / (top ? 523 : close ? 372 : mode === 'body' ? 1380 : 859)
  const cx = close ? p.x * 198 : top ? -69 * p.x : 18 * p.x
  const cy = close ? 519 + 65 * p.y : top ? 190 + 69 * p.y : mode === 'body' ? 651 : 392 + 57 * p.y
  return { scale, x: w / 2 - scale * cx, y: h / 2 - scale * cy }
}
