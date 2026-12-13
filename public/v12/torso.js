// Model units. The spine is attached to the waist, the top of the neck to
// the head. Shoulder contact, the uniform, and its pendants share this frame.
const mix = (a, b, t) => a + (b - a) * t
function step(a, b, n) {
  const k = Math.max(0, Math.min(1, (n - a) / (b - a)))
  return k * k * (3 - 2 * k)
}
export const halfShot = { zoom: 0.9, panY: -102 }
export const stillCloth = {
  ribTurn: 0,
  ribNod: 0,
  inhale: 0,
  shrug: 0,
  collarX: 0,
  collarY: 0,
  tieL: 0,
  tieR: 0,
  tieRed: 0,
  spreadBow: 0,
}
// Four-second cycle, shorter inhalation than exhalation. Each downstream
// attachment trails the ribs, including during a deterministic replay.
function air(t) {
  const f = ((t % 4) + 4) % 4
  return 2 * (f < 1.55 ? step(0, 1.55, f) : step(4, 1.55, f)) - 1
}
export function breathe(p, seconds, idle = true) {
  p.inhale = idle ? air(seconds) : 0
  p.shrug = idle ? air(seconds - 0.16) : 0
  p.bob = idle ? -4.3 * air(seconds - 0.28) : 0
}
// The support moves throughout each time step. Interpolate it on substeps
// so a 30 Hz capture does not apply the entire acceleration at the start.
class Suspension {
  constructor(omega, drag, limit) {
    Object.assign(this, { omega, drag, limit, x: 0, v: 0, previous: 0 })
  }
  follow(goal, dt) {
    const n = Math.max(1, Math.ceil(dt * 180)),
      h = dt / n
    for (let i = 1; i <= n; i++) {
      const support = mix(this.previous, goal, i / n)
      this.v += h * (this.omega ** 2 * (support - this.x) - this.drag * this.v)
      this.x += h * this.v
    }
    this.previous = goal
    return this.limit * Math.tanh((this.x - goal) / this.limit)
  }
}
export class GarmentMotion {
  collar = new Suspension(20, 24, 15)
  lift = new Suspension(18, 21, 10)
  left = new Suspension(9.4, 6.7, 51)
  right = new Suspension(8.4, 6.0, 51)
  red = new Suspension(11.7, 7.2, 43)
  folds = new Suspension(13, 10, 12)
  advance(p, turn, nod, dt, seconds, idle) {
    p.ribTurn = turn
    p.ribNod = nod
    breathe(p, seconds, idle)
    const x = p.torsoX + 34 * turn - 19 * p.torsoRoll
    const y = p.torsoY + 13 * nod
    p.collarX = this.collar.follow(x, dt)
    p.collarY = this.lift.follow(y, dt)
    const support = 1.32 * x + 0.6 * p.collarX - 11 * p.torsoRoll
    p.tieL = this.left.follow(support - 7 * nod, dt)
    p.tieR = this.right.follow(support + 7 * nod, dt)
    p.tieRed = this.red.follow(support + 10 * nod, dt)
    p.spreadBow = this.folds.follow(y + 0.5 * p.collarY, dt)
  }
}
// Original atlas registration shared with the UV cuts in parts.js.
export const uniformBox = [-661, 648, 1322, 1068]
export const uniformUV = [0, 0, 1448, 1086]
export const tieY = 648 + (424 * 1068) / 1086

