import { speechFit } from './speechfit.js'
const sat = (x) => Math.max(0, Math.min(1, x))
const mix = (a, b, t) => a + (b - a) * t
function ramp(a, b, x) {
  const t = sat((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}

// Local skull coordinates. A ring combines the fixed upper face with the
// hinge below the ear. Its depth vector tilts too, so the rear jaw can
// still become the silhouette on upward pitches.
export function hingeFor(p, rig = {}, gap = 0) {
  const smile = ramp(0.34, 1, p.smile),
    jaw = sat(p.mouth + (p.jawLag || 0))
  const amount = rig.jawDrive ?? 1
  const gain = mix(speechFit.drop, speechFit.grinDrop, smile)
  const travel = amount * gain * (0.64 * jaw * 60 + 0.36 * gap)
  const angle = Math.asin(Math.min(0.2, travel / 252))
  const sin = Math.sin(angle),
    cos = Math.cos(angle)
  const slide = (p.slide || 0) * amount * 10.5
  const cheek = sat(0.69 * smile + 0.34 * (p.cheek || 0) + 0.28 * (p.spread || 0))
  const corner = (p.corner || 0) * cheek
  const hingeY = 555,
    hingeZ = -24
  function section(y, rx, z, rz) {
    const weight = ramp(609, 737, y)
    const lift = ramp(532, 624, y) * (1 - ramp(624, 696, y)) * amount
    const taper = ramp(597, 680, y) * (1 - ramp(691, 758, y)) * amount
    const drift = slide * weight + 2.4 * corner * lift
    const dy = weight * ((cos - 1) * (y - hingeY) + sin * (z - hingeZ))
    const dz = weight * ((cos - 1) * (z - hingeZ) - sin * (y - hingeY))
    const width = rx + (cheek * 7 - 2 * jaw) * lift - 5 * jaw * taper
    return [y + dy, width, z + dz, rz * mix(1, cos, weight), rz * weight * sin, drift]
  }
  return { section, angle, travel, slide, jaw, cheek, retreat: sin * 135 + (1 - cos) * 255 }
}
// Lower envelope of the actual rolled face, including manual cage offsets.
// Reproject the silhouette onto vertical strips instead of anchoring one
// straight shadow edge to the lowest point. The neck stencil limits its area.
export function castJawShadow(face, center, count) {
  const points = []
  for (let i = 0; i <= 80; i++) points.push(face(0, i / 80))
  for (let i = 1; i < 40; i++) points.push(face(i / 40, 1))
  for (let i = 80; i >= 0; i--) points.push(face(1, i / 80))
  const floor = points.reduce((v, p) => Math.max(v, p[1]), -Infinity)
  const samples = Array.from({ length: count + 1 }, (_, i) => {
    const x = center + 430 * (i / count - 0.5)
    let best = -Infinity
    for (let j = 1; j < points.length; j++) {
      const [a, ay] = points[j - 1],
        [b, by] = points[j]
      if ((a - x) * (b - x) > 0 || Math.abs(a - b) < 1e-6) continue
      best = Math.max(best, mix(ay, by, (x - a) / (b - a)))
    }
    return Math.max(floor - 205, best)
  })
  return (X, Y, u, v) => {
    const i = Math.min(count - 1, Math.floor(u * count))
    const edge = mix(samples[i], samples[i + 1], u * count - i)
    return [center + X, edge - 7 + v * 98]
  }
}
