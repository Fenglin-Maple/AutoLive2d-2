// The painted seam from the crown into each side lock. Coordinates refer
// to the original fringe atlas. The small hooked tips start below row 920.
export const sideTrace = [
  [200, 518, 739.5],
  [240, 460, 795],
  [280, 420, 833.5],
  [320, 387.5, 864.5],
  [360, 359.5, 891.5],
  [400, 334.5, 915],
  [440, 312, 936],
  [480, 292.5, 954.5],
  [520, 276, 970],
  [560, 264, 982.5],
  [600, 254.5, 992.5],
  [640, 247, 1000],
  [680, 243, 1004],
  [720, 242, 1005],
  [760, 243, 1005],
  [800, 245, 1003],
  [840, 250, 1000],
  [880, 258, 995],
  [920, 268, 990],
]
// Follow the solid outer band. Omit loose threads and the split ends.
export const outerTrace = [
  [200, 267, 975],
  [240, 233, 1005],
  [280, 204, 1033],
  [320, 180, 1057],
  [360, 158, 1078],
  [400, 141, 1096],
  [440, 126, 1112],
  [480, 114, 1126],
  [520, 105, 1137],
  [560, 99, 1146],
  [600, 94, 1153],
  [640, 88, 1159],
  [680, 84, 1163],
  [720, 82, 1166],
  [760, 81, 1167],
  [800, 81, 1167],
  [840, 85, 1165],
  [880, 93, 1160],
  [920, 105, 1151],
]
const clamp = (x, l = 0, h = 1) => Math.max(l, Math.min(h, x))
const step = (l, r, t) => {
  const u = clamp((t - l) / (r - l))
  return u * u * (3 - 2 * u)
}
const mix = (a, b, t) => a + (b - a) * t
const Y0 = (y) => (y * 719) / 1254 - 2
const tail = (y) => step(315, 670, Y0(y))
const shoulder = (t) => t * (1 - t) ** 2 * (2 - t)

// Horizontal position as a function of projected height. The second
// derivative is -2*k - 12*p*(1-t)^2, so no reversal can occur on the guide.
export function fairCurve(samples, xEnd, angle) {
  const first = samples[0],
    last = samples.at(-1)
  const rise = last.y - first.y,
    span = xEnd - first.x
  const sum = Math.max(0, span + angle * rise)
  const parabola = (t) => first.x + span * t + sum * t * (1 - t)
  let num = 0,
    den = 0
  for (const { x, y } of samples) {
    const t = (y - first.y) / rise
    const w = 1 - step(0.18, 0.49, t),
      d = shoulder(t)
    num += d * (x - parabola(t)) * w
    den += d * d * w
  }
  const p = clamp(num / Math.max(0.001, den), 0, 0.88 * sum)
  return {
    k: sum - p,
    p,
    xAt: (y) => {
      const t = (y - first.y) / rise
      return parabola(t) + p * shoulder(t)
    },
  }
}

export function unrollPoint(h, [x, y]) {
  x -= h.tx
  y -= h.ty + 566
  return [h.c * x + h.s * y, 566 + h.c * y - h.s * x]
}
export function traceLock(point, side, trace = sideTrace) {
  const key = side < 0 ? 'wingL' : 'wingR'
  return trace.map(([y, l, r]) => {
    const x = side < 0 ? l : r
    const t = step(240, 395, y)
    if (t === 1) return point(key, x, y)
    const a = point('cap', x, y)
    if (!t) return a
    const b = point(key, x, y)
    return [mix(a[0], b[0], t), mix(a[1], b[1], t)]
  })
}

