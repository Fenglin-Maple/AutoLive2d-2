import { samples } from './sweep.js'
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
// The tracked six seconds have an authored one-second lead-in and settle.
export function sweep(seconds) {
  const p = rest(),
    t = seconds % 8,
    weight = smooth(0.1, 0.94, t) * smooth(7.89, 7.04, t)
  const frame = clamp((t - 1) * 30, 0, samples.length - 1),
    left = Math.floor(frame)
  const at = (component, shift = 0) => {
    const k = clamp(left + shift, 0, samples.length - 1)
    return mix(samples[k][component], samples[Math.min(k + 1, samples.length - 1)][component], frame - left)
  }
  p.x = weight * at(0)
  p.y = weight * at(1)
  p.z = weight * (0.075 * at(0, -2) + 0.058 * at(0) * at(1))
  p.gx = weight * (0.12 * at(0, 2) - 0.23 * at(0))
  p.gy = weight * (-0.18 * at(1) + 0.12 * at(1, 2))
  p.l = p.r = 1 - weight * (0.295 * smooth(0.08, 0.99, p.y) + 0.045 * Math.abs(p.x))
  p.smile += weight * (0.29 * p.y - 0.105)
  p.brow = -0.16 * p.y
  return p
}
export function demo(seconds) {
  const t = seconds % 18
  if (t < 8) return sweep(t)
  const p = rest()
  const path = [
    [8, 0, 0, 0],
    [9, -0.97, 0.02, -0.1],
    [10.48, 0.93, -0.04, 0.15],
    [11.4, 0, -0.98, 0],
    [12.38, 0, 0.97, 0.04],
    [13, 0, 0, 0],
    [14.4, -0.16, 0.04, -0.52],
    [16, 0.17, 0.03, 0.5],
    [18, 0, 0, 0],
  ]
  const i = path.findIndex((v) => v[0] > t),
    a = path[i - 1],
    b = path[i],
    k = smooth(a[0], b[0], t)
  ;['x', 'y', 'z'].forEach((axis, j) => (p[axis] = mix(a[j + 1], b[j + 1], k)))
  p.gx = 0.19 * Math.sin((t - 8) * 1.88)
  if (t > 13) {
    const grin = smooth(13, 13.65, t) * smooth(17.56, 16.8, t)
    p.smile += 0.74 * grin
    p.mouth = grin * (0.39 + 0.31 * Math.sin(t * 11))
    p.tongue = grin * 0.47 * Math.sin(t * 9)
    p.round = 0.62 * grin * smooth(0.32, 0.98, Math.cos(t * 6.3))
    p.brow = 0.39 * grin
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
  baseLock = new Spring()
  fineLock = new Spring()
  bounce = new Spring()
  torsoSpring = new Spring()
  trackingX = 0
  trackingY = 0
  torso = 0
  roll = 0
  nod = 0
  last = 0
  advance(target, now, speed = 18, idle = true, blink = true) {
    const dt = clamp((now - this.last) / 1000, 0, 0.08)
    this.last = now
    const p = this.pose
    // Quick close, short contact, slower release. A repeating irregular
    // sequence avoids beating with the breathing cycle or double-winking.
    const seconds = (now * 0.001) % 17.72
    let auto = 0
    if (blink)
      for (const center of [2.93, 6.52, 9.74, 12.64, 16.85]) {
        const phase = seconds - center
        if (phase >= -0.088 && phase < 0.153)
          auto = smooth(-0.088, -0.012, phase) * smooth(0.153, 0.021, phase)
      }
    for (const key of ['x', 'y', 'z', 'l', 'r', 'brow', 'smile', 'round', 'tongue', 'mouth', 'gx', 'gy']) {
      const eye = key === 'l' || key === 'r'
      const goal = target[key] * (eye ? 1 - auto : 1)
      const rate = eye ? (goal < p[key] ? 84 : 42) : key === 'mouth' ? speed * 1.75 : speed
      p[key] = mix(p[key], goal, 1 - Math.exp(-dt * rate))
      if (Math.abs(p[key] - goal) < 0.0005) p[key] = goal
    }
    const damp = (value, goal, rate) => mix(value, goal, 1 - Math.exp(-dt * rate))
    this.trackingX = damp(this.trackingX, p.x, 8)
    this.trackingY = damp(this.trackingY, p.y, 9)
    p.followEyeX = clamp((target.x - this.trackingX) * 0.47, -0.44, 0.44)
    p.followEyeY = clamp((target.y - this.trackingY) * 0.32, -0.24, 0.24)
    this.torso = damp(this.torso, p.x, 5.4)
    this.roll = damp(this.roll, p.z, 5.8)
    this.nod = damp(this.nod, p.y, 4.4)
    p.torsoX = 22 * this.torso - 9 * this.roll
    p.torsoY = 8 * this.nod + Math.abs(this.torso) * 3
    p.torsoRoll = this.roll * 0.86 + this.torso * 0.31
    p.sail = this.torsoSpring.advance(this.torso * 47 + this.roll * 41, dt * 1.1)
    p.bob = idle ? Math.sin(now * 0.0021) * 4.3 : 0
    p.sway = this.spring.advance(p.x * 48 + p.z * 58, dt) + (idle ? Math.sin(now * 0.0019) * 4.5 : 0)
    const move = p.x * 38 + p.z * 54
    p.tip = this.ends.advance(move, dt * 0.72) + (idle ? Math.sin(now * 0.00163) * 5 : 0)
    p.swing = this.fringe.advance(p.x * 32 + p.z * 36, dt * 1.37) + (idle ? Math.sin(now * 0.0026) * 2 : 0)
    // Stiffer inner fan, a slower thin overlay. A separate state lets a
    // change of direction pass through the layers over several frames.
    const axis = p.x * 32 + p.z * 36
    p.fringeBase = this.baseLock.advance(axis, dt * 1.82)
    p.flyaway = this.fineLock.advance(axis + 0.22 * p.swing, dt * 0.94) + 0.22 * p.swing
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
// Integrate twice at a fixed rate to warm up the pendulums. Replaying the
// same physical frames at half speed does not change damping or blink timing.
export function bakeSweep(Driver = Motion, rate = 120, blink = true, idle = true) {
  const player = new Driver(),
    length = 8 * rate,
    poses = []
  for (let i = 0; i < 2 * length; i++) {
    const t = (i % length) / rate
    const target = sweep(t)
    const pose = player.advance(target, (i * 1000) / rate, 22, idle, false)
    if (i < length) continue
    const frame = { ...pose }
    if (blink) {
      const phase = t - 4.11
      const lid = 1 - smooth(-0.086, -0.011, phase) * smooth(0.134, 0.017, phase)
      frame.l *= lid
      frame.r *= lid
    }
    poses.push(frame)
  }
  return (seconds) => {
    const idx = (((seconds % 8) + 8) % 8) * rate
    const a = Math.floor(idx) % length,
      b = (a + 1) % length,
      k = idx - Math.floor(idx)
    const p = {}
    for (const name of Object.keys(poses[a])) p[name] = mix(poses[a][name], poses[b][name], k)
    return p
  }
}
