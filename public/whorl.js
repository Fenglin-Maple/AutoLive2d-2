// The painted rear notch is at (643,59) in fringe.png, the front fork
// at (632,193). Ease the whole upper cap back in model Z, including the
// loose crest above the notch. At the fork both offset and slope vanish.
const clamp = (t) => Math.min(1, Math.max(0, t))
function smooth(l, r, x) {
  const t = clamp((x - l) / (r - l))
  return t * t * (3 - 2 * t)
}
export const capFloor = 108
export function crownProfile(y) {
  return 1 - smooth(-4, capFloor, y)
}
export function projectWhorl(h, a, b, strength) {
  if (!strength || (!a && !b)) return null
  const [u, v] = h.at(0, 430, 0),
    [x1, y1] = h.at(0, 430, 1)
  const ax = x1 - u,
    ay = y1 - v
  // Limit the foreshortening under the chin-up view. Vertical
  // and horizontal projection already compound in the underlying rig.
  const tilt = 0.34 + 0.31 * smooth(-0.2, 0.2, b)
  const rearward = 82 * (1 - 0.35 * smooth(0.16, 1.1, -b) * smooth(0.45, 1.1, Math.abs(a)))
  return (X, Y, x, y) => {
    const cross = X - 9
    const depth = crownProfile(Y)
    const width = Math.exp(-((cross / 156) ** 2))
    const dx = -ax * rearward * depth * width
    const near = smooth(-0.1, 0.75, (-a * cross) / 114)
    // Lift the far shoulder of the arch without pushing its tip out.
    const shoulder = Math.exp(-(((Math.abs(cross) - 138) / 88) ** 2))
    const high = 1 - smooth(32, capFloor, Y)
    const round = a * a * (6 + 9 * Math.max(0, b)) * (1 - 0.53 * near) * shoulder * high
    const crest = (a * a * 6 + Math.max(0, b) * 11) * (1 - smooth(-9, 64, Y))
    const dy = width * (-ay * tilt * 76 * depth + crest) - round
    return [x + strength * dx, y + strength * dy]
  }
}
// Raise the posterior shell under the loose painted strand. Measure
// its footprint *after* projection, before head roll, so the back
// stays behind the swept part on either side of the midline.
export function supportWhorl(a, b, strength) {
  if (!strength || !a) return null
  const gain = strength * smooth(0.015, 1, Math.abs(a)) * (1 - smooth(0.0, 0.9, -b))
  return (x, v) => {
    // The original loose strand is on screen left, hence the asymmetry.
    const left = Math.exp(-(((x + 126) / 115) ** 2))
    const right = Math.exp(-(((x - 96) / 132) ** 2))
    return (
      gain *
      (1 - smooth(0.13, 0.34, v)) *
      ((49 + 8 * Math.max(0, b) - 7 * Math.max(0, a)) * left + 18 * right)
    )
  }
}
