import { mouthShape } from './mouth.js'
import { relief, contextZ, maps } from './relief.js'
import { parts } from './parts.js'
import { makeHead } from './volume.js'
export { parts }
// Units are model pixels. Positive X is screen right, positive Y is down.
// Texture rectangles reference the unmodified source atlases, never the stage.
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v))
export const mix = (a, b, t) => a + (b - a) * t
export function smooth(a, b, x) {
  const t = clamp((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}
export const rest = () => ({
  x: 0,
  y: 0,
  z: 0,
  l: 1,
  r: 1,
  mouth: 0,
  smile: 0.24,
  brow: 0,
  gx: 0,
  gy: 0,
  round: 0,
  tongue: 0,
  sway: 0,
  tip: 0,
  swing: 0,
  lift: 0,
  lagL1: 0,
  lagL2: 0,
  lagL3: 0,
  lagR1: 0,
  lagR2: 0,
  lagR3: 0,
  bob: 0,
  torsoX: 0,
  torsoY: 0,
  torsoRoll: 0,
  sail: 0,
  followEyeX: 0,
  followEyeY: 0,
  hand: 0,
  hx: -360,
  hy: 900,
  rot: 0,
  raise: 0,
  side: -1,
})
export const keys = ['左上', '上', '右上', '左', '正面', '右', '左下', '下', '右下']
export const newRig = () => ({
  version: 4,
  groups: {},
  physics: 1,
  turn: 1,
  tilt: 1,
  trim: 0.83,
  relight: 0.68,
  lightX: -0.53,
  lightY: 0.61,
})
export const gridSize = 5
export const neutralKey = () => ({ dx: 0, dy: 0, w: 1, h: 1, offset: Array(gridSize * gridSize * 2).fill(0) })
export function parseRig(data) {
  if (![1, 2, 3, 4].includes(data?.version) || typeof data.groups !== 'object' || !data.groups)
    throw Error('格式不符')
  const out = newRig()
  const num = (n, min, max) => {
    if (!Number.isFinite(n) || n < min || n > max) throw Error('参数超出范围')
    return n
  }
  out.physics = num(data.physics, 0, 2)
  out.turn = num(data.turn, 0, 1.1)
  out.tilt = num(data.tilt, 0, 1.1)
  if (data.version >= 3) {
    out.trim = num(data.trim, 0, 1)
    out.relight = num(data.relight, 0, 1)
    out.lightX = num(data.lightX, -1, 1)
    out.lightY = num(data.lightY, -1, 1)
  }
  for (const { id } of parts) {
    const g = data.groups[id]
    if (!g) continue
    const group = (out.groups[id] = { hidden: !!g.hidden, shapes: {} })
    for (let i = 0; i < 9; i++) {
      const s = g.shapes?.[i]
      if (!s) continue
      if (!Array.isArray(s.offset) || s.offset.length !== 50) throw Error('网格尺寸异常')
      group.shapes[i] = {
        dx: num(s.dx, -200, 200),
        dy: num(s.dy, -200, 200),
        w: num(s.w, 0.5, 1.5),
        h: num(s.h, 0.5, 1.5),
        offset: s.offset.map((p) => num(p, -150, 150)),
      }
    }
  }
  return out
}
// Partition of unity over the 3 × 3 pose grid. Independent corrections at all four corners.
export function weights(x, y) {
  const rows = [Math.max(0, -y), 1 - Math.abs(y), Math.max(y, 0)],
    cols = [Math.max(0, -x), 1 - Math.abs(x), Math.max(x, 0)]
  return rows.flatMap((row) => cols.map((col) => row * col))
}
function blendKeys(group, weights) {
  if (!group) return null
  let k
  for (let i = 0; i < 9; i++) {
    const s = group.shapes[i],
      f = weights[i]
    if (!s || !f) continue
    k ??= neutralKey()
    k.dx += s.dx * f
    k.dy += s.dy * f
    k.w += (s.w - 1) * f
    k.h += (s.h - 1) * f
    for (let j = 0; j < 50; j++) k.offset[j] += s.offset[j] * f
  }
  return k
}
function lattice(k, u, v) {
  const col = Math.min(3, Math.floor(u * 4)),
    row = Math.min(3, Math.floor(v * 4)),
    a = u * 4 - col,
    b = v * 4 - row
  const val = (i) => mix(mix(k[i], k[i + 2], a), mix(k[i + 10], k[i + 12], a), b)
  const i = 2 * (row * 5 + col)
  return [val(i), val(i + 1)]
}
export function frame(pose, rig) {
  const { x, y, z, bob, smile, mouth, brow } = pose
  const a = x * rig.turn,
    b = y * rig.tilt,
    up = Math.max(0, -b),
    down = Math.max(0, b)
  const trim = (rig.trim ?? 0.83) * smooth(0.08, 1.04, Math.abs(a))
  const h = makeHead(a, b, z, bob, mouth, !rig.groups.cap?.hidden)
  const drift = pose.sway * rig.physics,
    tip = (pose.tip ?? 0) * rig.physics,
    swing = (pose.swing ?? 0) * rig.physics,
    lift = (pose.lift ?? 0) * rig.physics
  const ws = weights(x, y)
  const ox = pose.torsoX ?? 0,
    oy = pose.torsoY ?? 0,
    lean = pose.torsoRoll ?? 0
  const sail = (pose.sail ?? 0) * rig.physics
  const parting = h.anchor('part')
  const basePart = h.at(0, 107, 53)
  const nod = down * down
  const lips = mouthShape(pose)
  const measured = maps.clayLandmarks
  const separation = (measured.bang - measured.eye) * 1.5
  function strand(side, t) {
    const key = side < 0 ? 'lagL' : 'lagR',
      s = 1 - t
    const p1 = pose[key + 1] || 0,
      p2 = pose[key + 2] || 0,
      p3 = pose[key + 3] || 0
    return rig.physics * (3 * t * s * s * p1 + 3 * t * t * s * p2 + t * t * t * p3)
  }

  // Attach the features to the anterior face. Their lateral scale and their
  // depth are distinct, so the back eye recedes without flattening both eyes.
  function features(part) {
    const { side, role } = part
    const outward = a * side,
      near = Math.max(0, -outward),
      far = Math.max(0, outward)
    const open = clamp(side < 0 ? pose.l : pose.r) * (1 - 0.17 * nod - 0.06 * far * nod)
    const eyeline = h.anchor('eye', side)
    const sx = 1 - 0.345 * far - 0.088 * far * far + 0.044 * near - 0.04 * b * b,
      sy = 1 - 0.088 * b * b - 0.072 * far
    return (X, Y, u, v) => {
      const along = (X - side * 127) * side
      const radius = clamp((along + 76) / 154)
      const bow = Math.sin(Math.PI * radius)
      const closeY = 558 - (5 + 26 * smile) * bow - 12 * smile
      const shut = 1 - open
      if (role === 'iris' || role === 'spark') {
        X += (pose.gx + (pose.followEyeX || 0)) * (18 - far * 4) + side * 3
        Y += (pose.gy + (pose.followEyeY || 0)) * 12
        if (role === 'spark') {
          X -= pose.gx * 5 + 7 * a + rig.lightX * 4
          Y -= pose.gy * 3 + 4 * b + rig.lightY * 2
        }
      } else if (role === 'eye' || role === 'shade') {
        Y = mix(closeY + 0.017 * (Y - 530), Y + (bow * 8.7 - 2.9) * smooth(533, 579, Y), open)
      } else if (role === 'lash') {
        const apex = 488 + 32 * (1 - bow)
        const target = closeY + 0.7 * (Y - apex) - 0.55 * Math.max(0, Y - 510)
        Y = mix(Y, target, shut)
      } else if (role === 'lower') {
        Y = mix(Y + 6.1 * bow, closeY + 3 + (Y - 576) * 0.3, shut)
      } else if (role === 'crease') {
        Y += shut * (34 - 23 * smile)
      } else if (role === 'brow') {
        Y += -brow * 29 - smile * 6 + along * (0.14 * brow + 0.053 * smile) - 4 * near + down * 3
      }
      const dx = X - side * 113,
        dy = Y - 540.5
      const fx = eyeline[0] + dx * sx - 0.00085 * a * dx * dx - dy * a * (0.034 + 0.031 * b)
      const fy =
        eyeline[1] + dy * sy - 0.131 * a * b * dx - 0.00079 * b * dx * dx + 0.00032 * side * a * dx * dx
      return h.world(fx, fy)
    }
  }
  function build(part) {
    const { id, role, side, flex } = part
    if (part.ocular) return features(part)
    if (id === 'face') return (X, Y, u, v) => h.face(u, v)
    if (id === 'chin') return (X, Y, u, v) => h.underside(u, v)
    if (id === 'shadow') {
      const [midX, midY] = h.world(43 * a, h.maxY)
      return (X, Y, u, v) => [midX * 0.5 + X, midY + v * 123 - 22 - 0.00085 * X * X + X * h.s * 0.44]
    }
    if (role === 'body')
      return (X, Y) => {
        const neck = 1 - smooth(670, 875, Y),
          upper = 1 - smooth(850, 1620, Y)
        return [
          X +
            h.tx * upper -
            9 * z * upper +
            neck * (27 * a + 17 * z) +
            upper * (1 - neck) * ox +
            upper * (smooth(750, 1400, Y) - 0.55) * lean * 60 -
            (X * 0.026 * ox * ox) / 729,

          Y +
            17 * upper +
            bob * upper +
            neck * (-83 + 41 * b) +
            X * h.s * 0.085 * upper +
            (oy + X * lean * 0.055) * upper * (1 - neck),
        ]
      }
    if (role === 'tail')
      return (X, Y) => {
        const top = 1 - smooth(390, 1340, Y),
          wind = smooth(405, 1580, Y)
        const outer = smooth(315, 510, Math.abs(X))
        const tucked = smooth(0, 255, -a * X) * trim * top
        const secondary = (outer * (tip * 0.75 + side * lift * 0.27) + (1 - outer) * drift * 0.76) * wind
        return [
          X * (1 - 0.065 * tucked) +
            top * ((-57 + 42 * trim) * a - (Y - 440) * h.s * 0.52) +
            secondary +
            side * outer * 14 * wind * wind +
            outer * 0.39 * strand(side, wind) +
            (1 - top) * ox * 0.64,
          Y + top * (bob - 39 * b + X * h.s * 0.52) + wind * lift * 0.12,
        ]
      }
    if (id === 'crown') {
      // Orthographic projection of the hair ellipsoid about the posterior pole.
      const [cx, cy] = h.at(0, 394, -103 + 68 * trim)
      const w = 1 + 0.062 * a * a - 0.18 * trim,
        hh = 1 - 0.052 * b * b - 0.063 * trim
      return (X, Y, u, v) => {
        const edge = 4 * u * (1 - u) * 4 * v * (1 - v)
        return h.world(
          cx + X * w + edge * (68 - 32 * trim) * a,
          cy + (Y - 376) * hh + edge * b * 49 + 15 * down + 27 * down * (1 - smooth(0, 0.44, v)),
        )
      }
    }
    if (role === 'ear') {
      const [cx, cy] = h.anchor('ear', side)
      const visible = Math.max(0, -a * side),
        sx = 0.78 + 0.33 * visible
      const attach = mix(cx, h.rim(side, cy) + side * 4, 0.88 * smooth(0.15, 0.92, visible))
      return (X, Y, u, v) => h.world(attach + (u - 0.5) * 89 * sx, cy + (v - 0.5) * 133)
    }
    if (role === 'silk') {
      // The same pair was extracted in one atlas. Pin both roots behind the
      // main hair, letting the tips separate at slightly different phases.
      const near = Math.max(0, -side * a),
        far = Math.max(0, side * a)
      return (X, Y, u, v) => {
        const free = smooth(0.04, 1, v)
        const root = h.at(263 * side, 252, 110)
        const fall = Math.sin(Math.PI * v)
        const arc = side * (20 + 13 * near) * fall
        const posX =
          root[0] +
          (X - 267 * side) * (0.85 - 0.18 * far) +
          arc +
          (12 * side + 38 * a) * free -
          side * far * (28 + 22 * down + (16 + 30 * down) * free)
        const posY = root[1] + (Y - 252) * (1 - 0.055 * b * b) + lift * free * 0.24
        const [hx, hy] = h.world(posX, posY)
        return [
          hx + 0.53 * strand(side, free) + free * swing * 0.21,
          hy - Math.abs(strand(side, free)) * 0.076,
        ]
      }
    }
    if (role === 'lock' || role === 'temple' || role === 'trailing') {
      const near = Math.max(0, -side * a),
        isLong = role !== 'temple',
        trail = role === 'trailing'
      return (X, Y, u, v) => {
        const free = smooth(365, isLong ? 1310 : 700, Y)
        const lateral = side * (isLong ? 268 : 258)
        const [rootX, rootY] = h.at(lateral, 401, isLong ? 18 : 83)
        const width = 1 - 0.2 * a * a + 0.06 * near - trim * near * 0.093
        const inertia = isLong ? drift * 0.26 + tip * 0.28 + side * lift * 0.17 : swing * 0.36
        const lag = strand(side, free) * (trail ? 1.24 : isLong ? 0.92 : 0.23)
        const outerSwing = trail ? 13 * side * Math.sin(v * Math.PI) + (0.36 * tip - 0.14 * swing) * free : 0
        const xx = mix(rootX + (X - lateral) * width, X - side * 12, free)
        const yy = Y + (rootY - 401) * (1 - free)
        const [hx, hy] = h.world(xx, yy)
        return [
          mix(hx, xx + h.tx * 0.4, free) + free * inertia + lag + outerSwing + ox * free * 0.76,
          mix(hy, yy + bob, free) + Math.abs(inertia) * 0.18 * free - (lag * lag) / 1150,
        ]
      }
    }
    if (role === 'bang' || role === 'cheekLock') {
      return (X, Y, u, v) => {
        const along = smooth(80, 442, Y)
        const depth =
          53 + along * 254 - (0.00043 + 0.00092 * along) * (X * X - Math.max(0, Math.abs(X) - 223) ** 2)
        const u0 = (X + 375) / 750,
          v0 = (Y + 2) / 719
        const height = relief(u0, v0)
        // Calibrate depth to the full clay model. The isolated pass supplies
        // high-frequency variation only, never the distance to the forehead.
        const macro = 223 + separation + 1.43 * (contextZ(u0, v0) - measured.bang)
        const membership = smooth(70, 324, Y) * (1 - smooth(220, 346, Math.abs(X)))
        const coarse = 0.38 * clamp(macro - depth, -32, 32) * membership
        const [hx, hy] = h.at(X, Y, depth + (coarse + 0.63 * height) * (1 - 0.93 * smooth(84, 220, X * a)))
        // Separate strands pivot about their roots. The roots and tips do not
        // receive the same angular acceleration or share a single spring.
        const fall = smooth(376, (side && flex < 1) || role === 'cheekLock' ? 667 : 535, Y)
        const fine = id === 'threadL' || id === 'threadR'
        const child = role === 'cheekLock' || fine
        const parent = (side < 0 ? 0.74 : 0.78) * smooth(376, 667, Y)
        const damp = child ? parent : fall * flex
        const dX =
          damp * (swing * 0.49 + side * lift * 0.13 + drift * 0.061) - a * down * fall * 30 - a * fall * 6
        const dY = damp * (lift * 0.23 + 0.13 * Math.abs(swing))
        const px =
          hx +
          X * 0.016 * a * a -
          57 * a * (1 - along) * b -
          a * along * (15 + Math.max(0, (Math.sign(a) * X) / 350) * 24 + 17 * up)
        const py =
          hy - (12 * b + 31 * down) * (1 - along) - along * down * 19 + Math.abs(X) * 0.0001 * X * a * b
        // A fine offshoot inherits the main lock's motion at its root;
        // cap the additional travel by the projected width of the strand.
        const lengthScale = 9 * (1 - 0.44 * Math.max(0, side * a))
        const detail =
          role === 'cheekLock'
            ? 0.35 * strand(side, v) + side * 4 * smile + 0.28 * swing
            : fine
              ? 0.18 * tip + 0.3 * swing
              : 0
        const tipMotion = child ? lengthScale * Math.tanh(detail / lengthScale) * smooth(0.08, 0.99, v) : 0
        const root =
          (1 - smooth(115, 370, Y)) * (1 - smooth(0, 425, Math.abs(X))) * (0.54 + 0.46 * smooth(8, 115, Y))
        const shift =
          (parting[0] - basePart[0] + 57 * a * b) * root * (1 - 0.28 * down * (1 - smooth(10, 108, Y)))
        const lower =
          root * (parting[1] - basePart[1] + (12 * b + 31 * down)) * (0.54 + 0.46 * smooth(22, 100, Y)) +
          21 * down * a * a * (1 - smooth(0, 170, Y))
        return h.world(px + dX + tipMotion + shift, py + dY + lower)
      }
    }
    if (role === 'brooch') {
      const [x0, y0] = h.at(-320 + 25 * trim, 340, 128)
      const width = 1 + 0.36 * a
      return (X, Y, u, v) => {
        const tip = smooth(450, 765, Y) * flex
        return h.world(
          x0 + (X + 337) * width + tip * (drift * 0.36 + swing * 0.25 + sail * 0.25),
          y0 + (Y - 340) + tip * lift * 0.2,
        )
      }
    }
    if (role === 'flush') {
      const [cx, cy] = h.at(side * 137, 601, 206 - 42 * Math.max(0, a * side) - 23 * Math.max(0, -a * side))
      return (X, Y, u, v) => h.world(cx + (u - 0.5) * 147 * (1 - 0.34 * side * a), cy + (v - 0.5) * 127)
    }
    if (role === 'mouth' || id === 'nose') {
      const lip = role === 'mouth'
      const [cx, cy] = h.anchor(lip ? 'lip' : 'nose')
      return (X, Y, u, v) => {
        const [lx, ly] = lip ? lips.point(id, u, v) : [X, Y - 606]
        return h.world(
          cx + lx * (1 - 0.18 * a * a) - 0.00121 * a * lx * lx - ly * (0.13 - 0.067 * b) * a,
          cy + ly * (1 - 0.19 * b * b) - lx * 0.115 * a * b - lx * lx * 0.00083 * b,
        )
      }
    }
    if (id === 'hand')
      return (X, Y, u, v) => {
        const { side, rot, raise, hx, hy } = pose
        const forearm = clamp((v - 0.39) / 0.61),
          angle = rot + side * 0.3 * (1 - raise)
        const x = side === 1 ? -X : X
        const px = hx + x * Math.cos(angle) - Y * Math.sin(angle)
        const py = hy + Y * Math.cos(angle) + 740 * (1 - raise) + x * Math.sin(angle)
        if (v < 0.39) return [px, py]
        const cuff = hy + 740 * (1 - raise) + x * Math.sin(angle)
        return [
          mix(hx + x * Math.cos(angle), side * 396 + x * 1.07, forearm),
          mix(cuff, Math.max(1580, hy + 740 * (1 - raise) + 280), forearm),
        ]
      }
    throw Error('Unknown layer ' + id)
  }
  return (part) => {
    const {
      box: [x, y, w, h],
      id,
    } = part
    const k = blendKeys(rig.groups[id], ws)
    const project = build(part)
    return (u, v) => {
      let [px, py] = project(x + w * u, y + h * v, u, v)
      if (k) {
        const [i, j] = lattice(k.offset, u, v)
        px += k.dx + i + (u - 0.5) * w * (k.w - 1)
        py += k.dy + j + (v - 0.5) * h * (k.h - 1)
      }
      return [px, py]
    }
  }
}
export class Spring {
  value = 0
  velocity = 0
  goal = 0
  advance(goal, dt) {
    this.goal = goal
    for (let t = Math.min(0.1, dt); t > 0; t -= 0.008) {
      const step = Math.min(t, 0.008)
      this.velocity += (112 * (goal - this.value) - 12 * this.velocity) * step
      this.value += this.velocity * step
    }
    return clamp(this.value - goal, -75, 75)
  }
}
