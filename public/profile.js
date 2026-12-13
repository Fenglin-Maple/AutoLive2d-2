// Side exposure is evaluated before roll. The same factor drives the
// ear's surface pass and the hair behind it, in model rather than screen units.
const ease = (t) => {
  const u = Math.max(0, Math.min(1, t))
  return u * u * (3 - 2 * u)
}
export function profileState(a, b, rig) {
  const turn = ease((Math.abs(a) - 0.13) / 0.86)
  const up = ease(-b),
    down = ease(b)
  const body = turn * (rig.rearVolume ?? 1)
  const ear = (side) => ease((-side * a - 0.16) / 0.62) * (1 - 0.54 * down)
  const side = a < 0 ? 1 : -1
  // The cap at mid-height is already fitted. Project a fuller rear section
  // below it, expanding laterally as the nape comes into view.
  function dome(u, v) {
    const lateral = (u - 0.5) * 2 * side
    const band = ease((v - 0.37) / 0.32) * (1 - ease((v - 0.73) / 0.29))
    const lobe = body * band * ease((lateral + 0.34) / 0.99)
    return [side * (30 + 7 * up - 5 * down) * lobe, (17 + 12 * up) * lobe]
  }
  return { ear, body, dome, up, down }
}
