import { fittedHead } from './headmodel.js'

function ease(t) {
  const u = Math.min(1, Math.max(0, t))
  return u * u * (3 - 2 * u)
}

// Art corrections in the unrolled camera plane. Leave the shared seven-view
// solve and its validation set untouched. The local y function stays monotone.
export function makeHead(a, b, z, bob, jawOpen, hair = true, softness = 1, hinge = null) {
  const skull = fittedHead(a, b, z, bob, jawOpen, hair, hinge)
  const { minY, maxY, world } = skull
  const side = ease((Math.abs(a) - 0.12) / 0.88)
  const nod = ease(b) * (0.71 + 0.29 * side) * softness
  const rise = nod * (6.7 - 2.7 * jawOpen)
  const near = a < 0 ? 1 : -1
  const earY = skull.anchor('ear', near)[1]
  const back = side * softness
  function height(y) {
    return y - rise * ease(1 - (maxY - y) / 89)
  }
  function offset(sign, y) {
    const d = Math.max(0, maxY - y)
    // A rounded chin section. The widest change lies above the pole,
    // fading out before the angle of the jaw on both banks.
    const pad = nod * (1.5 + 11.5 * Math.sqrt(d / 13) * Math.exp(0.5 - d / 26)) * ease(1 - d / 106)
    const hinge = (y - earY - 19) / 109
    const tuck =
      sign === near ? back * (19 + 4 * Math.max(0, b)) * Math.exp(-hinge * hinge) * ease(d / 80) : 0
    return sign * (pad - tuck) + 6.5 * a * nod * ease(1 - d / 90)
  }
  const rows = Array.from({ length: 81 }, (_, i) => {
    const y = minY + (maxY - minY) * (0.5 - 0.5 * Math.cos((i * Math.PI) / 80))
    return [skull.rim(-1, y) + offset(-1, y), skull.rim(1, y) + offset(1, y), height(y)]
  })
  function face(u, v) {
    const i = Math.min(79, Math.floor(v * 80)),
      t = v * 80 - i
    const l = rows[i],
      r = rows[i + 1]
    return world(
      (l[0] * (1 - u) + l[1] * u) * (1 - t) + (r[0] * (1 - u) + r[1] * u) * t,
      l[2] * (1 - t) + r[2] * t,
    )
  }
  function rim(sign, y) {
    let l = 0,
      r = 80
    while (r - l > 1) {
      const mid = (r + l) >> 1
      if (rows[mid][2] < y) l = mid
      else r = mid
    }
    const col = sign < 0 ? 0 : 1
    const t = Math.max(0, Math.min(1, (y - rows[l][2]) / (rows[r][2] - rows[l][2])))
    return rows[l][col] * (1 - t) + rows[r][col] * t
  }
  return { ...skull, face, rim, maxY: height(maxY), lower: world(0, height(maxY)) }
}
