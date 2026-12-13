import { rest, clamp, mix, smooth, Spring } from './rig.js'
export const vowels = [
  ['闭', { mouth: 0, smile: 0.21, round: 0, tongue: 0 }],
  ['A', { mouth: 0.9, smile: 0.41, round: 0.05, tongue: -0.18 }],
  ['I', { mouth: 0.25, smile: 0.94, round: 0, tongue: 0.16 }],
  ['U', { mouth: 0.32, smile: 0.04, round: 0.95, tongue: 0.28 }],
  ['E', { mouth: 0.45, smile: 0.7, round: 0.07, tongue: 0.36 }],
  ['O', { mouth: 0.76, smile: 0.17, round: 0.86, tongue: -0.22 }],
]
export const expressions = [
  ['自然', {}],
  ['笑眼', { l: 0, r: 0, mouth: 0.58, smile: 1, brow: 0.32 }],
  ['眨眼', { l: 0.01, r: 1, mouth: 0.28, smile: 0.79, brow: 0.18 }],
  ['惊讶', { brow: 0.9, round: 0.86, smile: 0.06, mouth: 0.7 }],
]
export function preset(i) {
  const { l, r, mouth, brow, smile, round, tongue, gx, gy } = { ...rest(), ...expressions[i][1] }
  return { l, r, mouth, brow, smile, round, tongue, gx, gy }
}
export function demo(seconds) {
  const p = rest(),
    t = seconds % 18
  const path = [
    [0, 0, 0, 0],
    [1.6, -1, 0, -0.13],
    [3, 1, 0, 0.13],
    [4.6, 0, -1, 0],
    [6, 0, 1, 0],
    [7.3, -1, 1, -0.05],
    [8.6, -1, -1, -0.09],
    [10, 1, -1, 0.07],
    [11.4, 1, 1, 0.06],
    [12.8, 0, 0, 0],
    [14.4, -0.16, 0.04, -0.52],
    [16, 0.17, 0.03, 0.5],
    [18, 0, 0, 0],
  ]
  const i = path.findIndex((pt) => pt[0] > t)
  const from = path[i - 1],
    to = path[i],
    k = smooth(from[0], to[0], t)
  ;['x', 'y', 'z'].forEach((axis, j) => (p[axis] = mix(from[j + 1], to[j + 1], k)))
  p.gx = 0.25 * Math.sin(t * 2)
  p.gy = 0.12 * Math.cos(t * 2)
  if (t > 12.8) {
    const grin = smooth(12.9, 13.6, t) * smooth(17.55, 16.7, t)
    p.smile += 0.74 * grin
    p.mouth = grin * (0.39 + 0.31 * Math.sin(t * 11))
    p.tongue = grin * 0.47 * Math.sin(t * 9)
    p.round = 0.62 * grin * smooth(0.32, 0.98, Math.cos(t * 6.3))
    p.brow = grin * 0.39
    p.l = 1 - smooth(13.92, 14.2, t) * smooth(14.81, 14.49, t)
    if (t > 13.1 && t < 16.6) p.hand = t < 15 ? 1 : 2
  }
  return p
}
// A three-link pendulum for each side. Distances are projected from root to
// tip after every substep. Only offsets travel to OBS, never simulation clocks.
export class HairChain {
  lengths = [128, 156, 194]
  pos = []
  constructor(side) {
    this.side = side
    let y = 0
    for (const length of [0, ...this.lengths]) {
      y += length
      this.pos.push({ x: 0, y, lastX: 0, lastY: y })
    }
  }
  advance(p, dt, idle) {
    const side = this.side,
      sign = side < 0 ? 'L' : 'R',
      points = this.pos
    const x0 = points[0].x,
      y0 = points[0].y
    const rootX = 32 * p.x + p.z * 52 - side * 24 * p.x * p.x + (idle ? 1.7 * p.bob : 0)
    const rootY = 26 * p.y + side * p.z * 49 + p.bob
    const count = Math.max(1, Math.ceil(dt * 140))
    const h = dt / count
    if (h > 0) {
      for (let n = 1; n <= count; n++) {
        points[0].x = mix(x0, rootX, n / count)
        points[0].y = mix(y0, rootY, n / count)
        for (let k = 1; k <= 3; k++) {
          const q = points[k],
            prev = points[k - 1]
          const drag = Math.exp(-(7.6 + 0.37 * side - 0.59 * k) * h)
          const vx = ((q.x - q.lastX) * drag * h) / (this.lastDt || h),
            vy = ((q.y - q.lastY) * drag * h) / (this.lastDt || h)
          q.lastX = q.x
          q.lastY = q.y
          const restoring = (22 - 3 * k) * (points[0].x - q.x)
          const dx = q.x + vx + h * h * restoring - prev.x
          const dy = q.y + vy + 11600 * h * h - prev.y
          const scale = this.lengths[k - 1] / Math.max(0.01, Math.hypot(dx, dy))
          q.x = prev.x + dx * scale
          q.y = prev.y + dy * scale
        }
        this.lastDt = h
      }
    }
    for (let k = 1; k <= 3; k++)
      p['lag' + sign + k] = 48 * Math.tanh(((points[k].x - points[0].x) * 0.67) / 48)
  }
}

export class Motion {
  braids = [new HairChain(-1), new HairChain(1)]
  pose = rest()
  spring = new Spring()
  ends = new Spring()
  fringe = new Spring()
  bounce = new Spring()
  last = 0
  advance(target, now, speed = 18, idle = true, blink = true) {
    const dt = clamp((now - this.last) / 1000, 0, 0.08)
    this.last = now
    const p = this.pose
    const auto = blink ? 1 - smooth(0.015, 0.121, Math.abs(((now * 0.001) % 4.13) - 3.89)) : 0
    for (const key of ['x', 'y', 'z', 'l', 'r', 'brow', 'smile', 'round', 'tongue', 'mouth', 'gx', 'gy']) {
      const eye = key === 'l' || key === 'r'
      const goal = target[key] * (eye ? 1 - auto : 1)
      const rate = eye ? 65 : key === 'mouth' ? speed * 1.75 : speed
      p[key] = mix(p[key], goal, 1 - Math.exp(-dt * rate))
      if (Math.abs(p[key] - goal) < 0.0005) p[key] = goal
    }
    p.bob = idle ? Math.sin(now * 0.0021) * 4.3 : 0
    p.sway = this.spring.advance(p.x * 48 + p.z * 58, dt) + (idle ? Math.sin(now * 0.0019) * 4.5 : 0)
    const move = p.x * 38 + p.z * 54
    p.tip = this.ends.advance(move, dt * 0.72) + (idle ? Math.sin(now * 0.00163) * 5 : 0)
    p.swing = this.fringe.advance(p.x * 32 + p.z * 36, dt * 1.37) + (idle ? Math.sin(now * 0.0026) * 2 : 0)
    p.lift = this.bounce.advance(p.y * 25, dt * 0.93)
    for (const chain of this.braids) chain.advance(p, dt, idle)
    if (target.hand) {
      p.hand = target.hand
      if (p.side !== target.side || p.raise < 0.02) {
        p.side = target.side
        p.hx = target.hx
        p.rot = target.rot
      }
      for (const key of ['hx', 'hy', 'rot']) p[key] = mix(p[key], target[key], 1 - Math.exp(-dt * 15))
    }
    p.raise = mix(p.raise, +!!target.hand, 1 - Math.exp(-dt * 13))
    return p
  }
}
