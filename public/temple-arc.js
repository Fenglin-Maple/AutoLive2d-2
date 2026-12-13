// Additional movable surfaces for the turn study. They are separate from
// the V13 editing cages and are normally hidden at a frontal pose.
const sat = (t) => Math.max(0, Math.min(1, t))
const fade = (l, r, t) => {
  const k = sat((t - l) / (r - l))
  return k * k * (3 - 2 * k)
}
const mix = (a, b, t) => a + (b - a) * t
export const templeSheets = []
for (const [kind, title] of [
  ['panel', '发旋底发'],
  ['tendril', '卷鬓'],
  ['ribbon', '发旋游丝'],
]) {
  for (const side of [-1, 1]) {
    const left = side < 0,
      main = kind === 'panel',
      curl = kind === 'tendril'
    const box = main ? [0, 0, 360, 675] : curl ? [149, 256, 167, 405] : [0, 0, 250, 186]
    templeSheets.push({
      id: kind + (left ? 'L' : 'R'),
      group: '发旋至鬓角',
      name: (left ? '左' : '右') + title,
      role: 'templeArc',
      kind,
      side,
      box,
      uv: main
        ? left
          ? [0, 0, 532, 978]
          : [532, 0, 1024, 978]
        : [left ? 0 : 432, curl ? 576 : 0, left ? 432 : 864, curl ? 1152 : 405],
      atlas: main ? 'arcsides' : 'arcdetails',
      n: main ? 22 : 14,
      m: main ? 44 : 26,
      effect: main ? 85 : curl ? 86 : 87,
    })
  }
}
export function pieceUV(part, u, v) {
  const [x, y, l, b] = part.uv
  const row = mix(y, b, v)
  if (part.kind !== 'panel') return [mix(x, l, u), row]
  // The inner cut runs from x=532 down to x=519 at the parting.
  const mid = 532 - 13 * sat((row - 79) / 65)
  return [part.side < 0 ? u * mid : mix(mid, l, u), row]
}
export function templeExposure(part, p, rig) {
  const near = fade(0.025, 0.73, -p.x * rig.turn * part.side)
  const strength = (rig.templeWrap ?? 0) * near
  if (part.kind === 'panel') return strength
  return strength * (rig.templeDetails === false ? 0 : 1)
}
// Support of a rotated transverse ellipse in the camera's lateral
// direction. At a grazing angle, the rear quadrant becomes visible.
// The projection also returns the accompanying vertical displacement.
export function supportProfile(h) {
  const [x, y] = h.at(0, 430, 0),
    px = h.at(1, 430, 0),
    pz = h.at(0, 430, 1)
  const xx = px[0] - x,
    xy = px[1] - y,
    zx = pz[0] - x,
    zy = pz[1] - y
  return (rx, rz) => {
    const r = Math.hypot(rx * xx, rz * zx)
    return [r, (rx * rx * xx * xy + rz * rz * zx * zy) / r]
  }
}
export function templeProjector(h, part, p, rig) {
  const side = part.side,
    kind = part.kind
  const a = p.x * rig.turn,
    b = p.y * rig.tilt
  const near = Math.max(0, -a * side),
    far = Math.max(0, a * side)
  const support = supportProfile(h)
  const z0 = h.at(0, 430, 0),
    z1 = h.at(0, 430, 1)
  const dx = z1[0] - z0[0],
    dy = z1[1] - z0[1]
  const ribbon = kind === 'ribbon',
    curl = kind === 'tendril'
  const recess = (rig.partingDepth ?? 0) * fade(0.04, 0.83, near) * (ribbon ? 36 : 31)
  const lag = (p[side < 0 ? 'lagL2' : 'lagR2'] || 0) * rig.physics
  const flick = (p.flyaway || 0) * rig.physics
  return (X, Y, u, v) => {
    const q = side === 1 ? u : 1 - u
    const yy = ribbon ? Y - 32 : curl ? Y - 8 : Y
    const spread = fade(0, 320, yy)
    const rx = 258 + 51 * spread,
      rz = 215 + 49 * spread
    const [edge, rise] = support(rx, rz)
    const hub = (ribbon ? 78 : curl ? 56 : 48 + 25 * fade(168, 395, yy)) + 28 * fade(400, 665, yy)
    const [cx, cy] = h.at(0, yy, hub)
    const local = side > 0 ? X : part.box[0] + part.box[2] * q
    const dist = ribbon ? local * 1.2 - 23 : curl ? local * 1.09 - 29 : local * (side < 0 ? 0.945 : 1.01)
    const w = dist / rx
    const depth = ((ribbon ? 92 : curl ? 52 : 88 + 24 * spread) * (1 - w * w)) / (0.74 + 0.26 * w * w)
    const rest = fade(214, 626, yy),
      top = 1 - fade(0, 210, yy)
    const feed = (curl ? 0.39 : 0.18) * rest * lag + (ribbon ? 0.15 : 0.03) * flick * fade(0, 0.93, v)
    const force = rest * side * (curl ? 4 : 1) * (1 + 0.65 * near)
    const x = cx + side * edge * w + depth * dx + feed + force
    const y =
      cy +
      side * rise * w +
      depth * dy +
      top * ((ribbon ? 9 : 15) - b * 31 + 12 * Math.max(0, b)) +
      rest * (3 + 7 * far)
    // Seat the duplicate top strokes inside the new crest. Follow the
    // crown in depth but keep the original arc below the front opening.
    const tuck = recess * (1 - fade(10, 137, yy))
    return h.world(x - 0.82 * tuck * dx, y + tuck * (1 - 0.77 * dy))
  }
}
// Move the original painted temple and its fine overlay around the same
// section. Both the lateral push and the tip follow disappear at rest.
export function templeFollow(head, a, gain) {
  if (!gain || a === 0) return null
  const support = supportProfile(head)
  const o = head.at(0, 430, 0),
    d = head.at(0, 430, 1)
  return (side, t, fine) => {
    const near = Math.max(0, -side * a)
    const span = fade(-0.12, 0.42, t) * (1 - 0.78 * fade(0.68, 1, t))
    const width = fine ? 288 : 255
    const [x, y] = support(width, fine ? 188 : 198)
    const strength = gain * span * (0.45 + 0.55 * near)
    const recess = fine ? 26 : 31
    return [
      strength * (side * (x - width * head.cy) * 0.34 - (d[0] - o[0]) * recess),
      strength * (side * y * 0.26 - (d[1] - o[1]) * recess * Math.abs(a) * 0.54),
    ]
  }
}
// Follow the outer silhouette into the temple. Use the same field on
// the cap, outer fringe and side window, avoiding a seam at either join.
export function templeBend(head, a, b, amount) {
  if (!amount || !a) return null
  const o = head.at(0, 430, 0),
    z = head.at(0, 430, 1)
  const dx = z[0] - o[0],
    dy = z[1] - o[1]
  const sweep = (1 - 0.46 * fade(0.26, 1.1, Math.abs(b))) * amount
  return (X, Y, x, y) => {
    if (Y <= 139 || Y >= 604 || Math.abs(X) <= 107) return [x, y]
    const wrap = fade(107, 272, Math.abs(X)) * fade(139, 320, Y) * (1 - fade(339, 604, Y))
    const approach = fade(0, 143, -a * X)
    const volume = wrap * sweep * (6 + 36 * approach)
    return [x - dx * volume, y - (dy * 0.66 + Math.abs(a) * 0.09) * volume]
  }
}

export function frontStack(parts) {
  return [...templeSheets, ...parts.filter((p) => p.role === 'cheekLock' || p.role === 'bang')]
}