export function interp(list, row) {
  const u = clamp((row - 200) / 40, 0, list.length - 1)
  const i = Math.min(list.length - 2, Math.floor(u)),
    t = u - i
  const l = list[i],
    r = list[i + 1]
  const m = (r - (list[i - 1] ?? l)) * 0.5,
    n = ((list[i + 2] ?? r) - l) * 0.5
  return mix(l, r, t * t * (3 - 2 * t)) + t * (1 - t) * (m * (1 - t) - n * t)
}
function correction(h, a, b, side, point, fall, outer = false) {
  const near = clamp(-a * side),
    far = clamp(a * side)
  const bow = step(0.24, 1, b)
  const drop = fall * (14 + near * (8 - 7 * bow) + 1.8 * Math.max(0, -b))
  const trace = outer ? outerTrace : sideTrace
  const samples = traceLock(point, side, trace).map((v, i) => {
    const [x, y] = unrollPoint(h, v),
      row = trace[i][0]
    return { x: side * x, y: y + drop * tail(row) }
  })
  const end = samples.at(-1),
    [earX, earY] = h.anchor('ear', side)
  // The visible cheek is the limit when the ear is occluded on the far side.
  const bank = (y) => side * h.rim(side, clamp(y, h.minY + 1, h.maxY - 1))
  const offset = clamp((side * earX - end.x) * 0.135, 0, 19)
  const track = clamp((bank(end.y) - end.x) * 0.24, 0, 13)
  const outward = outer ? fall * near * (5 - 7 * step(0.1, 0.98, b)) : fall * (near * offset + far * track)
  const slope = clamp((bank(end.y - 42) - bank(end.y + 28)) / 70, 0.055, 0.46)
  const angle = outer ? 0.13 + 0.4 * slope : 0.063 + 0.45 * slope
  const curve = fairCurve(samples, end.x + outward, angle)
  const dx = samples.map((q) => curve.xAt(q.y) - q.x)
  const extension = fall * (near * (8 + clamp((earY - end.y + 105) * 0.035, 0, 6)) + far * 10)
  // At the jaw the visible cheek can turn in quite sharply. Limit the
  // last tuft against the rim at its NEW height, including the drop.
  const [tx, ty] = unrollPoint(h, side < 0 ? point('wingL', 375, 1155) : point('wingR', 887, 1155))
  const gap = bank(ty + drop) - side * tx
  const toward = fall * clamp(0.48 * gap, -19, 12)
  const rear = outer ? 5 * near * fall : outward + extension
  const slideEnd = mix(rear, toward, far)
  const limit = fall * clamp(gap + 11, 5, 36)
  const tip = mix(slideEnd, Math.min(slideEnd, limit), near * bow)
  const endSlope = clamp((dx.at(-1) - dx.at(-2)) / 40, -0.15, 0.15)
  function shift(row) {
    if (row <= 200) return 0
    if (row >= 920) {
      const u = clamp((row - 920) / 224)
      return mix(outward, tip, u * u * (3 - 2 * u)) + endSlope * 224 * u * (1 - u) ** 3
    }
    return interp(dx, row)
  }
  const widths = trace.map((row) => Math.abs((row[side < 0 ? 1 : 2] * 750) / 1254 - 375))
  return {
    drop,
    shift,
    spread: (row) => interp(widths, row),
    slide: (row) => mix(outward * step(495, 920, row), tip, step(920, 1144, row)),
  }
}

