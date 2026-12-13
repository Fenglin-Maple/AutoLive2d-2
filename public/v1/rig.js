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
  bob: 0,
  hand: 0,
  hx: -360,
  hy: 900,
  rot: 0,
  raise: 0,
  side: -1,
})
export const keys = ['左上', '上', '右上', '左', '正面', '右', '左下', '下', '右下']
export const parts = [
  // id, name, texture, destination xywh, source x0 y0 x1 y1, grid cols & rows
  ['back', '后发', 'back', [-568, 44, 1136, 1690], null, 28, 36],
  ['body', '衣身与颈部', 'body', [-661, 648, 1322, 1068], null, 20, 28],
  ['left', '左侧长发', 'locks', [-386, 188, 237, 1150], [351, 0, 665, 1402], 12, 32],
  ['right', '右侧长发', 'locks', [149, 188, 237, 1150], [793, 0, 1107, 1402], 12, 32],
  ['face', '脸型与耳朵', 'face', [-360, 132, 731, 671], null, 32, 36],
  ['eyeL', '画面左眼', 'eyes', [-238, 462, 196, 137], [142, 93, 660, 469], 24, 16],
  ['eyeR', '画面右眼', 'eyes', [42, 462, 196, 137], [876, 93, 1394, 469], 24, 16],
  ['nose', '鼻尖', 'ink', [-24, 587, 48, 48], [0, 0, 96, 96], 4, 4],
  ['lip', '口型', 'ink', [-96, 624, 192, 120], [0, 136, 384, 376], 10, 8],
  ['cap', '刘海与发顶', 'fringe', [-375, -1, 750, 719], null, 36, 32],
  ['browL', '左眉', 'ink', [-212, 396, 150, 50], [100, 0, 400, 100], 12, 4],
  ['browR', '右眉', 'ink', [62, 396, 150, 50], [100, 0, 400, 100], 12, 4],
  ['pin', '金羽发饰', 'locks', [-502, 38, 212, 746], [0, 46, 349, 1308], 12, 24],
  ['hand', '手部', 'hands', [-180, -300, 350, 765], [26, 0, 600, 1390], 12, 32],
].map(([id, name, atlas, box, uv, n, m]) => ({ id, name, atlas, box, uv, n, m }))
export const newRig = () => ({ version: 1, groups: {}, physics: 1, turn: 1, tilt: 1 })
export const gridSize = 5
export const neutralKey = () => ({ dx: 0, dy: 0, w: 1, h: 1, offset: Array(gridSize * gridSize * 2).fill(0) })
export function parseRig(data) {
  if (data?.version !== 1 || typeof data.groups !== 'object' || !data.groups) throw Error('格式不符')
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
    b = y * rig.tilt
  const yaw = a * 0.62,
    pitch = b * 0.435,
    roll = z * 0.385
  const sinX = Math.sin(yaw),
    cosX = Math.cos(yaw),
    sinY = Math.sin(pitch),
    cosY = Math.cos(pitch)
  const c = Math.cos(roll),
    s = Math.sin(roll)
  const follow = a * 30,
    drift = pose.sway * rig.physics
  const ws = weights(x, y)
  function skull(px, py, d, followRoll = 1) {
    // Rotate the curved surface about the cranium, then roll about the upper neck.
    const x = px * cosX + d * sinX
    const y = (py - 442) * cosY + (d * cosX - px * sinX * 0.67) * sinY + 442
    const tx = c * x - s * (y - 600),
      ty = s * x + c * (y - 600) + 600
    return [mix(x, tx, followRoll) + follow, mix(y, ty, followRoll) + bob + 17 * b]
  }
  function project(id, X, Y, u, v) {
    const side = ['eyeL', 'browL', 'left'].includes(id) ? -1 : 1
    if (id === 'body') {
      const neck = 1 - smooth(670, 880, Y),
        upper = 1 - smooth(860, 1620, Y)
      return [
        X + follow * (0.85 * upper + 0.85 * neck) - 12 * z * neck,
        Y + 16 * upper + bob * upper + neck * (-74 + 56 * b),
      ]
    }
    if (id === 'back') {
      const top = 1 - smooth(420, 1400, Y)
      const wind = smooth(370, 1630, Y)
      return [
        X + top * (follow - 52 * a - (Y - 405) * s * 0.55) + wind * drift * 0.95,
        Y + bob * top - 26 * b * top + X * s * top * 0.53,
      ]
    }
    if (id === 'left' || id === 'right') {
      const low = smooth(380, 1325, Y),
        d = side * a
      const width = 1 - 0.095 * a * a
      return [
        X * width +
          follow +
          56 * a * (1 - low) +
          26 * a * low +
          drift * low * 1.15 -
          (Math.min(Y, 685) - 600) * s * (1 - low),
        Y + (X * s + 35 * b - 42 * b * d) * (1 - low) + bob + 12 * low * d + Math.abs(drift) * low * 0.13,
      ]
    }
    if (id === 'face') {
      // The jaw travels with the muzzle. Silhouette stays round at the temples.
      const jaw = smooth(510, 790, Y),
        ch = smooth(670, 778, Y)
      const radial = Math.abs(X) / 352
      const front = clamp(1 - radial ** 2 + Math.max(0, radial - 0.58) ** 2)
      const depth = (136 + 64 * jaw) * front
      const [dx, dy] = skull(X, Y + ch * mouth * 11 - (1 - smooth(140, 415, Y)) * Math.min(0, b) * 60, depth)
      return [
        dx + X * 0.105 * a * a * (1 - jaw),
        dy - 8 * ch * (1 - cosY) * 5 - (b > 0 ? 16 : 31) * b * ch + Math.max(0, -b) * 0.00023 * X * X * jaw,
      ]
    }
    if (id === 'cap') {
      const front = clamp(1 - (X / 395) ** 2),
        down = smooth(50, 468, Y)
      const shell = front * (52 + down * 226)
      const [dx, dy] = skull(X, Y, shell)
      return [
        dx + X * 0.152 * a * a * (1 - 0.57 * down) + drift * down * down * 0.19,
        dy - 24 * b * (1 - down) + 18 * b * down + drift * X * 0.00032 * down,
      ]
    }
    if (id === 'pin') {
      const angle = a * 0.91
      const wing = smooth(410, 805, Y)
      const center = -322 + 84 * Math.max(angle, 0) + 81 * Math.max(angle, 0) ** 2 - 22 * Math.max(-angle, 0)
      const px = center + (X + 337) * (1 + 0.35 * angle) + wing * drift * 0.7
      const py = Y + 10 + b * 54 + sinX * sinY * 134
      return [follow + px * c - (py - 600) * s, px * s + (py - 600) * c + 600 + bob]
    }
    if (id === 'hand') {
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
    if (id.startsWith('eye') || id.startsWith('brow')) {
      if (id.startsWith('eye')) {
        const open = side < 0 ? pose.l : pose.r
        const fade = smooth(0.05, 0.35, open)
        const gaze = smooth(0, 0.28, u) * smooth(1, 0.72, u) * smooth(0, 0.34, v) * smooth(1, 0.65, v)
        X += gaze * pose.gx * 13 * fade
        Y += gaze * pose.gy * 9 * fade
        const h = fade * (0.19 + 0.81 * open) + (1 - fade) * 0.89
        Y = 537 + (Y - 537) * h + (1 - open) * 12 - (1 - fade) * smile * 12
      } else {
        Y += -brow * 26 - smile * 4 + (u - 0.5) * side * (brow * 16 + smile * 6)
      }
      const outward = side * a
      const center = side * 129
      const squish = 1 - 0.21 * Math.max(outward, 0) + 0.19 * Math.max(-outward, 0)
      const local = (X - center) * squish
      return skull(center + local, Y, 217 - 0.17 * side * local - 14 * Math.max(0, outward))
    }
    // Foreshorten the lower face in downward poses, leaving room for a fully open jaw.
    const down = Math.max(0, b)
    if (id === 'lip')
      return skull(X, Y + mouth * 2 - down * (13 + mouth * 6 + (Y - 675) * 0.12), 230 - 12 * down)
    return skull(X, Y - 11 * down, 279 - 14 * down)
  }
  return (part) => {
    const {
      box: [x, y, w, h],
      id,
    } = part
    const k = blendKeys(rig.groups[id], ws)
    return (u, v) => {
      let [px, py] = project(id, x + w * u, y + h * v, u, v)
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
