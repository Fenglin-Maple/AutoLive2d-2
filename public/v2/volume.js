// A closed solid reconstructed from cranial / cheek / mandible sections.
// One section = [height, lateral radius, front depth, rear depth]. +Z toward viewer.
// Rearward extension of the lower rings is what exposes the underside when looking up.
const sections = [
  [98, 3, 0, -6],
  [115, 95, 84, -96],
  [164, 174, 166, -182],
  [235, 229, 215, -235],
  [307, 260, 240, -264],
  [398, 273, 262, -271],
  [469, 263, 268, -252],
  [545, 237, 267, -211],
  [619, 207, 261, -161],
  [662, 184, 257, -116],
  [692, 155, 253, -62],
  [719, 110, 249, 0],
  [746, 57, 240, 81],
  [762, 20, 225, 153],
  [766, 1, 205, 201],
]
function sampleRings() {
  const rings = []
  for (let i = 0; i < sections.length - 1; i++) {
    const p = sections[Math.max(0, i - 1)],
      a = sections[i],
      b = sections[i + 1],
      q = sections[Math.min(i + 2, sections.length - 1)]
    for (let j = 0; j < 6; j++) {
      const t = j / 6
      const [y, r, front, rear] = a.map(
        (v, k) =>
          v +
          0.5 *
            t *
            (b[k] - p[k] + t * (2 * p[k] - 5 * v + 4 * b[k] - q[k] + t * (3 * (v - b[k]) + q[k] - p[k]))),
      )
      rings.push([y, r, (front + rear) / 2, (front - rear) / 2])
    }
  }
  rings.push([766, 1, 203, 2])
  return rings
}
const rings = sampleRings()
const band = (x, l, h) => Math.max(0, Math.min(1, (x - l) / (h - l)))
const normals = Array.from({ length: 128 }, (_, i) => {
  const angle = (i * Math.PI) / 64
  return [Math.cos(angle), Math.sin(angle)]
})
// The projection of a 3D ellipse has support C·N + hypot(U·N,V·N).
// Intersect these support lines instead of following the old visible vertices
// past their silhouette. The contour can reveal a different patch of the skull.
export function makeHead(a, b, z, bob, jawOpen, hair = true) {
  const yaw = 0.64 * a,
    pitch = 0.455 * b,
    roll = 0.385 * z
  const sy = Math.sin(yaw),
    cy = Math.cos(yaw),
    s = Math.sin(roll),
    c = Math.cos(roll)
  const p0 = 0.58 * pitch,
    p1 = pitch - p0,
    sa = Math.sin(p0),
    ca = Math.cos(p0),
    sb = Math.sin(p1),
    cb = Math.cos(p1)
  const xx = cy,
    xy = -sa * sy,
    xz = ca * sy,
    yx = -sy * sb,
    yy = ca * cb - sa * cy * sb,
    yz = sa * cb + ca * cy * sb
  const tx = a * 21,
    ty = bob + b * 12
  // Camera-space head data is kept unrolled until the last step.
  const at = (x, y, d) => [x * xx + (y - 430) * xy + d * xz, 430 + x * yx + (y - 430) * yy + d * yz]
  const world = (x, y) => [x * c - (y - 566) * s + tx, x * s + (y - 566) * c + 566 + ty]
  const place = (x, y, d) => {
    const [px, py] = at(x, y, d)
    return world(px, py)
  }
  const lines = new Float32Array(normals.length)
  let k = 0
  for (const [nx, ny] of normals) {
    const ix = xx * nx + yx * ny,
      iz = xz * nx + yz * ny,
      iy = xy * nx + yy * ny
    let limit = -1e9
    for (const [h, rx, cz, rz] of rings) {
      const he = h + band(h, 670, 766) * jawOpen * 12
      const support = (he - 430) * iy + 430 * ny + cz * iz + Math.sqrt(rx * rx * ix * ix + rz * rz * iz * iz)
      limit = Math.max(limit, support)
    }
    lines[k++] = limit
  }
  const minY = -lines[96] + 1,
    maxY = lines[32] - 1
  function bounds(y) {
    let left = -999,
      right = 999
    for (let i = 0; i < normals.length; i++) {
      const [x, h] = normals[i]
      if (x > 1e-6) right = Math.min(right, (lines[i] - h * y) / x)
      if (x < -1e-6) left = Math.max(left, (lines[i] - h * y) / x)
    }
    return [left, right]
  }
  const rows = Array.from({ length: 81 }, (_, j) => {
    const t = j / 80
    const y = minY + (maxY - minY) * (0.5 - 0.5 * Math.cos(Math.PI * t))
    let [l, r] = bounds(y)
    // The bald scalp is covered by the near temple. Keep the cheek intact
    // below the ear while moving the side hairline with the turning head.
    const f = band(y, 235 + 45 * b, 565 + 43 * b)
    const exposure = hair ? Math.min(1, Math.abs(a)) * (0.79 - 0.7 * f * f * (3 - 2 * f)) : 0
    // Narrow the rear jaw gradually as it passes the jaw angle below the ear.
    const jaw = band(y, maxY - 128, maxY)
    const narrow = (r - l) * Math.max(0, -b) * 0.052 * jaw
    l += narrow
    r -= narrow
    if (a > 0) l += 0.5 * (r - l) * exposure
    else r -= 0.5 * (r - l) * exposure
    return [l, r, y]
  })
  function rim(side, y) {
    const k = Math.min(79.99, (80 * Math.acos(1 - 2 * band(y, minY, maxY))) / Math.PI)
    const j = Math.floor(k),
      i = side < 0 ? 0 : 1
    return rows[j][i] + (k - j) * (rows[j + 1][i] - rows[j][i])
  }
  function face(u, v) {
    const row = Math.min(79, Math.floor(v * 80)),
      t = v * 80 - row
    const a = rows[row],
      b = rows[row + 1]
    const l = a[0] + t * (b[0] - a[0]),
      r = a[1] + t * (b[1] - a[1])
    return world(l + u * (r - l), a[2] + t * (b[2] - a[2]))
  }
  const chin = at(0, 764 + 12 * jawOpen, 235)
  // A second contour sweeps from the point of the chin toward each mandibular angle.
  // It is clipped by the skull, and moves independently from the shadow on the neck.
  function underside(u, v) {
    const x = (u - 0.5) * 650
    const ridge = chin[1] + 17 - 0.0013 * x * x + yx * x * 0.28
    return world(chin[0] + x, ridge + 145 * v)
  }
  const lower = world(0, maxY)
  return { at, world, place, face, rim, underside, chin, maxY, minY, lower, bounds, sy, cy, s, c, tx, ty }
}