// Resolve in local unrolled space, then rotate the displacement back to
// the actual head. All overlapping atlas windows share the same field.
export function curveHair(h, a, b, rig, project, parts) {
  const yaw = step(0.015, 0.82, Math.abs(a))
  const gain = rig.templeCurve ?? 0,
    fall = rig.templeFall ?? 0
  if (!yaw || (!gain && !fall)) return project
  const cache = {}
  function point(id, x, y) {
    if (!cache[id]) {
      const p = parts.find((q) => q.id === id),
        at = project(p),
        [l, t, r, d] = p.uv
      cache[id] = (x, y) => at((x * 750) / 1254 - 375, Y0(y), (x - l) / (r - l), (y - t) / (d - t))
    }
    return cache[id](x, y)
  }
  const banks = [-1, 1].map((side) => [
    correction(h, a, b, side, point, fall),
    correction(h, a, b, side, point, fall, true),
  ])
  return (part) => {
    const at = project(part)
    if (['center', 'reverse', 'curl'].includes(part.id)) return at
    // In profile a fine strand becomes much narrower than its source UV
    // window. Translate it as a unit; avoid squeezing its tiny triangles.
    const fine = part.id.startsWith('thread')
    const thin = fine ? 1 - 0.86 * step(0.52, 1.06, a * part.side) * step(0.1, 1, b) : 1
    return (X, Y, u, v) => {
      const xy = at(X, Y, u, v)
      if (Y < Y0(200) || Math.abs(X) < 6) return xy
      const side = X < 0 ? -1 : 1,
        row = ((Y + 2) * 1254) / 719
      const [bank, outside] = banks[side === 1 ? 1 : 0]
      const distance = Math.abs(fine ? part.box[0] + part.box[2] * 0.5 : X),
        width = bank.spread(row) - 78 * step(890, 1070, row)
      const start = 32 + 56 * step(210, 620, row) - 46 * step(875, 1100, row)
      const far = step(0.36, 1.03, side * a)
      const edge = step(Math.min(width * 0.48, start), Math.max(width - 8, 54), distance)
      const w = edge * yaw * thin
      const fade = step(205, 363 + 146 * step(0, 1, -b), row)
      const border = outside.spread(row) - 42 * step(890, 1100, row)
      const cross = step(width, border, distance) * step(0, 0.7, -side * a)
      const delta = mix(bank.shift(row), outside.shift(row), cross)
      const slide = mix(bank.slide(row), outside.slide(row), cross)
      const dx = side * w * mix(slide, delta * fade * mix(1, 0.66, far * (1 - step(920, 1140, row))), gain)
      const dy = w * bank.drop * tail(row)
      return [xy[0] + h.c * dx - h.s * dy, xy[1] + h.s * dx + h.c * dy]
    }
  }
}
// Normalized distance to the outer painted edge in each of the two
// extra panels. Sampled at mesh rows 9–39, leaving the loose ends free.
export const panelBanks = [
  [
    0.716, 0.736, 0.751, 0.762, 0.768, 0.766, 0.784, 0.799, 0.813, 0.824, 0.834, 0.84, 0.846, 0.85, 0.865,
    0.878, 0.892, 0.903, 0.913, 0.921, 0.926, 0.928, 0.926, 0.917, 0.898, 0.876, 0.87, 0.859, 0.843, 0.821,
    0.79,
  ],
  [
    0.607, 0.635, 0.663, 0.686, 0.71, 0.732, 0.752, 0.768, 0.784, 0.799, 0.811, 0.823, 0.834, 0.841, 0.849,
    0.855, 0.871, 0.886, 0.901, 0.913, 0.922, 0.928, 0.93, 0.926, 0.914, 0.894, 0.861, 0.851, 0.839, 0.818,
    0.79,
  ],
]
export function arcPanel(h, part, a, rig, at) {
  const weight = (rig.templeCurve ?? 0) * step(0.025, 0.85, -a * part.side)
  if (part.kind !== 'panel' || !weight) return at
  const [l, t, w, d] = part.box,
    sign = part.side
  const samples = panelBanks[sign === 1 ? 1 : 0].map((q, i) => {
    const u = sign === 1 ? q : 1 - q,
      v = (9 + i) / part.m
    const [x, y] = unrollPoint(h, at(l + u * w, t + v * d, u, v))
    return { x: sign * x, y }
  })
  const curve = fairCurve(samples, samples.at(-1).x, 0.6)
  let delta = samples.map(({ x, y }, i) => clamp(curve.xAt(y) - x, -36, 36) * step(0, 5, i))
  // The outside contour changes which fine strand owns the silhouette.
  // Smooth the offset rather than copying its corner onto the interior ink.
  for (let pass = 0; pass < 5; pass++)
    delta = delta.map((d, i) =>
      i === 0 || i === delta.length - 1 ? d : 0.5 * d + 0.25 * (delta[i - 1] + delta[i + 1]),
    )
  return (X, Y, u, v) => {
    const row = v * part.m - 9
    const [x, y] = at(X, Y, u, v)
    if (row <= 0 || row >= delta.length - 1) return [x, y]
    const j = Math.floor(row),
      q = sign === 1 ? u : 1 - u
    const displacement = sign * weight * mix(delta[j], delta[j + 1], row - j) * step(0.36, 0.82, q)
    return [x + h.c * displacement, y + h.s * displacement]
  }
}
