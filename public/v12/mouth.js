import { expressionState } from './expression.js'
import { speechFit } from './speechfit.js'
import { hingeFor } from './jaw.js'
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
export function mouthShape(p, rig = {}, response = expressionState(p, rig)) {
  const pressure = sat(p.press || 0)
  const open = sat(p.mouth) * (1 - pressure),
    size = open ** 0.86
  const round = sat(p.round),
    spread = sat(p.spread || 0)
  const smile = Math.max(-0.85, Math.min(1, p.smile))
  const grin = ease(0.26, 0.96, smile) * (rig.emote ?? 1)
  const skew = (p.corner || 0) * (rig.emote ?? 1)
  const broad = spread * (1 - 0.72 * round)
  const lift = sat(0.5 + (p.tongue ?? 0) * 0.5)
  const pout = (0.34 + 0.66 * size) * round
  // Preserve a small stylized neutral mouth while separating the stretch
  // of the corners from the smile and the opening of the jaw.
  const width =
    Math.max(13, 26 + 22 * smile + 16 * size + 12 * broad + 2 * pressure) *
      (1 - (1 - speechFit.roundWidth) * round) +
    2 +
    5.2 * round * size +
    3.7 * response.parting
  const relaxed = 54 * (1 - 0.1 * smile) + 0.18 * (2 * width * speechFit.aspect - 54)
  const target = relaxed + grin * (2 * width * orbitFit.mouthAspect - relaxed) * 0.69
  const rounded = target * (1 - 0.46 * round) + 0.46 * round * Math.min(56, 2 * width * speechFit.roundAspect)
  const height = size * (rounded + 4.6 * response.parting) * (1 - 0.12 * broad) * (1 + 0.15 * round)
  const hinge = hingeFor(p, rig, height)
  const share = speechFit.upper + 0.213 * round - 0.068 * grin
  const arch = (2.2 + 11 * smile + 3.2 * broad - 2.6 * grin * size) * (1 - 0.83 * round)
  const lipRise = -4.2 * grin * size - 1.7 * broad * size
  function edges(t) {
    const r = Math.max(0, 1 - t * t)
    const corners =
      -arch * t * t - response.curl * t * t * (1.6 - 0.6 * t * t) + 0.65 * smile - 6 * t * skew + lipRise
    const h = Math.max(0.16, height * (0.004 + 0.996 * r ** (0.605 - 0.11 * round)))
    const bow = (1 - round) * size * (1.25 * Math.exp(-t * t * 21) - 0.47) * r
    const upper = corners - share * h + bow
    return { corners, h, upper, lower: upper + h }
  }
  const top = edges(0).upper,
    bottom = edges(0).lower
  const toothBand = Math.min(
    12.5,
    (3.35 + 2.2 * response.parting + height * speechFit.toothRatio + 1.5 * broad) * (1 - 0.73 * round),
  )
  function point(id, u, v) {
    const t = 2 * u - 1
    const { corners, h, upper, lower } = edges(t)
    switch (id) {
      case 'lip':
      case 'shadeMouth':
        return [t * width, upper + h * v]
      case 'seal':
        return [t * (width + 1), corners + (v - 0.5) * (10.8 + 2.6 * pressure)]
      case 'outline':
        return [t * width, upper + (v - 0.5) * 10.4]
      case 'lipLower':
        return [t * width, lower + (v - 0.5) * 13.7]
      case 'shelf':
        return [t * (width * 0.88 + 5), bottom + 8 - 3.6 * t * t + (v - 0.5) * 24]
      case 'gloss':
        return [t * width * 0.74, bottom + 5.3 - 3.8 * t * t + (v - 0.5) * 14]
      case 'tongue':
        return [t * width * 1.02, top + height * (0.68 - 0.38 * lift) + v * (height * 0.84 + 8) + 1.6 * t * t]
      case 'teeth':
        return [
          t * (width * 1.15 + 6),
          top + toothBand - 3.4 * t * t + 1.4 * skew * t + (v - 0.79) * (15 + toothBand),
        ]
      case 'lowerTeeth':
        return [
          t * (width * 1.04 + 3),
          bottom - 3.2 - height * 0.062 + v * (height * 0.32 + 4) - height * 0.28 * t * t,
        ]
      default:
        throw Error('Missing mouth layer ' + id)
    }
  }
  function opacity(id) {
    const split = ease(0.014, 0.107, open)
    switch (id) {
      case 'lip':
      case 'shadeMouth':
        return ease(0.008, 0.078, open)
      case 'seal':
        return 1 - split
      case 'outline':
        return split
      case 'lipLower':
        return 0.96 * split
      case 'shelf':
        return 0.35 + 0.56 * size + 0.09 * round
      case 'gloss':
        return 0.62 + 0.28 * pout
      case 'tongue':
        return ease(0.085, 0.19, open)
      case 'teeth':
        return ease(0.085, 0.22, open) * (1 - ease(0.37, 0.94, round))
      case 'lowerTeeth':
        return 0.53 * ease(0.37, 0.77, open) * (1 - ease(0.36, 0.86, round))
    }
    return 1
  }
  return { width, height, hinge, pout, pressure, broad, open, point, opacity, edges }
}

export function oralProject(h, lips, rig, portrait) {
  const [cx, cy] = h.anchor('lip')
  const [ox, oy] = h.at(0, 679, 0)
  // Use one local tangent for all vertices along a vertical strip. This
  // preserves winding at pinched lip corners even during a jaw slide.
  const [bx, by] = h.at(0, 729, 0)
  const strength = rig.lipDepth ?? 1
  const advance = lips.pout * 15 * strength
  const slide = lips.hinge.slide
  // Surface on a shallow dental arch. The interior is set farther back, so
  // teeth and tongue are revealed on different sides of the moving stencil.
  return (id) => {
    const behind = { tongue: 16, teeth: 9, lowerTeeth: 11 }[id] || 0
    const inset = behind * strength
    return (X, Y, u, v) => {
      const [x, y] = lips.point(id, u, v)
      const weight = id === 'teeth' ? 0 : id === 'lowerTeeth' ? 1 : 0.29 + 0.012 * y
      const arch = x * x - Math.max(0, Math.abs(x) - 46) ** 2
      const depth =
        advance * (behind ? 0.32 : 1) -
        inset -
        arch * (0.0014 + 0.00305 * strength) -
        lips.hinge.retreat * weight
      const [fx, fy] = h.at(x + slide * weight, 679, depth)
      const [u0, v0] = portrait.oral(fx - ox + (y * (bx - ox)) / 50, fy - oy + (y * (by - oy)) / 50)
      return h.world(cx + u0, cy + v0)
    }
  }
}
