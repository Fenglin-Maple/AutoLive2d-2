// Two flexible, inextensible links suspended from each temple in camera
// space. +Y is gravity, +Z points at the viewer. Units match the head.
const lengths = [139, 168],
  pull = [162, 95],
  gravity = 11400
const key = (side, i) => 'g' + (side < 0 ? 'L' : 'R') + (i + 1)
export const stillTemple = Object.fromEntries(
  [-1, 1].flatMap((s) => lengths.flatMap((_, i) => ['x', 'y', 'z'].map((k) => [key(s, i) + k, 0]))),
)
const sat = (t) => Math.min(1, Math.max(0, t))
const limit = (v, r) => r * Math.tanh(v / r)
function normalized(x, y, z, r) {
  const scale = r / Math.max(0.001, Math.hypot(x, y, z))
  return [x * scale, y * scale, z * scale]
}
// Same pitch split and order of rotations as the skull projection.
export function templeBasis(a, b, roll) {
  const yaw = 0.64 * a,
    pitch = 0.455 * b,
    r = 0.385 * roll
  const sy = Math.sin(yaw),
    cy = Math.cos(yaw),
    s = Math.sin(r),
    c = Math.cos(r)
  const s0 = Math.sin(0.58 * pitch),
    c0 = Math.cos(0.58 * pitch)
  const s1 = Math.sin(0.42 * pitch),
    c1 = Math.cos(0.42 * pitch)
  function rotate(x, y, z) {
    const h = c0 * y + s0 * z,
      d = c0 * z - s0 * y
    const u = cy * x + sy * d,
      w = cy * d - sy * x,
      v = c1 * h + s1 * w
    return [u * c - v * s, u * s + v * c, c1 * w - s1 * h]
  }
  const axis = rotate(0, 1, 0)
  // Closed-form resting position under downward acceleration and the
  // restoring force towards the original lock. Also valid for still poses.
  const rest = equilibrium(lengths, pull, axis)
  return { rotate, axis, rest }
}
function equilibrium(lengths, pull, axis) {
  return lengths.map((len, i) => normalized(axis[0], axis[1] + gravity / (pull[i] * len), axis[2], len))
}
// Both temple and shorter head guides use the same length constraint.
// Their rest directions, stiffness and damping belong to the individual lock.
export class GuidedChain {
  constructor(lengths, pull, damping) {
    this.lengths = lengths
    this.pull = pull
    this.damping = damping
  }
  equilibrium(axis) {
    return equilibrium(this.lengths, this.pull, axis)
  }
  integrate(root, axis, rest, dt, startAxis = axis) {
    const { lengths, pull, damping } = this
    if (!this.root) {
      this.root = root
      this.points = []
      let pos = root
      for (const link of rest) {
        pos = pos.map((v, k) => v + link[k])
        this.points.push({ pos, v: [0, 0, 0] })
      }
    }
    const n = Math.max(1, Math.ceil(Math.min(0.08, dt) * 240)),
      h = Math.min(0.08, dt) / n
    for (let j = 1; h > 0 && j <= n; j++) {
      let joint = root.map((v, k) => this.root[k] + ((v - this.root[k]) * j) / n)
      // Short locks can turn through a large angle in one camera frame.
      const grow = startAxis === axis ? axis : axis.map((v, k) => startAxis[k] + ((v - startAxis[k]) * j) / n)
      for (let i = 0; i < lengths.length; i++) {
        const { pos, v } = this.points[i],
          len = lengths[i],
          drag = Math.exp(-damping[i] * h)
        const predicted = pos.map((x, k) => {
          const a = pull[i] * (joint[k] + len * grow[k] - x) + (k === 1 ? gravity : 0)
          return x + (v[k] + a * h) * drag * h - joint[k]
        })
        const offset = normalized(...predicted, len)
        for (let k = 0; k < 3; k++) {
          const target = joint[k] + offset[k]
          v[k] = (target - pos[k]) / h
          pos[k] = target
        }
        joint = pos
      }
    }
    this.root = root
  }
}
export class TempleGravity extends GuidedChain {
  constructor(side) {
    super(lengths, pull, [13.4, 10.1])
    this.side = side
  }
  advance(p, dt, basis = templeBasis(p.x, p.y, p.z)) {
    const { axis, rotate, rest } = basis
    const root = rotate(218 * this.side, -112, 157)
    root[1] += p.bob ?? 0
    this.integrate(root, axis, rest, dt)
    // Send only motion relative to equilibrium. Rendering a second
    // viewport or seeking a recorded frame never integrates time again.
    const equilibrium = root.slice()
    for (let i = 0; i < 2; i++) {
      for (let k = 0; k < 3; k++) {
        equilibrium[k] += rest[i][k]
        const drift = this.points[i].pos[k] - equilibrium[k]
        p[key(this.side, i) + 'xyz'[k]] = Math.round(drift * 100) / 100
      }
    }
  }
}
export function projectGravity(a, b, rig, p, hair) {
  const gain = (rig.sideGravity ?? 0) * Math.min(1.4, rig.physics)
  if (!gain) return hair
  const { axis, rest } = templeBasis(a, b, p.z)
  const offsets = [-1, 1].map((side) => {
    const equilibrium = [0, 0, 0]
    return rest.map((delta, i) => {
      const k = key(side, i)
      const d = delta.map((v, j) => {
        equilibrium[j] += v - axis[j] * lengths[i]
        return 0.5 * equilibrium[j] + 0.28 * (p[k + 'xyz'[j]] ?? 0)
      })
      const far = sat(a * side)
      const x = limit(d[0] * gain, (i ? 27 : 11) * (1 - 0.48 * far))
      const y = limit((d[1] + 0.13 * d[2]) * gain, i ? 15 : 7)
      return [x, y]
    })
  })
  return (part) => {
    const at = hair(part)
    const wing = part.id.startsWith('wing'),
      base = part.id.startsWith('fringe')
    if (!wing && !base && part.role !== 'cheekLock') return at
    const [mid, end] = offsets[part.side < 0 ? 0 : 1]
    return (X, Y, u, v) => {
      const pt = at(X, Y, u, v)
      const q = sat((Y - 244) / 416)
      // Tangent at the root, increasing freedom near the pointed ends.
      const t = q * q * (2 - q)
      const w = base ? 0.35 : wing ? 1 : 0.85
      const m = 2 * t * (1 - t) * w,
        tip = t * t * w
      return [pt[0] + m * mid[0] + tip * end[0], pt[1] + m * mid[1] + tip * end[1]]
    }
  }
}
