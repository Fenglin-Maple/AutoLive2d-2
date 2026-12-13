import { orbitFit } from './orbitfit.js'
import { curves } from './lipcurves.js'
const sat = (x) => Math.max(0, Math.min(1, x))
const ease = (a, b, v) => {
  const t = sat((v - a) / (b - a))
  return t * t * (3 - 2 * t)
}
// Read the real painted curves as ruled strips. No resampling of the source file.
export function lipUV(id, u, v) {
  const c = curves[id],
    j = Math.min(48, Math.round(48 * u)),
    k = c.track[j]
  if (id === 'lip') return [c.left + 0.5 + u * (c.right - c.left), k[0] + 0.5 + v * (k[1] - k[0])]
  return [c.left + 0.5 + u * (c.right - c.left), k + 0.5 + (v - 0.5) * (id === 'lipLower' ? 46 : 30)]
}
export function mouthShape(p, rig = {}) {
  const open = sat(p.mouth),
    round = sat(p.round),
    smile = Math.max(-0.85, Math.min(1, p.smile))
  const size = open ** 0.83
  const width = (26 + 24 * smile + 14 * size) * (1 - 0.52 * round) + 2
  const grin = ease(0.26, 0.96, smile) * (rig.emote ?? 1)
  const height =
    54 * size * (1 - 0.12 * smile + 0.1 * round) +
    grin * size * (1 - round) * (2 * width * orbitFit.mouthAspect - 54 * (1 - 0.12 * smile)) * 0.65
  const lift = sat(0.5 + (p.tongue ?? 0) * 0.5)
  function point(id, u, v) {
    const t = 2 * u - 1,
      r = Math.max(0, 1 - t * t)
    const skew = (p.corner || 0) * (rig.emote ?? 1)
    const curve =
      -(2.2 + 10.8 * smile - 3 * grin * size) * t * t + 0.65 * smile - 6 * t * skew - 3.4 * grin * size
    const h = Math.max(0.16, height * (0.009 + 0.991 * r ** (0.73 - 0.23 * round)))
    const upper = curve - h * (0.168 + 0.24 * round),
      lower = upper + h
    switch (id) {
      case 'lip':
        return [t * width, upper + h * v]
      case 'seal':
        return [t * (width + 1), curve + (v - 0.5) * 11]
      case 'outline':
        return [t * (width + 0.2), upper + (v - 0.5) * 10.4]
      case 'lipLower':
        return [t * width, lower + (v - 0.5) * 13.7]
      case 'gloss':
        return [t * (width * 0.83), height * (0.836 - 0.24 * round) + 5.5 + (v - 0.5) * 15]
      case 'tongue':
        return [t * width * 0.98, height * (0.56 - lift * 0.42 - 0.19 * round) + v * (height * 0.74 + 7)]
      case 'teeth':
        return [
          t * width * 1.1,
          -height * (0.16 + 0.24 * round) -
            Math.min(6, height * 0.25) +
            v * (Math.min(16, height * 0.32) + 7.1) -
            2.7 * t * t,
        ]
      case 'lowerTeeth':
        return [
          t * width * 0.96,
          height * (0.56 - 0.24 * round) + v * (height * 0.31 + 2) - height * 0.27 * t * t,
        ]
      default:
        throw Error('Missing mouth layer ' + id)
    }
  }
  function opacity(id) {
    const split = ease(0.024, 0.16, open)
    switch (id) {
      case 'lip':
        return ease(0.003, 0.067, open)
      case 'seal':
        return 1 - split
      case 'outline':
        return split
      case 'lipLower':
        return 0.91 * split
      case 'gloss':
        return 0.72
      case 'tongue':
        return ease(0.045, 0.16, open)
      case 'teeth':
        return ease(0.13, 0.27, open) * (1 - ease(0.53, 0.94, round))
      case 'lowerTeeth':
        return 0.74 * ease(0.32, 0.7, open) * (1 - ease(0.38, 0.76, round))
    }
    return 1
  }
  return { point, opacity }
}
