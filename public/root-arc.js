// The painted root cap and the upper lock windows meet in the same atlas.
// Express every correction in head coordinates, before roll and the artist's
// nine-point cage. A single field keeps coincident points together.
const ramp = (l, h, t) => {
  const k = Math.min(1, Math.max(0, (t - l) / (h - l)))
  return k * k * (3 - 2 * k)
}
export const rootHeight = 370
export function rootSection(X, Y) {
  // Saturate the slope outside the temples instead of extrapolating an
  // ellipse through its vertical tangent at the painted silhouette.
  const spread = ramp(0, 275, Y)
  const width = 154 + 46 * spread
  const q = X / width
  const sweep = 1 - 1 / Math.hypot(1, q)
  // Limit the extra projection before the still-visible outer outline.
  // Otherwise the receding lock forms a second bulge above the ear.
  const outer = 1 / (1 + (X / (183 + 57 * spread)) ** 6)
  const falloff = outer * (1 - ramp(148, rootHeight, Y))
  const crest = 16 * (1 - ramp(0, 112, Y))
  const recession = crest + (128 + 124 * ramp(0, 112, Y)) * sweep
  return { falloff, recession }
}
export function rootProjector(head, a, b, gain) {
  if (!gain || !a) return null
  const [x0, y0] = head.at(0, 430, 0),
    [x1, y1] = head.at(0, 430, 1)
  const axisX = x1 - x0,
    axisY = y1 - y0
  const turn = Math.sin(0.64 * a)
  const span = (1 - 0.14 * ramp(0.25, 1.04, Math.abs(b))) * (1 - 0.12 * ramp(0.88, 1.1, Math.abs(a)))
  const strength = gain * span
  const pitchWeight = ramp(0.04, 0.9, Math.abs(a))
  const farWeight = 0.21 + 0.56 * ramp(0.18, 1.08, -b)
  return (X, Y, x, y) => {
    if (Y >= rootHeight) return [x, y]
    const { falloff, recession } = rootSection(X, Y)
    const far = ramp(0, 154, a * X)
    const w = falloff * strength * (1 - far * farWeight)
    const depth = -turn * X
    const perspective = depth / 1920
    // Perspective relative to the moving head rather than the canvas.
    const dx = -axisX * recession + X * perspective
    const dy = -axisY * recession * pitchWeight * 0.32 + (Y - 300) * perspective
    return [x + w * dx, y + w * dy]
  }
}
