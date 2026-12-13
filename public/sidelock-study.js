import { frame, rest, mix, smooth } from './rig.js'
import { atlasProjector } from './temple-curve-view.js'
import { traceLock, outerTrace } from './temple-curve.js'

export const lockStops = [
  ['正面', 0, 'front', 0, 0],
  ['左转', 1, 'left', -1, 0],
  ['左上', 1.86, 'leftup', -1, -1],
  ['左下', 3.09, 'leftdown', -1, 1],
  ['右转', 4.87, 'right', 1, 0],
  ['右上', 5.78, 'rightup', 1, -1],
  ['右下', 7.01, 'rightdown', 1, 1],
]
export const lockSheetStops = [1, 4, 3, 6, 2, 5, 0].map((i) => lockStops[i])
const cycle = [...lockStops, lockStops[0].map((v, i) => (i === 1 ? 8 : v))]
export function lockPose(time) {
  const t = ((time % 8) + 8) % 8
  const j = cycle.findIndex((q) => q[1] > t)
  const p = cycle[j - 1],
    q = cycle[j],
    k = smooth(p[1] + 0.1, q[1] - 0.1, t)
  return { ...rest(), x: mix(p[3], q[3], k), y: mix(p[4], q[4], k), smile: 0.24 }
}
export function lockCamera(p, shot, w, h) {
  const head = shot === 'head',
    detail = shot === 'close'
  const scale = Math.min(w, h) / (detail ? 670 : head ? 866 : 1380)
  const focus = detail ? -137 : 18
  return {
    scale,
    x: w * 0.5 - scale * focus * p.x,
    y: h * 0.5 - scale * ((detail ? 394 : head ? 396 : 639) + (detail ? 84 : head ? 50 : 0) * p.y),
  }
}
export function lockBanks(p, rig) {
  const get = frame(p, rig)
  const point = atlasProjector(get)
  return [-1, 1].map((side) => {
    const inner = traceLock(point, side),
      outer = traceLock(point, side, outerTrace)
    return {
      inner,
      outer,
      widths: inner.map(([x, y], i) => {
        const dx = outer[i][0] - x,
          dy = outer[i][1] - y
        return side * (get.head.c * dx + get.head.s * dy)
      }),
    }
  })
}
export function drawLocks(c, banks, origin, old) {
  c.save()
  const { x, y, scale } = origin
  c.translate(x, y)
  c.scale(scale, scale)
  const color = old ? '#c46429' : '#164fcf'
  c.lineCap = 'round'
  c.lineJoin = 'round'
  for (const { inner, outer } of banks) {
    c.beginPath()
    for (const point of inner) c.lineTo(...point)
    for (const point of outer.slice().reverse()) c.lineTo(...point)
    c.closePath()
    c.fillStyle = color + '20'
    c.fill()
    for (const j of [2, 6, 10, 14, 17]) {
      c.moveTo(...inner[j])
      c.lineTo(...outer[j])
    }
    c.lineWidth = 4.8 / scale
    c.strokeStyle = '#ffffffda'
    c.stroke()
    c.lineWidth = 2.25 / scale
    c.strokeStyle = color
    c.stroke()
  }
  c.restore()
}
