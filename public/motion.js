import { HeadHair, stillHeadHair } from './head-hair.js'
import { CrestMotion } from './crest.js'
import { stillTemple, TempleGravity, templeBasis } from './gravity.js'
import { ExpressionMotion } from './expression.js'
import { GarmentMotion } from './torso.js'
import { createStrands, stillHair } from './locks-motion.js'
import { samples } from './sweep.js'
import { rest, clamp, mix, smooth, Spring } from './rig.js'
export const vowels = [
  ['闭', { mouth: 0, smile: 0.21, round: 0, tongue: 0 }],
  ['A', { mouth: 0.96, smile: 0.29, round: 0.05, tongue: -0.18 }],
  ['I', { mouth: 0.29, smile: 0.62, spread: 0.91, round: 0, tongue: 0.16 }],
  ['U', { mouth: 0.32, smile: 0.04, round: 0.95, tongue: 0.28 }],
  ['E', { mouth: 0.48, smile: 0.51, spread: 0.62, round: 0.07, tongue: 0.36 }],
  ['O', { mouth: 0.67, smile: 0.19, round: 0.87, tongue: -0.22 }],
].map(([key, value]) => [key, { spread: 0, press: 0, slide: 0, corner: 0, ...value }])
export const expressions = [
  ['自然', {}],
  ['笑眼', { l: 0, r: 0, mouth: 0.58, smile: 1, brow: 0.32 }],
  ['眨眼', { l: 0.01, r: 1, mouth: 0.28, smile: 0.79, brow: 0.18 }],
  ['惊讶', { brow: 0.91, round: 0.86, smile: 0.06, mouth: 0.7 }],
  ['含笑', { l: 0.83, r: 0.86, smile: 0.89, cheek: 0.74, brow: 0.16, corner: 0.16, gx: 0.21 }],
  [
    '疑惑',
    {
      l: 0.76,
      r: 0.95,
      arch: 0.93,
      brow: 0.21,
      smile: -0.23,
      round: 0.42,
      mouth: 0.14,
      gx: -0.38,
      gy: -0.17,
    },
  ],
  ['委屈', { l: 0.86, r: 0.86, smile: -0.66, brow: 0.67, arch: -0.14, corner: -0.35, gx: 0.06, gy: 0.62 }],
  ['得意', { l: 0.55, r: 0.73, smile: 0.82, arch: -0.84, corner: 0.84, gx: -0.43, brow: -0.06, cheek: 0.58 }],
]
export function preset(i) {
  const { l, r, mouth, brow, smile, round, tongue, gx, gy, arch, corner, cheek, squintL, squintR } = {
    ...rest(),
    ...expressions[i][1],
  }
  return {
    spread: 0,
    slide: 0,
    press: 0,
    l,
    r,
    mouth,
    brow,
    smile,
    round,
    tongue,
    gx,
    gy,
    arch,
    corner,
    cheek,
    squintL,
    squintR,
  }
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

const hairChannels = [
  ...Object.keys(stillHeadHair),
  ...Object.keys(stillTemple),
  ...Object.keys(stillHair),
  'lagL1',
  'lagL2',
  'lagL3',
  'lagR1',
  'lagR2',
  'lagR3',
  'crestArch',
  'crestTail',
  'crestSway',
  'sway',
  'tip',
  'swing',
  'fringeBase',
  'flyaway',
  'lift',
]
export class Motion {
  headHair = new HeadHair()
  crest = new CrestMotion()
  expression = new ExpressionMotion()
  clothes = new GarmentMotion()
  longHair = createStrands()
  temples = [new TempleGravity(-1), new TempleGravity(1)]
  braids = [new HairChain(-1), new HairChain(1)]
  pose = rest()
  spring = new Spring()
  ends = new Spring()
  fringe = new Spring()
  baseLock = new Spring()
  fineLock = new Spring()
  bounce = new Spring()
  torsoSpring = new Spring()
  jaw = 0
  trackingX = 0
  trackingY = 0
  torso = 0
  roll = 0
  nod = 0
  last = 0
  // Playback can seek anywhere while the live integrators are asleep.
  // Settle them at the displayed roots, then ease out the held offsets.
  resume(p, now) {
    this.last = now
    Object.assign(this.pose, p)
    this.release = { start: now, pose: { ...p } }
    const hold = { ...p }
    for (let i = 0; i < 120; i++) this.advanceHair(hold, 1 / 60, now, false)
  }
  advanceHair(p, dt, now, idle) {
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
    for (const chain of this.longHair) chain.advance(p, dt)
    this.crest.advance(p, dt)
    const basis = templeBasis(p.x, p.y, p.z)
    this.headHair.advance(p, dt, basis)
    for (const chain of this.temples) chain.advance(p, dt, basis)
  }
  advance(target, now, speed = 18, idle = true, blink = true, headSpeed = speed) {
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
    for (const key of [
      'x',
      'y',
      'z',
      'l',
      'r',
      'brow',
      'smile',
      'round',
      'tongue',
      'mouth',
      'gx',
      'gy',
      'arch',
      'corner',
      'squintL',
      'squintR',
      'cheek',
      'press',
      'spread',
      'slide',
    ]) {
      const eye = key === 'l' || key === 'r'
      const goal = (target[key] ?? 0) * (eye ? 1 - auto : 1)
      const rate =
        key === 'press'
          ? speed * 2.6
          : key === 'spread'
            ? speed * 1.35
            : eye
              ? goal < p[key]
                ? 84
                : 42
              : key === 'gx' || key === 'gy'
                ? speed * 1.76
                : key === 'cheek'
                  ? speed * 0.57
                  : key === 'arch' || key === 'brow'
                    ? speed * 0.78
                    : key === 'mouth'
                      ? speed * 1.75
                      : key === 'x' || key === 'y' || key === 'z'
                        ? headSpeed
                        : speed
      p[key] = mix(p[key], goal, 1 - Math.exp(-dt * rate))
      if (Math.abs(p[key] - goal) < 0.0005) p[key] = goal
    }
    const damp = (value, goal, rate) => mix(value, goal, 1 - Math.exp(-dt * rate))
    // A closure may complete before the mandible settles. Send the
    // transient offset through the same pose packet as the lip parameters.
    this.expression.advance(p, dt)
    this.jaw = damp(this.jaw, p.mouth, p.mouth > this.jaw ? 22 : 16)
    p.jawLag = clamp(this.jaw - p.mouth, -0.26, 0.33)
    this.trackingX = damp(this.trackingX, p.x, 8)
    this.trackingY = damp(this.trackingY, p.y, 9)
    p.followEyeX = clamp((target.x - this.trackingX) * 0.47, -0.44, 0.44)
    p.followEyeY = clamp((target.y - this.trackingY) * 0.32, -0.24, 0.24)
    // Brief fixations rather than a perpetual eye oscillation. Tracking and
    // explicit gaze controls stay authoritative; never add darts to a camera.
    const look = idle && blink ? 1 - clamp(Math.hypot(target.gx, target.gy) * 2.1) : 0
    const pause = (from, to) => smooth(from, from + 0.07, seconds) * smooth(to, to - 0.11, seconds)
    p.dartX =
      look *
      (0.143 * pause(2.65, 3.48) -
        0.129 * pause(5.92, 6.61) +
        0.088 * pause(10.28, 11.23) -
        0.162 * pause(14.22, 15.12))
    p.dartY = look * (0.1 * pause(2.67, 3.49) - 0.063 * pause(5.92, 6.61) + 0.12 * pause(11.5, 12.44))
    this.torso = damp(this.torso, p.x, 5.4)
    this.roll = damp(this.roll, p.z, 5.8)
    this.nod = damp(this.nod, p.y, 4.4)
    p.torsoX = 22 * this.torso - 9 * this.roll
    p.torsoY = 8 * this.nod + Math.abs(this.torso) * 3
    p.torsoRoll = this.roll * 0.86 + this.torso * 0.31
    p.sail = this.torsoSpring.advance(this.torso * 47 + this.roll * 41, dt * 1.1)
    this.clothes.advance(p, this.torso, this.nod, dt, now * 0.001, idle)
    this.advanceHair(p, dt, now, idle)
    if (this.release) {
      const progress = smooth(0, 240, now - this.release.start)
      for (const key of hairChannels) {
        const v = mix(this.release.pose[key] ?? 0, p[key], progress)
        p[key] = Object.hasOwn(stillHeadHair, key) ? Math.round(v * 100) / 100 : v
      }
      if (progress === 1) this.release = null
    }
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
// Eight-second character beat. Eyes find the next subject before the head,
// the grin rises into a wink, then settles through a soft full closure.
const actingKeys = [
  // time, yaw, pitch, roll, left, right, smile, brow, mouth, round, arch, corner, cheek
  [0, 0, 0, 0, 1, 1, 0.24, 0, 0, 0, 0, 0, 0],
  [0.44, 0.02, -0.03, 0.01, 1, 1, 0.19, 0.09, 0.02, 0, 0, 0, 0],
  [1.08, -0.85, 0.23, -0.22, 0.87, 0.94, 0.09, 0.5, 0.27, 0.47, 0.69, -0.24, 0],
  [1.56, -0.98, 0.06, -0.14, 0.79, 0.98, 0.36, 0.28, 0.05, 0, 0.68, 0.42, 0.1],
  [2.15, -0.64, 0.3, -0.3, 0.75, 0.79, 0.77, 0.19, 0.16, 0.22, -0.1, 0.32, 0.38],
  [2.77, -0.21, 0.18, -0.34, 0.0, 0.89, 0.94, 0.18, 0.48, 0.06, 0.51, 0.27, 0.82],
  [3.12, 0.16, -0.1, -0.12, 0, 0.82, 0.99, 0.29, 0.72, 0, 0.38, 0.5, 0.82],
  [3.41, 0.42, -0.23, 0.03, 0.92, 0.99, 0.81, 0.4, 0.24, 0.24, 0.13, 0.12, 0.51],
  [4.16, 0.99, -0.76, 0.22, 1, 1, 0.46, 0.61, 0.42, 0.56, -0.44, -0.24, 0.15],
  [4.71, 0.93, -0.55, 0.29, 0.88, 0.72, 0.15, 0.13, 0.11, 0.46, -0.72, -0.22, 0],
  [5.18, 0.84, 0.63, 0.16, 0.83, 0.74, 0.65, 0.11, 0.22, 0, -0.42, 0.29, 0.41],
  [5.68, 0.62, 0.31, 0.24, 0.41, 0.38, 0.91, 0.31, 0.47, 0, -0.07, 0.06, 0.72],
  [5.93, 0.39, 0.08, 0.27, 0, 0, 1, 0.44, 0.86, 0.04, 0, 0, 0.95],
  [6.34, 0.16, -0.19, 0.17, 0, 0, 1, 0.29, 0.63, 0, 0, 0, 1],
  [6.53, 0.04, -0.08, 0.1, 0, 0, 1, 0.34, 0.85, 0, 0, 0, 1],
  [6.98, -0.08, 0.19, -0.08, 0.8, 0.83, 0.8, 0.19, 0.26, 0.21, 0.03, 0.21, 0.69],
  [7.74, 0, 0, 0, 1, 1, 0.24, 0, 0, 0, 0, 0, 0],
  [8, 0, 0, 0, 1, 1, 0.24, 0, 0, 0, 0, 0, 0],
]
export function acting(seconds) {
  const t = seconds % 8,
    p = rest(),
    i = actingKeys.findIndex((row) => row[0] > t)
  const a = actingKeys[i - 1],
    b = actingKeys[i],
    f = smooth(a[0], b[0], t)
  ;['x', 'y', 'z', 'l', 'r', 'smile', 'brow', 'mouth', 'round', 'arch', 'corner', 'cheek'].forEach(
    (key, k) => (p[key] = mix(a[k + 1], b[k + 1], f)),
  )
  const fix = (left, right) => smooth(left, left + 0.092, t) * smooth(right, right - 0.13, t)
  p.gx =
    -0.68 * fix(0.3, 0.98) +
    0.46 * fix(1.16, 2.29) +
    0.18 * fix(2.35, 3.05) +
    0.61 * fix(3.07, 3.81) -
    0.45 * fix(3.83, 5.13) -
    0.16 * fix(5.24, 5.84) +
    0.11 * fix(6.71, 7.38)
  p.gy = 0.24 * fix(0.35, 1.02) - 0.34 * fix(1.17, 1.83) - 0.31 * fix(3, 4.09) + 0.39 * fix(4.7, 5.22)
  const blink = smooth(1.78, 1.845, t) * smooth(2, 1.866, t)
  p.l *= 1 - blink
  p.r *= 1 - blink
  p.tongue = p.mouth * 0.56
  return p
}
export const bakeActing = () => bakeSweep(Motion, 120, false, true, acting)
// Integrate twice at a fixed rate to warm up the pendulums. Replaying the
// same physical frames at half speed does not change damping or blink timing.
export function bakeSweep(Driver = Motion, rate = 120, blink = true, idle = true, path = sweep) {
  const player = new Driver(),
    length = 8 * rate,
    poses = []
  for (let i = 0; i < 2 * length; i++) {
    const t = (i % length) / rate
    const target = path(t)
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
    for (const name of Object.keys(poses[a])) {
      const value = mix(poses[a][name], poses[b][name], k)
      // Preserve the live precision for the 28 residuals. Arbitrary seek
      // times would otherwise leave little headroom for the pose relay.
      p[name] = Object.hasOwn(stillHeadHair, name) ? Math.round(value * 100) / 100 : value
    }
    return p
  }
}
