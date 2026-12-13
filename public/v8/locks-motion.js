// Dynamic offsets on the moving head frame. +Y points down, +Z at viewer.
// Each free node carries a position and velocity in model units per second.
// Rigid skull placement is applied by drape.js; only relative motion travels
// in the flat numeric pose, so seek, recording and OBS share a single solve.
export const profiles = {
  main: { code: 'm', length: 144, drag: 9.1, pull: 76, radius: 239, depth: 83 },
  outer: { code: 'o', length: 165, drag: 7.7, pull: 45, radius: 274, depth: -14 },
  rear: { code: 'b', length: 181, drag: 6.9, pull: 31, radius: 258, depth: -156 },
}
const sides = [-1, 1]
export const channel = (group, side) => profiles[group].code + (side < 0 ? 'L' : 'R')
const indexes = [1, 2, 3, 4]
export const stillHair = Object.fromEntries(
  Object.keys(profiles).flatMap((group) =>
    sides.flatMap((side) =>
      indexes.flatMap((i) => ['x', 'z'].map((axis) => [channel(group, side) + axis + i, 0])),
    ),
  ),
)
const limit = (x, m) => m * Math.tanh(x / m)
export function rootMotion(p, side, type) {
  const r = profiles[type]
  const a = 0.64 * p.x,
    b = 0.455 * p.y,
    c = 0.385 * p.z
  const u = side * r.radius
  const dx = u * (Math.cos(a) - 1) + r.depth * Math.sin(a)
  const dz = -u * Math.sin(a) + r.depth * (Math.cos(a) - 1)
  return [
    0.78 * dx + 144 * Math.sin(c) + 0.17 * p.torsoX,
    (r.depth + dz) * Math.sin(b) * 0.55 + u * Math.sin(c) * 0.81 + p.bob,
    dz * 0.59 + 108 * Math.sin(b),
  ]
}
export class Strand {
  constructor(side, type) {
    this.side = side
    this.type = type
    this.key = channel(type, side)
    this.profile = profiles[type]
    this.nodes = Array.from({ length: 5 }, (_, i) => ({
      x: 0,
      y: i * this.profile.length,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
    }))
  }
  advance(p, dt) {
    const q = this.nodes,
      root = q[0],
      start = [root.x, root.y, root.z]
    const { length, drag, pull } = this.profile
    const target = rootMotion(p, this.side, this.type)
    const steps = Math.max(1, Math.ceil(dt * 180)),
      ds = dt / steps
    const damp = Math.exp(-drag * ds)
    for (let j = 1; ds > 0 && j <= steps; j++) {
      root.x = start[0] + ((target[0] - start[0]) * j) / steps
      root.y = start[1] + ((target[1] - start[1]) * j) / steps
      root.z = start[2] + ((target[2] - start[2]) * j) / steps
      for (let i = 1; i < 5; i++) {
        const n = q[i],
          above = q[i - 1],
          k = pull * (1.4 - i * 0.14)
        const x = n.x,
          y = n.y,
          z = n.z
        const vx = damp * n.vx + (root.x - x) * k * ds
        const vz = damp * n.vz + (root.z - z) * k * 0.83 * ds
        const vy = damp * n.vy + 11200 * ds
        const dx = x + vx * ds - above.x,
          dz = z + vz * ds - above.z
        // Limit bend on discontinuous input without allowing links to
        // reverse. Normalize the whole vector, including the depth axis.
        const dy = Math.max(length * 0.36, y + vy * ds - above.y)
        const scale = length / Math.hypot(dx, dy, dz)
        n.x = above.x + dx * scale
        n.y = above.y + dy * scale
        n.z = above.z + dz * scale
        n.vx = (n.x - x) / ds
        n.vy = (n.y - y) / ds
        n.vz = (n.z - z) / ds
      }
    }
    for (let i = 1; i <= 4; i++) {
      p[this.key + 'x' + i] = limit(q[i].x - root.x, 115)
      p[this.key + 'z' + i] = limit(q[i].z - root.z, 126)
    }
  }
}
export const createStrands = () =>
  Object.keys(profiles).flatMap((group) => sides.map((side) => new Strand(side, group)))
// Bernstein interpolation has a fixed root and stays inside the control hull.
export function driftCurve(p, side, type, gain) {
  const key = channel(type, side)
  const xs = indexes.map((i) => p[key + 'x' + i] || 0),
    zs = indexes.map((i) => p[key + 'z' + i] || 0)
  return (t) => {
    const r = 1 - t
    const value = (c) =>
      gain *
      (4 * t * r * r * r * c[0] + 6 * t * t * r * r * c[1] + 4 * t * t * t * r * c[2] + t * t * t * t * c[3])
    return [value(xs), value(zs)]
  }
}
