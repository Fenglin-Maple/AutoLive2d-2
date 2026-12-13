// Shared geometry for the face shader and feature meshes. All measures
// below are in model units in the head plane before roll.
const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n))
const ease = (t) => {
  const u = clamp(t, 0, 1)
  return u * u * (3 - 2 * u)
}

export function portraitFrame(h, a, b, rig) {
  const strength = (rig.faceDepth ?? 1) * ease((Math.abs(a) - 0.12) / 0.88)
  const side = Math.sign(a)
  // A point set back from the nose projects closer to the median plane.
  // The differential uses the same rotation and pitch split as the skull.
  const [cx, cy] = h.at(0, 540, 0),
    [dx, dy] = h.at(0, 540, 1)
  const zx = dx - cx,
    zy = dy - cy
  const nasalRoot = h.at(0, 534, 235)
  function socket(sign, x, y, ball) {
    const far = sign === side
    const strengthHere = strength * (far ? 1 : 0.3)
    const u = sign * x
    const surface = (ball ? 0.27 : 1) * strengthHere
    // Inner canthus follows the bridge. Outer lid wraps around the
    // temple, with less compression on the projecting cornea.
    const corner = ease(-u / 72)
    const depth =
      surface * (corner * 2.6 - 8.8 * (Math.hypot(1, u / 65) - 1) - 3.6 * (Math.hypot(1, y / 53) - 1))
    // Keep a sliver of sclera between the painted iris and lash while
    // the bridge masks the inner corner. Do not move the fitted center.
    const compress = far ? (ball ? 0.012 : -0.032) * u * strengthHere : 0
    return [zx * depth - sign * compress, zy * depth - (far && !ball ? 0.052 * y * strengthHere : 0)]
  }
  // Warp in the camera plane after projecting the dental arch. The
  // derivative in X is bounded below by 1 - .29*strength. A common
  // mapping keeps upper lip, teeth, mouth opening and seal in register.
  function oral(x, y) {
    const curve = Math.hypot(29, x) - 29
    const offset = curve * strength
    return [x - side * 0.29 * offset, y - 0.13 * b * offset - 0.022 * a * strength * x]
  }
  return { strength, side, socket, oral, nasalRoot, zx, zy }
}

// A row's two silhouette tangents determine how the reconstructed
// ellipse tilts towards the viewer. Sample the actual edited face mesh.
export function rimSlopes(at, h, out = new Float32Array(162)) {
  for (let bank = 0; bank <= 1; bank++) {
    let prev = at(bank, 0),
      current = prev
    for (let i = 0; i <= 80; i++) {
      const next = i === 80 ? current : at(bank, (i + 1) / 80)
      const dx = next[0] - prev[0],
        dy = next[1] - prev[1]
      const vx = h.c * dx + h.s * dy,
        vy = -h.s * dx + h.c * dy
      out[2 * i + bank] = clamp(vx / Math.max(0.05, vy), -4, 4)
      prev = current
      current = next
    }
  }
  return out
}
