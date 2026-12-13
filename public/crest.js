// Independent swept ribbon for the long forelock above the parting.
// The 88 original pieces and their archive layouts remain unchanged.
export const crest = {
  id: 'crest',
  group: '前发',
  name: '头顶呆毛 · 独立束',
  role: 'bang',
  atlas: 'fringe',
  box: [0, 0, 34, 360],
  n: 6,
  m: 96,
  effect: 89,
}
const sat = (x) => Math.max(0, Math.min(1, x))
const mix = (a, b, t) => a + (b - a) * t
function ease(x) {
  const t = sat(x)
  return t * t * (3 - 2 * t)
}
// Halfway through the transparent gap between the loose stroke and the
// solid cap. The innermost few pixels merge into the painted parting.
const cut = [
  [0, 647],
  [49, 647],
  [50, 480],
  [60, 448],
  [75, 409],
  [100, 361],
  [125, 323],
  [150, 291],
  [175, 265],
  [200, 242],
  [225, 222],
  [250, 205],
  [275, 190],
  [300, 176],
  [325, 165],
  [350, 156],
  [360, 153],
  [370, 150],
  [376, 149],
  [381, 147],
]
function boundary(y) {
  let i = 1
  while (i < cut.length - 1 && cut[i][0] < y) i++
  const [a, x] = cut[i - 1],
    [b, z] = cut[i]
  return mix(x, z, sat((y - a) / (b - a)))
}
export const crestCrop = [122, 0, 540, 402]
export function splitCrest(pixels, size, includeStroke = false) {
  const base = new Uint8ClampedArray(pixels)
  const [left, , width, height] = crestCrop
  const blade = includeStroke ? new Uint8ClampedArray(width * height * 4) : null
  const step = 1254 / size
  for (let j = 0; (j + 0.5) * step < 381; j++) {
    const y = (j + 0.5) * step,
      limit = boundary(y)
    for (let i = Math.floor(128 / step); (i + 0.5) * step < 646; i++) {
      const x = (i + 0.5) * step,
        k = (j * size + i) * 4
      if (!pixels[k + 3]) continue
      // Continue the underlying crown where the two contours meet.
      const stem = 50 + 16 * sat((x - 577) / 68) ** 2
      const loose = x < limit || (x >= 577 && y < stem)
      if (loose) {
        base[k + 3] = 0
      } else if (x >= 577 && y - stem < 2.6) {
        const shade = 1 - sat((y - stem) / 2.6)
        base[k] *= 1 - 0.34 * shade
        base[k + 1] *= 1 - 0.23 * shade
        base[k + 2] *= 1 - 0.1 * shade
      }
      if (blade && (loose || (x >= 577 && y < Math.min(stem + 3, 47 + 0.45 * (x - 577))))) {
        const q = 4 * (j * width + i - left)
        blade.set(pixels.subarray(k, k + 4), q)
        // Suppress the atlas haze around the wide root. Preserve the
        // original low-coverage antialiasing at the closing hairline.
        const threshold = 4 + 27 * (1 - ease(y / 145))
        blade[q + 3] *= ease((blade[q + 3] - threshold) / (threshold + 4))
        if (y > 373) blade[q + 3] *= 1 - ease((y - 373) / 8)
      }
    }
  }
  return { base, blade }
}
// Outside and inside of a strip in the source atlas. The cross sections
// turn through 90 degrees as the loose tip approaches the temple.
const stations = [
  [650, 22, 650, 87],
  [630, 10, 630, 79],
  [610, 4, 610, 71],
  [590, 0, 590, 63],
  [568, 0, 568, 57],
  [540, 0, 540, 49],
  [510, 0, 511, 48],
  [477, 3, 484, 51],
  [443, 12, 454, 59],
  [410, 22, 424, 68],
  [380, 34, 396, 79],
  [350, 50, 369, 92],
  [320, 69, 341, 109],
  [291, 89, 314, 128],
  [265, 111, 290, 150],
  [240, 136, 267, 174],
  [217, 164, 245, 199],
  [196, 193, 227, 225],
  [178, 224, 211, 253],
  [162, 256, 196, 280],
  [149, 288, 183, 308],
  [139, 318, 171, 331],
  [133, 345, 162, 353],
  [132, 368, 160, 372],
  [132, 392, 161, 392],
]
const end = stations.length - 1
function station(v) {
  const q = sat(v) * end,
    j = Math.min(end - 1, Math.floor(q)),
    t = q - j
  const a = stations[j],
    b = stations[j + 1],
    l = stations[Math.max(0, j - 1)],
    r = stations[Math.min(end, j + 2)]
  return a.map(
    (x, k) => mix(x, b[k], ease(t)) + 0.5 * t * (1 - t) * ((1 - t) * (b[k] - l[k]) - t * (r[k] - x)),
  )
}
const cross = Array.from({ length: crest.m + 1 }, (_, j) => station(j / crest.m))
export function crestSource(u, v) {
  const s = cross[Math.round(v * crest.m)]
  return [mix(s[0], s[2], u), mix(s[1], s[3], u)]
}
function cubic(a, b, c, d, t) {
  const r = 1 - t
  return a * r * r * r + 3 * b * r * r * t + 3 * c * r * t * t + d * t * t * t
}
function tangent(a, b, c, d, t) {
  const r = 1 - t
  return (b - a) * r * r + 2 * (c - b) * r * t + (d - c) * t * t
}
export function projectCrest(h, capAt, rig, pose) {
  // Read the actual painted cap, including nine-pose and free-form edits.
  const follow = (x, y) => capAt(x / 1254, y / 446)
  const unroll = ([x, y]) => [x * h.c + y * h.s, y * h.c - x * h.s]
  const root = unroll(follow(610, 42)),
    tip = unroll(follow(146, 380))
  const gain = rig.crestLift ?? 0.65,
    curl = rig.crestCurl ?? 0
  const spring = (rig.crestSpring ?? 0) * Math.min(1.15, rig.physics)
  const bob = (pose.crestArch ?? 0) * spring,
    tail = (pose.crestTail ?? 0) * spring
  const sway = (pose.crestSway ?? 0) * spring
  const a = pose.x * rig.turn,
    b = pose.y * rig.tilt
  const span = Math.max(128, root[0] - tip[0])
  const rise = Math.max(90, tip[1] - root[1])
  const x3 = tip[0] - gain * (15 + 9 * a) + curl * 28 + sway
  const y3 = tip[1] - gain * 29 - curl * 44 + tail
  const x1 = root[0] - span * 0.414,
    x2 = x3 + 9 - 25 * curl + 0.15 * sway
  const skim = ease((a - 0.44) / 0.6) * ease((-b - 0.1) / 0.92)
  const y1 = root[1] - 0.2 * rise + (-gain * 68 + bob) * (1 - 0.36 * skim)
  const y2 = y3 - 0.75 * rise - gain * 14 + 0.42 * bob
  // The paint gets thinner and drifts across the guide near the tip.
  const ink = [
    0.5, 0.62, 0.56, 0.55, 0.51, 0.49, 0.49, 0.51, 0.5, 0.51, 0.51, 0.505, 0.49, 0.48, 0.454, 0.44, 0.415,
    0.389, 0.367, 0.36, 0.376, 0.44, 0.51, 0.52, 0.52,
  ]
  const rows = cross.map(([l, top, r, bottom], i) => {
    const v = i / crest.m
    const t = sat((v * end - 2) / (end - 2))
    // At a grazing turn the pinned crown already shears these rows.
    // A longer join keeps the ribbon from folding during a rebound.
    const blend = ease((v * end - 2 - 1.6 * skim) / (5.55 + 1.6 * skim))
    const x = cubic(root[0], x1, x2, x3, t),
      y = cubic(root[1], y1, y2, y3, t)
    const dx = tangent(root[0], x1, x2, x3, t),
      dy = tangent(root[1], y1, y2, y3, t)
    const width = Math.hypot(((r - l) * 750) / 1254, ((bottom - top) * 719) / 1254)
    const k = width / Math.hypot(dx, dy)
    const j = Math.min(end - 1, Math.floor(v * end)),
      mid = mix(ink[j], ink[j + 1], v * end - j)
    return { x, y, nx: dy * k, ny: -dx * k, blend, l, top, r, bottom, mid }
  })
  const stand = (rig.crestStand ?? 0) * ease(b)
  // The attached portion (rows 0..8) shares the cap projection. Ease
  // sharply up after the joint, then release most lift towards the tip.
  if (stand) {
    const path = rows.map((r, i) => {
      const joint = r.blend === 1 ? null : unroll(follow(mix(r.l, r.r, 0.5), mix(r.top, r.bottom, 0.5)))
      const q = Math.max(0, i - 8),
        d = q - 2.85 * (1 - Math.exp(-q / 2.85))
      const rise = 42 * (1 - Math.exp(-d / 14.25)) * (1 - 0.78 * ease((d - 15) / 73))
      const x = r.x + r.nx * (0.5 - r.mid),
        y = r.y + r.ny * (0.5 - r.mid)
      return {
        x: joint ? mix(joint[0], x, r.blend) : x,
        y: (joint ? mix(joint[1], y, r.blend) : y) - rise,
        rise,
      }
    })
    // Fair only the short transition between the projected cap and
    // the free arc. All vertices at this station share the same shift.
    for (let i = 9; i < rows.length; i++) {
      const p = path[i],
        w = ease((i - 8) / 13) * (1 - ease((i - 38) / 21))
      let dx = 0,
        dy = 0,
        total = 0
      if (w > 0)
        for (let k = -12; k <= 12; k++) {
          const weight = 13 - Math.abs(k)
          const other = path[Math.max(0, i + k)]
          dx += weight * (other.x - p.x)
          dy += weight * (other.y - p.y)
          total += weight
        }
      const x = total ? (w * dx) / total : 0,
        y = (total ? (w * dy) / total : 0) - p.rise
      const before = path[i - 1],
        after = path[Math.min(i + 1, path.length - 1)]
      const slope = Math.atan2(before.y - after.y, before.x - after.x)
      const original = Math.atan2(before.y + before.rise - after.y - after.rise, before.x - after.x)
      const angle = (slope - original) * 0.55 * ease((i - 8) / 11) * (1 - ease((i - 19) / 10)) * stand
      rows[i].rot = angle
      rows[i].cx = p.x * h.c - (p.y + p.rise) * h.s
      rows[i].cy = p.x * h.s + (p.y + p.rise) * h.c
      rows[i].sx = stand * (h.c * x - h.s * y)
      rows[i].sy = stand * (h.s * x + h.c * y)
    }
  }
  return (X, Y, u, v) => {
    const f = v * crest.m,
      j = Math.min(crest.m - 1, Math.floor(f)),
      r = rows[j],
      s = rows[j + 1]
    const sample = (r) => {
      const pos = r.blend === 1 ? null : follow(mix(r.l, r.r, u), mix(r.top, r.bottom, u))
      if (!r.blend) return pos
      const x = r.x + r.nx * (u - r.mid),
        y = r.y + r.ny * (u - r.mid)
      const point = pos
        ? [mix(pos[0], h.c * x - h.s * y, r.blend), mix(pos[1], h.s * x + h.c * y, r.blend)]
        : [h.c * x - h.s * y, h.s * x + h.c * y]
      if (r.sx !== undefined) {
        const dx = point[0] - r.cx,
          dy = point[1] - r.cy
        const c = Math.cos(r.rot) - 1,
          s = Math.sin(r.rot)
        point[0] += r.sx + c * dx - s * dy
        point[1] += r.sy + s * dx + c * dy
      }
      return point
    }
    if (j === f) return sample(r)
    const p = sample(r),
      q = sample(s)
    return [mix(p[0], q[0], f - j), mix(p[1], q[1], f - j)]
  }
}
// A stiff bending mode near the crown, then two slower modes at the
// free end. Advance once for the pose; a WebGL pass never keeps time.
export class CrestMotion {
  constructor() {
    this.nodes = [
      [260, 19],
      [128, 11],
      [106, 10],
    ].map(([k, d]) => ({ k, d, value: 0, velocity: 0 }))
  }
  advance(p, dt) {
    const goal = [p.y * 48 - 16 * p.z + p.x * 8 + p.bob, p.y * 51 - p.z * 85 + p.bob, p.x * 70 + p.z * 112]
    if (!this.last) {
      this.last = goal
      this.nodes.forEach((node, i) => (node.value = goal[i]))
    }
    const n = Math.max(1, Math.ceil(dt * 240)),
      step = dt / n
    for (let i = 1; i <= n; i++) {
      for (let k = 0; k < 3; k++) {
        const node = this.nodes[k]
        const target = mix(this.last[k], goal[k], i / n)
        const coupled = k === 1 ? 0.48 * (this.nodes[0].value - mix(this.last[0], goal[0], i / n)) : 0
        node.velocity += step * (node.k * (target + coupled - node.value) - node.d * node.velocity)
        node.value += step * node.velocity
      }
    }
    this.last = goal
    const lag = (i, limit) =>
      Math.round(limit * 100 * Math.tanh((this.nodes[i].value - goal[i]) / (1.85 * limit))) / 100
    p.crestArch = lag(0, 17)
    p.crestTail = lag(1, 30)
    p.crestSway = lag(2, 31)
  }
}
