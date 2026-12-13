import { rest, smooth, mix, frame, parts } from './rig.js'

// The marked screenshot has no saved rig metadata. These angles reproduce
// its principal landmarks with the stock V13 rig, not a camera measurement.
export const referencePose = { x: -0.9, y: 0.075, z: 0.012 }
export const checkpoints = [
  ['正面', 0],
  ['截图方向', 1.28],
  ['左上', 2.38],
  ['左下', 3.28],
  ['反向', 4.97],
  ['右上', 6.02],
  ['右下', 6.96],
]
const { x, y, z } = referencePose
const stops = [
  [0, 0, 0, 0],
  [0.2, 0, 0, 0],
  [1.08, x, y, z],
  [1.48, x, y, z],
  [2.28, -1, -1, 0],
  [2.47, -1, -1, 0],
  [3.18, -1, 1, 0],
  [3.38, -1, 1, 0],
  [4, 0, 0, 0],
  [4.85, -x, y, -z],
  [5.12, -x, y, -z],
  [5.94, 1, -1, 0],
  [6.11, 1, -1, 0],
  [6.85, 1, 1, 0],
  [7.05, 1, 1, 0],
  [7.92, 0, 0, 0],
  [8, 0, 0, 0],
]
export function rootPose(time) {
  const t = ((time % 8) + 8) % 8,
    index = stops.findIndex((p) => p[0] > t)
  const p = stops[index - 1],
    q = stops[index],
    alpha = smooth(p[0], q[0], t)
  const [x, y, z] = [1, 2, 3].map((k) => mix(p[k], q[k], alpha))
  return { ...rest(), x, y, z, smile: 0.24 }
}
export function rootCamera(p, shot, w, h) {
  const close = shot === 'detail',
    face = shot === 'head'
  const span = close ? 654 : face ? 918 : 1280
  const scale = Math.min(w, h) / span
  const center = close ? 273 : face ? 402 : 574
  return {
    scale,
    x: w / 2 - scale * p.x * (close ? 57 : 26),
    y: h / 2 - scale * (center + (close ? 81 : 62) * p.y),
  }
}
// The arc follows the central dark seam on the root cap, before the lock tips.
const cap = parts.find((q) => q.id === 'cap')
export const arcAtlas = [
  [344, 382],
  [367, 350],
  [388, 320],
  [412, 290],
  [439, 260],
  [472, 230],
  [507, 205],
  [550, 181],
  [587, 175],
  [632, 193],
  [678, 175],
  [708, 181],
  [749, 205],
  [783, 230],
  [816, 260],
  [841, 290],
  [865, 320],
  [885, 350],
  [906, 382],
]
export function rootLandmarks(p, rig) {
  const scene = frame(p, rig),
    at = scene(cap)
  // Interpolate the same triangles as indexGrid, including the artist's
  // offsets. These are material points, independent of highlight intensity.
  const project = ([u, v]) => {
    const i = (u * cap.n) / 1254,
      j = (v * cap.m) / 446
    const left = Math.floor(i),
      top = Math.floor(j)
    const a = i - left,
      b = j - top
    const p = at((left + 1) / cap.n, top / cap.m)
    const q = at(left / cap.n, (top + 1) / cap.m)
    if (a + b <= 1) {
      const r = at(left / cap.n, top / cap.m)
      return r.map((x, k) => x * (1 - a - b) + p[k] * a + q[k] * b)
    }
    const r = at((left + 1) / cap.n, (top + 1) / cap.m)
    return r.map((x, k) => x * (a + b - 1) + p[k] * (1 - b) + q[k] * (1 - a))
  }
  const arc = arcAtlas.map(project)
  const top = project([643, 59])
  return { arc, top, part: arc[9], tip: scene(parts.find((q) => q.id === 'center'))(0.87, 0.99) }
}
