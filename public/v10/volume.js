import { fittedHead } from './headmodel.js'

function ease(t) {
  const u = Math.min(1, Math.max(0, t))
  return u * u * (3 - 2 * u)
}

// Art corrections in the unrolled camera plane. Leave the shared seven-view
// solve and its validation set untouched. The local y function stays monotone.
export function makeHead(a, b, z, bob, jawOpen, hair = true, softness = 1, hinge = null, rig = {}) {
  const skull = fittedHead(a, b, z, bob, jawOpen, hair, hinge)
  const { minY, maxY, world } = skull
  const side = ease((Math.abs(a) - 0.12) / 0.88)
  const nod = ease(b) * (0.71 + 0.29 * side) * softness
  const rise = nod * (6.7 - 2.7 * jawOpen)
  const near = a < 0 ? 1 : -1
  const earY = skull.anchor('ear', near)[1]
  const back = side * softness
  // Only the corners of the pose grid need this pass. Work in the unrolled
  // plane so rolling the head carries the silhouette and helix together.
  const liftTurn = Math.min(1.25, back * (rig.earTrim ?? 1)) * ease(-b)
  // Limit the correction to the rear bank of the exposed underside,
  // between the chin pole and the angle just below the ear.
  const angleSpan = Math.max(94, maxY - earY - 11)
  const bevel = liftTurn * (rig.jawCurve ?? 1) * (19 - 2.8 * jawOpen)
  const dipTurn = Math.min(1.25, back * (rig.cheekVolume ?? 1)) * ease(b)
  const lip = skull.anchor('lip')[0]
  const pole = (skull.rim(-1, maxY) + skull.rim(1, maxY)) / 2 + 6.5 * a * nod
  const recenter = Math.min(19, Math.max(-19, (lip - pole) * 0.51))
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
    // The projected skull includes the back of the jaw. In a raised
    // three-quarter view it should disappear under the temple hair.
    const nearBank = sign === near
    const returnPlane = nearBank
      ? 37 * liftTurn * Math.exp(-(((y - earY + 29) / 125) ** 2)) * ease(d / 148)
      : 0
    // The visible (near) cheek carries the fullness. On the receding
    // side only the very end of the chin follows the lip center. Fade
    // its offset and slope to zero before reaching the cheek.
    let lower = recenter * Math.max(0, 1 - d / 46) ** 3
    if (nearBank) {
      const cushion =
        24 * (1 - Math.max(0, 1 - d / 107) ** 2) * ease((242 - d) / 131) +
        13.5 * ease(d / 44) * ease((103 - d) / 55) -
        3 * ease(d / 9) * ease((30 - d) / 21)
      const round = 2.8 * ease(d / 12) * ease((52 - d) / 35)
      lower = recenter * ease(1 - d / 112) + sign * (cushion - round)
    }
    const t = d / angleSpan
    const bevelOffset = nearBank
      ? bevel * (1 - Math.exp(-t * 13)) * Math.exp(-3.7 * t * t) * (1 - ease((t - 0.7) / 0.3))
      : 0
    return (
      sign * (pad - tuck - returnPlane - bevelOffset) + 6.5 * a * nod * ease(1 - d / 90) + dipTurn * lower
    )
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
