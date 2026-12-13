// Extra perspective on the pitched head. Distances below are model
// units before roll, except for the explicitly marked atlas rows.
const sat = (t) => Math.max(0, Math.min(1, t))
function step(l, r, x) {
  const t = sat((x - l) / (r - l))
  return t * t * (3 - 2 * t)
}
export function opening(side, a, b, rig) {
  const center = 1 - step(0.02, 0.66, Math.abs(a))
  const far = step(0.08, 1, a * side)
  return (rig.bowGap ?? 0) * step(0.06, 0.97, b) * (0.145 * center + far)
}
export function projectBow(h, a, b, rig, hair) {
  if (b <= 0 || (!rig.bowGap && !rig.rootLay)) return hair
  const sides = [-1, 1].map((side) => ({
    open: opening(side, a, b, rig),
    lay: (rig.rootLay ?? 0) * step(0.05, 1, b) * step(0.08, 0.96, -a * side),
  }))
  return (part) => {
    const at = hair(part)
    const cap = part.id === 'cap',
      wing = part.id.startsWith('wing'),
      base = part.id.startsWith('fringe')
    const cheek = part.role === 'cheekLock'
    if (!cap && !wing && !base && !cheek) return at
    return (X, Y, u, v) => {
      const pos = at(X, Y, u, v)
      const side = cap ? (X < 0 ? -1 : 1) : part.side
      const { open, lay } = sides[side === -1 ? 0 : 1]
      if (!open && !lay) return pos
      const x = X * side
      const row = ((Y + 2) * 1254) / 719
      let dx = 0,
        dy = 0
      if (cap || wing) {
        const lift = step(219, 848, row)
        const loose = lift * (1 - 0.39 * step(922, 1170, row))
        const join = cap ? step(45, 207, x) : 1
        dx += open * join * loose * 28
        dy += open * join * lift * 25
        // The broad lock bends over the crown. Leave the notch itself
        // still and flatten the bump by carrying its shoulder backward.
        const bank = step(side < 0 ? 9 : 25, 119, x) * (1 - step(126, 323, x))
        const k = lay * bank * (1 - step(31, 238, Y))
        dx += 21 * k
        dy += k * (side < 0 ? 11 : 14)
      } else if (cheek) {
        dx += open * 24
        dy += open * 19
      } else if (base) {
        dx -= open * 4 * step(371, 849, row)
        dy -= open * 9 * step(500, 905, row)
        // Re-use the buried paint. Carry its outer boundary under the
        // raised wing without shifting the inner edge beside the lashes.
        const fill = (rig.templeFill ?? 0) * open * step(484, 939, row) * step(150, 247, x)
        dx += fill * 45
        dy += fill * 19
      }
      dx *= side
      return [pos[0] + h.c * dx - h.s * dy, pos[1] + h.s * dx + h.c * dy]
    }
  }
}

export function eyeTurn(side, a, b, rig) {
  return (rig.farEye ?? 0) * step(0.27, 0.95, side * a) * (0.36 + 0.64 * step(-0.05, 0.88, b))
}
