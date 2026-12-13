// LinF V10, screen-left upward reference, 536 × 507. Median of the outer
// limits of the user's brush stroke sampled every four pixels. Keep the
// reference independent from the fitted V11 model. Display and tests only.
const stroke = [
  401, 401, 400.5, 399, 398, 397.5, 396.5, 395.5, 394, 393.5, 392, 391, 389.5, 388, 387.5, 386, 385, 383.5,
  382.5, 381, 380, 378.5, 377, 375.5, 373, 370.5, 368.5, 366, 364, 362, 359, 357, 354.5, 351.5, 348.5, 346,
  343, 340.5, 336.5, 333.5, 330, 326.5, 322.5, 319,
]
// Estimated from unaffected segments of the V10 silhouette, in head
// coordinates before roll. X is mirrored only for the opposite turn.
const scale = 0.9303
const guide = stroke.map((y, i) => [(240.5 + 4 * i - 314.37) / scale, 698.8368 + (y - 411.574) / scale])
export function jawGuide(side) {
  return guide.map(([x, y]) => [-side * x, y])
}
export function bottomAt(h, x) {
  let low = h.maxY - 160,
    high = h.maxY
  if (x < h.rim(-1, low) || x > h.rim(1, low)) return null
  for (let i = 0; i < 24; i++) {
    const y = (low + high) / 2
    if (h.rim(-1, y) <= x && h.rim(1, y) >= x) low = y
    else high = y
  }
  return low
}
export function guideError(h, side) {
  const residuals = jawGuide(side).map(([x, y]) => {
    const hit = bottomAt(h, x)
    return hit === null ? Infinity : (hit - y) * scale
  })
  return {
    samples: residuals.length,
    meanAbsolute: residuals.reduce((s, v) => s + Math.abs(v), 0) / residuals.length,
    rms: Math.sqrt(residuals.reduce((s, v) => s + v * v, 0) / residuals.length),
    peak: Math.max(...residuals.map(Math.abs)),
  }
}