export function torsoFrame(p, rig, h, a, b) {
  const drive = rig.bodyTurn ?? 1
  const breathing = rig.breathe ?? 1
  const fabric = rig.fabric ?? 1
  const ox = p.torsoX || 0,
    oy = p.torsoY || 0,
    lean = p.torsoRoll || 0
  const turn = (0.22 * a + 0.78 * (p.ribTurn || 0) * rig.turn) * drive
  const bend = (0.19 * b + 0.81 * (p.ribNod || 0) * rig.tilt) * drive
  const roll = lean * drive
  const airIn = (p.inhale || 0) * breathing,
    shoulders = (p.shrug || 0) * breathing
  const flutter = (p.collarX || 0) * fabric,
    rise = ((p.collarY || 0) + 2 * (airIn - shoulders)) * fabric
  const turnDepth = Math.sin(0.242 * turn)
  const ct = Math.cos(0.242 * turn)
  // A cross-section through the rib cage. The sternum projects farther
  // than the shoulder seams. Both the rotation and side bend fade by the belt.
  function rib(X, Y) {
    const freedom = step(680, 910, Y) * (1 - step(1130, 1585, Y))
    const arm = step(200, 413, Math.abs(X)),
      top = 1 - step(954, 1288, Y)
    const section = 1 - step(85, 448, Math.abs(X))
    const depth = section * (132 + 26 * step(765, 1045, Y) + 9 * airIn) - arm * 24
    const twist = turnDepth * depth + (ct - 1) * X
    const leanX = (Y - 1305) * (-0.029 * roll)
    const lift = (0.049 * roll + 0.01 * turn) * X
    const expand = X * (0.013 - 0.008 * arm) * airIn
    const breath = mix(11.5 * airIn, 12.2 * shoulders, arm * top)
    return [
      freedom * (twist + leanX + expand),
      freedom * (lift + (13 - 8 * arm) * bend - breath - 4.3 * arm * Math.abs(roll) * top),
    ]
  }
  // Chest contact uses the same moving shoulder as the clothing, before
  // cloth slip. Sample once per side rather than for every hair vertex.
  const shouldersAt = [rib(-252, 953), rib(252, 953)]
  const shoulderAt = (side) => shouldersAt[side < 0 ? 0 : 1]
  function body(X, Y) {
    const neck = 1 - step(670, 875, Y),
      upper = 1 - step(850, 1620, Y)
    const x =
      X +
      h.tx * upper -
      9 * p.z * upper +
      neck * (27 * a + 17 * p.z) +
      upper * (1 - neck) * ox +
      upper * (step(750, 1400, Y) - 0.55) * lean * 60 -
      (X * 0.026 * ox * ox) / 729
    const y =
      Y +
      (17 + p.bob) * upper +
      neck * (-83 + 41 * b) +
      X * h.s * 0.085 * upper +
      (oy + X * lean * 0.055) * upper * (1 - neck)
    const [dx, dy] = rib(X, Y)
    // The two stitched ends stay on the shoulders. Slip accumulates along
    // the stripes and peaks at the bottom of the V, where the pin is fixed.
    const lapel = step(787, 1042, Y) * (1 - step(1098, 1335, Y)) * (1 - step(36, 365, Math.abs(X)))
    return [x + dx + lapel * flutter, y + dy + lapel * (rise + flutter * X * 0.0017)]
  }
  const [cx, cy] = body(0, tieY)
  const angle = 0.073 * lean + 0.031 * p.z + 0.017 * turn - 0.0019 * flutter
  const sx = 1 - 0.052 * turn * turn
  const cs = Math.cos(angle),
    sn = Math.sin(angle)
  function ornament(part) {
    const { id, side, kind } = part
    const tip = kind === 'tail',
      loop = kind === 'loop'
    const swing = fabric * (p[id] || 0)
    const spread = (p.spreadBow || 0) * fabric
    return (X, Y) => {
      const v = Y - tieY
      const length = tip ? (id === 'tieRed' ? 282 : 336) : 157
      const f = step(21, length, v)
      const lag = tip ? swing * f : loop ? f * flutter * 0.77 : 0
      const fan = tip ? (spread * 0.86 + 4 * airIn + 4 * bend) * f : loop ? spread * 0.45 * f : 0
      // Flexible ends fall toward gravity as the shoulder line tilts.
      // Keep the jewelry rigid, and shorten the projected length on swing.
      const dx = lag + side * fan
      const x = X * sx + dx + (tip ? angle * v * 0.66 * f : 0)
      const y =
        v +
        (tip
          ? f * (spread * 0.55 + side * lag * 0.083) - (dx * dx) / (length * 2)
          : loop
            ? f * (rise * 0.65 + side * flutter * 0.34)
            : 0)
      return [cx + cs * x - sn * y, cy + sn * x + cs * y]
    }
  }
  return { body, ornament, shoulderAt, turn, angle, pin: [cx, cy] }
}
