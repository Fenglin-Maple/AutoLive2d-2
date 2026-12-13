import { atlasProjector } from './temple-curve-view.js'
import { frame, newRig, rest, smooth, mix } from './rig.js'

export const whorlStops = [
  ['正面', 0, 'front'],
  ['左转', 1.16, 'left'],
  ['右转', 2.98, 'right'],
  ['低头', 4.1, 'down'],
  ['左下', 5.12, 'diagonal'],
  ['右下', 6.46, 'rightdown'],
  ['抬头', 7.46, 'up'],
]
export const sheetStops = [...whorlStops.slice(1), whorlStops[0]]
const path = [
  [0, 0, 0],
  [0.18, 0, 0],
  [1.05, -1, 0],
  [1.29, -1, 0],
  [2.84, 1, 0],
  [3.11, 1, 0],
  [4, 0, 1],
  [4.2, 0, 1],
  [5, -1, 1],
  [5.24, -1, 1],
  [6.35, 1, 1],
  [6.56, 1, 1],
  [7.34, 0, -1],
  [7.54, 0, -1],
  [8, 0, 0],
]
export function whorlPose(time) {
  const t = ((time % 8) + 8) % 8,
    j = path.findIndex((q) => q[0] > t)
  const p = path[j - 1],
    q = path[j],
    k = smooth(p[0], q[0], t)
  return { ...rest(), x: mix(p[1], q[1], k), y: mix(p[2], q[2], k) }
}
export function hairPreset(id) {
  const k = Number(id === 'K')
  const j = Number(id === 'J' || k)
  const independent = id === 'I' || j === 1
  const h = Number(id === 'H' || independent)
  const g = id === 'G' ? 1 : h
  const f = id === 'F' || g === 1
  return {
    rootArc: 1,
    templeWrap: 1,
    templeDetails: true,
    templeCurve: id === 'C' ? 0 : 1,
    templeFall: id === 'C' ? 0 : 1,
    partingDepth: id === 'E' || f ? 1 : 0,
    templeWidth: f ? 1 : 0,
    templeDepth: f ? 1 : 0,
    bowGap: g,
    rootLay: g,
    farEye: g,
    templeFill: h,
    orbitSupport: h,
    sideGravity: h,
    crestFree: independent,
    crestStand: j,
    templeGuard: j,
    bangSwing: k,
    fineSwing: k,
    earSwing: k,
  }
}
export function whorlRig(id) {
  return { ...newRig(), ...hairPreset(id) }
}
export function whorlCamera(p, mode, w, h) {
  const close = mode === 'close',
    face = mode === 'head'
  const scale = close ? Math.min(w / 564, h / 437) : Math.min(w, h) / (face ? 905 : 1440)
  return {
    scale,
    x: w * 0.5 - scale * (close ? 35 : 16) * p.x,
    y: close ? h * 0.15 - scale * 56 * Math.max(0, p.y) : h * 0.5 - scale * (face ? 398 + 42 * p.y : 675),
  }
}
// Center of the parting in the existing fringe atlas, rear notch to
// the opening over the forehead. Interpolate the actual triangles.
export const seamPath = [
  [643, 59],
  [644, 75],
  [642, 91],
  [641, 110],
  [640, 128],
  [638, 146],
  [635, 164],
  [634, 178],
  [632, 193],
]
export function partingPoints(p, rig) {
  const point = atlasProjector(frame(p, rig))
  return seamPath.map(([x, y]) => point('cap', x, y))
}
export function drawParting(ctx, points, origin, old) {
  ctx.save()
  const { x, y, scale } = origin
  ctx.translate(x, y)
  ctx.scale(scale, scale)
  const color = old ? '#d15a2a' : '#154bc9'
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.beginPath()
  for (const p of points) ctx.lineTo(...p)
  ctx.lineWidth = 6 / scale
  ctx.strokeStyle = '#ffffffcf'
  ctx.stroke()
  ctx.lineWidth = 3.4 / scale
  ctx.strokeStyle = color
  if (old) ctx.setLineDash([9 / scale, 6 / scale])
  ctx.stroke()
  ctx.setLineDash([])
  for (const [i, pt] of [points[0], points.at(-1)].entries()) {
    ctx.beginPath()
    if (i) ctx.arc(...pt, 6 / scale, 0, Math.PI * 2)
    else ctx.rect(pt[0] - 6 / scale, pt[1] - 6 / scale, 12 / scale, 12 / scale)
    ctx.fillStyle = color
    ctx.fill()
    ctx.strokeStyle = '#fff'
    ctx.lineWidth = 2 / scale
    ctx.stroke()
  }
  ctx.restore()
}
