import { sideTrace, outerTrace, interp } from './temple-curve.js'

const sat = (x) => Math.min(1, Math.max(0, x))
const step = (l, r, x) => {
  const t = sat((x - l) / (r - l))
  return t * t * (3 - 2 * t)
}
const banks = [1, 2].map((i) =>
  [sideTrace, outerTrace].map((trace) => trace.map((row) => Math.abs((row[i] * 750) / 1254 - 375))),
)
export const rootRow = 200,
  forkRow = 1006
const widestRow = (rootRow + forkRow) * 0.5
// Stay attached at the painted root and return to the original brush
// width just before the fork. The derivative vanishes at both joints.
export function lockSpan(row) {
  const t = sat((row - rootRow) / (forkRow - rootRow))
  return 16 * t * t * (1 - t) * (1 - t)
}
// The outside of the strand is already visible above the split. Begin
// its widening there so the tangent remains fair across the first rows.
export function outsideSpan(row) {
  return row < widestRow ? step(48, widestRow, row) : lockSpan(row)
}
export function projectSidelocks(h, a, b, rig, pose, project) {
  const width = rig.templeWidth ?? 0
  const depth = (rig.templeDepth ?? 0) * Math.min(1, rig.plane ?? 1)
  if ((!width && !depth) || (!a && (!depth || (!pose.lagL2 && !pose.lagR2 && !pose.swing)))) return project
  const [x0, y0] = h.at(0, 430, 0),
    [x1, y1] = h.at(0, 430, 1)
  const ax = x1 - x0,
    ay = y1 - y0
  const lift = depth * step(0.01, 1, Math.abs(a))
  const settings = [-1, 1].map((side, i) => {
    const near = sat(-a * side)
    // Horizontal support of a rotated ellipse minus its flat projection.
    const r = 48 * Math.cos(0.64 * a),
      rz = 42 + 28 * near
    const expand = 2 * (Math.hypot(r, rz * ax) - r) * (1 - 0.24 * step(0.25, 1.1, -b) * near)
    const lag = pose[side < 0 ? 'lagL2' : 'lagR2'] ?? 0
    // The lag is already integrated by Motion. Even at zero yaw the
    // suspended tips can still travel past the forehead strand.
    const trail =
      (1 - (rig.sideGravity ?? 0)) *
      depth *
      (6 + 3 * near) *
      Math.tanh(((lag - 0.42 * (pose.swing ?? 0)) * rig.physics) / 23)
    const recede = side * near * lift * 1.8 * (1 - step(0.1, 0.92, b))
    return { expand, near, trail, recede, inner: banks[i][0], outer: banks[i][1] }
  })
  return (part) => {
    const at = project(part)
    const cap = part.id === 'cap'
    if (!cap && part.id !== 'wingL' && part.id !== 'wingR') return at
    return (X, Y, u, v) => {
      const xy = at(X, Y, u, v)
      const row = ((Y + 2) * 1254) / 719
      if (row <= 48) return xy
      const side = cap ? (X < 0 ? -1 : 1) : part.side
      const { expand, near, trail, recede, inner, outer } = settings[side === -1 ? 0 : 1]
      const start = interp(inner, row),
        end = interp(outer, row)
      const d = (side * X - start) / (end - start)
      // Carry the thin outer threads with the edge, without a hard clamp.
      const q = d < 0 ? 0.11 * Math.tanh(d / 0.11) : d > 1 ? 1 + 0.1 * Math.tanh((d - 1) / 0.1) : d
      const weight = lockSpan(row) * (cap ? step(start - 80, start, side * X) : 1)
      const bulge = Math.sin(Math.PI * sat(d)) ** 2
      const bend = (4.5 + 8 * near) * bulge
      const free = cap ? 0 : step(365, 1130, row)
      const spread =
        side * width * expand * outsideSpan(row) * q * (cap ? step(start, start + 58, side * X) : 1)
      const dx = spread + weight * lift * (ax * bend - side * (1.8 + 4.3 * near)) + free * (trail + recede)
      const dy = weight * lift * (ay * 0.72 * bend + 3 * near - 1.8 * q) - (free * trail * trail) / 614
      return [xy[0] + h.c * dx - h.s * dy, xy[1] + h.s * dx + h.c * dy]
    }
  }
}
