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
  sway: 0,
  tip: 0,
  swing: 0,
  lift: 0,
  bob: 0,
  hand: 0,
  hx: -360,
  hy: 900,
  rot: 0,
  raise: 0,
  side: -1,
})
export const keys = ['左上', '上', '右上', '左', '正面', '右', '左下', '下', '右下']
export const newRig = () => ({ version: 2, groups: {}, physics: 1, turn: 1, tilt: 1 })
export const gridSize = 5
export const neutralKey = () => ({ dx: 0, dy: 0, w: 1, h: 1, offset: Array(gridSize * gridSize * 2).fill(0) })
export function parseRig(data) {
  if (![1, 2].includes(data?.version) || typeof data.groups !== 'object' || !data.groups)
    throw Error('格式不符')
  const out = newRig()
  const num = (n, min, max) => {
    if (!Number.isFinite(n) || n < min || n > max) throw Error('参数超出范围')
    return n
  }
  out.physics = num(data.physics, 0, 2)
  out.turn = num(data.turn, 0, 1.1)
  out.tilt = num(data.tilt, 0, 1.1)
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
  const h = makeHead(a, b, z, bob, mouth, !rig.groups.cap?.hidden)
  const drift = pose.sway * rig.physics,
    tip = (pose.tip ?? 0) * rig.physics,
    swing = (pose.swing ?? 0) * rig.physics,
    lift = (pose.lift ?? 0) * rig.physics
  const ws = weights(x, y)

  // Attach the features to the anterior face. Their lateral scale and their
  // depth are distinct, so the back eye recedes without flattening both eyes.
  function features(part) {
    const { side, role } = part
    const outward = a * side,
      near = Math.max(0, -outward),
      far = Math.max(0, outward)
    const open = clamp(side < 0 ? pose.l : pose.r)
    const eyeline = h.at(side * 127, 530, 223 - 58 * far - 16 * down + 7 * up)
    const sx = 1 - 0.405 * far + 0.031 * near - 0.05 * b * b,
      sy = 1 - 0.105 * b * b - 0.055 * far
    return (X, Y, u, v) => {
      const along = (X - side * 127) * side
      const radius = clamp((along + 76) / 154)
      const bow = Math.sin(Math.PI * radius)
      const closeY = 552 - (11 + 21 * smile) * bow - 8 * smile
      const shut = 1 - open
      if (role === 'iris' || role === 'spark') {
        X += pose.gx * 17 + side * (far * 3 + 3)
        Y += pose.gy * 13 + shut * 2
        if (role === 'spark') {
          X -= pose.gx * 4
          Y -= pose.gy * 3
        }
      } else if (role === 'eye' || role === 'shade') {
        Y = mix(closeY + 0.017 * (Y - 530), Y, open)
      } else if (role === 'lash') {
        const apex = 488 + 32 * (1 - bow)
        const target = closeY + (Y - apex) * (0.72 - 0.5 * smooth(500, 563, Y))
        Y = mix(Y, target, shut)
      } else if (role === 'lower') {
        Y = mix(Y, closeY + 3 + (Y - 576) * 0.3, shut)
      } else if (role === 'crease') {
        Y += shut * (34 - 23 * smile)
      } else if (role === 'brow') {
        Y += -brow * 26 - smile * 4 + along * (0.094 * brow + 0.053 * smile)
      }
      const dx = X - side * 127
      const fx = eyeline[0] + dx * sx - (Y - 530) * a * 0.064
      const fy = eyeline[1] + (Y - 530) * sy - 0.16 * a * b * dx - 0.0008 * b * dx * dx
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
          X + h.tx * upper - 9 * z * upper + neck * (27 * a + 17 * z),
          Y + 17 * upper + bob * upper + neck * (-83 + 41 * b) + X * h.s * 0.085 * upper,
        ]
      }
    if (role === 'tail')
      return (X, Y) => {
        const top = 1 - smooth(390, 1340, Y),
          wind = smooth(405, 1580, Y)
        const outer = smooth(315, 510, Math.abs(X))
        const secondary = (outer * (tip * 0.75 + side * lift * 0.27) + (1 - outer) * drift * 0.76) * wind
        return [
          X + top * (-57 * a - (Y - 440) * h.s * 0.52) + secondary + side * outer * 14 * wind * wind,
          Y + top * (bob - 39 * b + X * h.s * 0.52) + wind * lift * 0.12,
        ]
      }
    if (id === 'crown') {
      // Orthographic projection of the hair ellipsoid about the posterior pole.
      const [cx, cy] = h.at(0, 394, -103)
      const w = 1 + 0.062 * a * a,
        hh = 1 - 0.052 * b * b
      return (X, Y, u, v) => {
        const edge = 4 * u * (1 - u) * 4 * v * (1 - v)
        return h.world(cx + X * w + edge * 68 * a, cy + (Y - 376) * hh + edge * b * 49 + 15 * down)
      }
    }
    if (role === 'ear') {
      const [cx, cy] = h.at(side * (244 - 13 * Math.max(0, -side * a)), 550, -15)
      const visible = Math.max(0, -a * side),
        sx = 0.78 + 0.33 * visible
      const attach = mix(cx, h.rim(side, cy) + side * 4, smooth(0, 0.92, visible))
      return (X, Y, u, v) => h.world(attach + (u - 0.5) * 89 * sx, cy + (v - 0.5) * 133)
    }
    if (role === 'lock' || role === 'temple') {
      const near = Math.max(0, -side * a),
        isLong = role === 'lock'
      return (X, Y, u, v) => {
        const free = smooth(365, isLong ? 1310 : 700, Y)
        const lateral = side * (isLong ? 268 : 258)
        const [rootX, rootY] = h.at(lateral, 401, isLong ? 18 : 83)
        const width = 1 - 0.2 * a * a + 0.06 * near
        const inertia = isLong ? drift * 0.53 + tip * 0.59 + side * lift * 0.25 : swing * 0.36
        const xx = mix(rootX + (X - lateral) * width, X - side * 12, free)
        const yy = Y + (rootY - 401) * (1 - free)
        const [hx, hy] = h.world(xx, yy)
        return [
          mix(hx, xx + h.tx * 0.4, free) + free * inertia,
          mix(hy, yy + bob, free) + Math.abs(inertia) * 0.22 * free,
        ]
      }
    }
    if (role === 'bang') {
      return (X, Y, u, v) => {
        const along = smooth(80, 442, Y)
        const depth =
          53 + along * 254 - (0.00043 + 0.00092 * along) * (X * X - Math.max(0, Math.abs(X) - 266) ** 2)
        const [hx, hy] = h.at(X, Y, depth)
        // Separate strands pivot about their roots. The roots and tips do not
        // receive the same angular acceleration or share a single spring.
        const fall = smooth(376, side && flex < 1 ? 667 : 535, Y)
        const damp = fall * flex
        const dX = damp * (swing * 0.49 + side * lift * 0.13 + drift * 0.061) - a * down * fall * 19
        const dY = damp * (lift * 0.23 + 0.13 * Math.abs(swing))
        const px =
          hx +
          X * 0.016 * a * a -
          57 * a * (1 - along) * b -
          a * along * (15 + Math.max(0, (Math.sign(a) * X) / 350) * 24 + 17 * up)
        const py =
          hy - (12 * b + 34 * down) * (1 - along) - along * down * 28 + Math.abs(X) * 0.00012 * X * a * b
        return h.world(px + dX, py + dY)
      }
    }
    if (role === 'brooch') {
      const [x0, y0] = h.at(-320, 340, 126)
      const width = 1 + 0.36 * a
      return (X, Y, u, v) => {
        const tip = smooth(450, 765, Y) * flex
        return h.world(
          x0 + (X + 337) * width + tip * (drift * 0.36 + swing * 0.25),
          y0 + (Y - 340) + tip * lift * 0.2,
        )
      }
    }
    if (role === 'flush') {
      const [cx, cy] = h.at(side * 148, 606, 201 - 58 * Math.max(0, a * side))
      return (X, Y, u, v) => h.world(cx + (u - 0.5) * 147 * (1 - 0.34 * side * a), cy + (v - 0.5) * 127)
    }
    if (role === 'mouth' || id === 'nose') {
      const lip = role === 'mouth'
      const [cx, cy] = h.at(
        0,
        lip ? 674 - 14 * down + 8 * up : 606 - 7 * down + 21 * up,
        lip ? 241 - 16 * down : 275 - 9 * up,
      )
      return (X, Y, u, v) =>
        h.world(
          cx + X * (1 - 0.145 * a * a) - (Y - (lip ? 674 : 606)) * 0.105 * a,
          cy + (Y - (lip ? 674 : 606)) * (1 - 0.16 * b * b) - X * 0.096 * a * b,
        )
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
