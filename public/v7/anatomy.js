// A closed solid reconstructed from cranial / cheek / mandible sections.
// One section = [height, lateral radius, front depth, rear depth]. +Z toward viewer.
// Rearward extension of the lower rings is what exposes the underside when looking up.
const template = [
  [98, 3, 0, -6],
  [115, 95, 84, -96],
  [164, 174, 166, -182],
  [235, 229, 215, -235],
  [307, 260, 240, -264],
  [398, 273, 262, -271],
  [469, 263, 268, -252],
  [545, 237, 267, -211],
  [619, 209, 261, -154],
  [662, 182, 257, -106],
  [692, 151, 253, -55],
  [719, 108, 249, 3],
  [746, 59, 240, 81],
  [761, 25, 225, 153],
  [766, 1, 205, 201],
]
// Parameters are dimensionless offsets in standard deviations from V3.
// Width and depth controls have compact, overlapping support across rings.
export function buildSurface(p = {}) {
  const G = (y, c, w) => Math.exp(-((y - c) ** 2) / (2 * w * w))
  const sections = template.map(([y, r, f, b]) => {
    const eye = G(y, 493, 71),
      cheek = G(y, 593, 52),
      jaw = G(y, 674, 42),
      chin = G(y, 739, 29)
    const end = Math.min(1, r / 59)
    const width =
      r +
      end *
        ((p.temple || 0) * 9 * eye +
          (p.cheek || 0) * 10 * cheek +
          (p.jaw || 0) * 11 * jaw +
          (p.chin || 0) * 9 * chin)
    const nose = (p.midZ || 0) * 15 * G(y, 548, 98)
    const lip = (p.lowerZ || 0) * 18 * G(y, 685, 66)
    const point = (p.chinZ || 0) * 18 * G(y, 759, 31)
    const z = nose + lip + point
    const rear = (p.nape || 0) * 30 * G(y, 614, 81) + (p.under || 0) * 28 * G(y, 708, 42)
    return [y + chin * 4 * (p.height || 0), width, f + z, b + (1 - end) * z + end * rear]
  })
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
  const [last, r, f, b] = sections.at(-1)
  rings.push([last, r, (f + b) / 2, (f - b) / 2])
  return rings
}
const band = (x, l, h) => Math.max(0, Math.min(1, (x - l) / (h - l)))
const normals = Array.from({ length: 128 }, (_, i) => {
  const angle = (i * Math.PI) / 64
  return [Math.cos(angle), Math.sin(angle)]
})
// The projection of a 3D ellipse has support C·N + hypot(U·N,V·N).
// Intersect these support lines instead of following the old visible vertices
// past their silhouette. The contour can reveal a different patch of the skull.
export function projectHead(rings, p, a, b, z, bob, jawOpen, hair = true, hinge = null) {
  const P = (key) => p[key] || 0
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
  const tx = a * (7 + P('rotateX') * 8),
    ty = bob + b * (12 + P('nodY') * 14)
  // Camera-space head data is kept unrolled until the last step.
  // Fit the frontal & turned clay guides to the neck axis. The stylized
  // mandible recedes from the forward facial plane below the lower lip.
  const retreat = (y) => {
    const t = band(y, 550, 775)
    return (7 + (41 + 12 * P('tuck')) * t * t * (3 - 2 * t)) * (1 - 0.28 * Math.abs(b))
  }
  const at = (x, y, d) => [
    x * xx + (y - 430) * xy + (d - retreat(y)) * xz,
    430 + x * yx + (y - 430) * yy + d * yz,
  ]
  const world = (x, y) => [x * c - (y - 566) * s + tx, x * s + (y - 566) * c + 566 + ty]
  const place = (x, y, d) => {
    const [px, py] = at(x, y, d)
    return world(px, py)
  }
  // Prepare each displaced ellipse once rather than repeating the
  // hinge transform for every support direction. The offline head fit
  // continues to evaluate the unarticulated neutral volume.
  const contours = rings.map(([h, rx, cz, rz]) => {
    const section = hinge
      ? hinge.section(h, rx, cz, rz)
      : [h + band(h, 670, 766) * jawOpen * 12, rx, cz, rz, 0, 0]
    return [...section, retreat(section[0])]
  })
  const lines = new Float32Array(normals.length)
  let k = 0
  for (const [nx, ny] of normals) {
    const ix = xx * nx + yx * ny,
      iz = xz * nx + yz * ny,
      iy = xy * nx + yy * ny
    let limit = -1e9
    for (const [he, rx, cz, rz, ry, drift, offset] of contours) {
      const radial = rz * iz + ry * iy
      const support =
        (he - 430) * iy +
        430 * ny +
        cz * iz -
        nx * xz * offset +
        drift * ix +
        Math.sqrt(rx * rx * ix * ix + radial * radial)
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
    const jaw = band(y, maxY - 150, maxY)
    const narrow = (r - l) * Math.max(0, -b) * (0.088 + 0.022 * P('liftWidth')) * jaw * jaw * (3 - 2 * jaw)
    l += narrow
    r -= narrow
    if (a > 0) l += 0.5 * (r - l) * exposure
    else r -= 0.5 * (r - l) * exposure
    return [l, r, y]
  })
  // Fair the lower contour in image space, keeping the pole and visible width.
  // Smoothing the two banks together avoids pinches near the jaw hinge.
  for (let pass = 0; pass < 3; pass++) {
    const copy = rows.map((row) => row.slice())
    for (let i = 1; i < 80; i++) {
      const [before, here, after] = [copy[i - 1], copy[i], copy[i + 1]]
      const k = (here[2] - before[2]) / (after[2] - before[2])
      for (let j = 0; j < 2; j++) rows[i][j] = 0.52 * here[j] + 0.48 * ((1 - k) * before[j] + k * after[j])
    }
  }
  function rim(side, y) {
    const k = Math.min(80, (80 * Math.acos(1 - 2 * band(y, minY, maxY))) / Math.PI)
    const j = Math.min(79, Math.floor(k)),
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
  const tipY = 764 + 4 * P('height'),
    tipZ = 235 + 17 * P('chinZ') + 7 * P('lowerZ')
  const tip = hinge?.section(tipY, 0, tipZ, 0)
  const chin = tip ? at(tip[5], tip[0], tip[2]) : at(0, tipY + 12 * jawOpen, tipZ)
  // A second contour sweeps from the point of the chin toward each mandibular angle.
  // It is clipped by the skull, and moves independently from the shadow on the neck.
  function underside(u, v) {
    const x = (u - 0.5) * 650
    const ridge = chin[1] + 15 - 0.108 * (Math.sqrt(22 * 22 + x * x) - 22) - 0.00092 * x * x + yx * x * 0.38
    return world(chin[0] + x, ridge + 145 * v)
  }
  // Forward facial registration is shared by all views. Rigid feature centers
  // are on the same skull. Only eyelids, gaze and speech are animated later.
  function anchor(kind, side = 0) {
    if (kind === 'eye') return at(side * (113 + P('spacing') * 5), 541 + P('eyeY') * 7, 211 + P('eyeZ') * 18)
    if (kind === 'nose') return at(0, 613 + P('noseY') * 7, 273 + P('noseZ') * 16)
    if (kind === 'lip') return at(0, 674 + P('lipY') * 6 + (hinge ? 0 : 3 * jawOpen), 253 + P('lipZ') * 17)
    if (kind === 'ear') return at(side * (239 + P('earX') * 10), 550 + P('earY') * 8, -22 + P('earZ') * 20)
    if (kind === 'part') return at(0, 107 + P('partY') * 9, 162 + P('partZ') * 26)
    throw Error(kind)
  }
  const lower = world(0, maxY)
  return {
    at,
    world,
    place,
    face,
    anchor,
    rim,
    underside,
    chin,
    maxY,
    minY,
    lower,
    bounds,
    sy,
    cy,
    s,
    c,
    tx,
    ty,
  }
}
