import { GuidedChain, templeBasis } from './gravity.js'

// Root in skull coordinates (origin at Y=430), direction of growth,
// two lengths, angular restoration and air drag. The two sides follow
// mirrored guides in 3D, so depth/roll give them different trajectories.
const guides = [['C', 0, [0, -186, 248], [0, 1, 0.12], [142, 155], [395, 278], [22, 14]]]
for (const side of [-1, 1]) {
  const s = side < 0 ? 'L' : 'R'
  guides.push(
    ['B' + s, side, [57 * side, -191, 235], [0.17 * side, 1, 0.15], [132, 145], [338, 218], [20, 13]],
    ['F' + s, side, [92 * side, -161, 215], [0.26 * side, 1, 0.17], [117, 128], [250, 143], [16, 10]],
    ['E' + s, side, [249 * side, -146, 113], [0.1 * side, 1, -0.15], [184, 218], [173, 104], [14, 9.6]],
  )
}
// X/Y displacement at the bend, then X/Y at the tip. Short keys keep
// a fully animated pose within the studio's 4096-byte relay limit.
const axes = ['x', 'y', 'u', 'v']
export const stillHeadHair = Object.fromEntries(
  guides.flatMap(([name]) => axes.map((k) => ['k' + name + k, 0])),
)
// The curved painted strand has a little slack even when its straight
// guide cannot stretch. Let its projected height catch up to the bent
// resting tip. In particular, a nod moves almost parallel to a front link.
function bowLag(chain, goal, dt) {
  if (chain.span === undefined) {
    chain.span = goal
    chain.previous = goal
    chain.speed = 0
  }
  const n = Math.max(1, Math.ceil(dt * 240)),
    h = dt / n
  for (let j = 1; j <= n; j++) {
    const height = chain.previous + ((goal - chain.previous) * j) / n
    chain.speed += (chain.pull[1] * (height - chain.span) - chain.damping[1] * chain.speed) * h
    chain.span += chain.speed * h
  }
  chain.previous = goal
  return chain.span - goal
}
export class HeadHair {
  chains = guides.map(([name, side, root, direction, ...params]) => ({
    name,
    side,
    root,
    axis: direction.map((x) => x / Math.hypot(...direction)),
    chain: new GuidedChain(...params),
  }))
  advance(p, dt, basis = templeBasis(p.x, p.y, p.z)) {
    for (const { name, side, root, axis, chain } of this.chains) {
      const at = basis.rotate(...root),
        grow = basis.rotate(...axis)
      at[1] += p.bob ?? 0
      const rest = chain.equilibrium(grow)
      chain.integrate(at, grow, rest, dt, chain.previousAxis)
      chain.previousAxis = grow
      // Only the two projected residuals enter the pose. Static sag and
      // the shape of the skull are already painted into J.
      const slack = bowLag(chain, at[1] + rest[0][1] + rest[1][1], Math.min(dt, 0.08))
      const target = at.slice()
      for (let i = 0; i < 2; i++) {
        const [x, y, z] = chain.points[i].pos.map((v, k) => v - (target[k] += rest[i][k]))
        p['k' + name + axes[2 * i]] = Math.round((x + side * 0.12 * z) * 100) / 100
        p['k' + name + axes[2 * i + 1]] = Math.round((y + 0.13 * z + (i ? 0.58 : 0.19) * slack) * 100) / 100
      }
    }
  }
}

const limit = (v, r) => r * Math.tanh(v / r)
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t)
function guide(p, name, gain, width, height) {
  return axes.map((k, i) =>
    limit((p['k' + name + k] ?? 0) * gain, (i % 2 ? height : width) * (i < 2 ? 0.53 : 1)),
  )
}
// Limit the difference between adjacent locks, not their shared motion.
function couple(parent, child, radius) {
  return child.map(
    (v, i) => parent[i] + limit(v - parent[i], radius * (i % 2 ? 0.54 : 1) * (i < 2 ? 0.6 : 1)),
  )
}
export function projectHeadHair(a, b, rig, p) {
  const { bangSwing = 0, fineSwing = 0, earSwing = 0 } = rig
  if (!rig.physics || !(bangSwing || fineSwing || earSwing)) return (_, at) => at
  const gain = Math.min(1.5, rig.physics)
  const center = guide(p, 'C', gain * 0.24, 18, 9)
  // Each path supplies two projected offsets, a mask strength, and the
  // first and last free rows in model space. All vertices in a row move
  // together so the very thin cutouts keep their width.
  const paths = {
    center: [center, bangSwing, 244, 542],
    reverse: [center, 0.86 * bangSwing, 244, 542],
  }
  const wisps = []
  for (const side of [-1, 1]) {
    const s = side < 0 ? 'L' : 'R',
      far = Math.max(0, side * a)
    // A foreshortened strand has less room to move near the far lashes.
    const room = 1 - Math.min(1, far) ** 2 * (0.47 + 0.3 * Math.max(0, b))
    const inner = couple(center, guide(p, 'B' + s, gain * 0.28, 21, 10), 9)
    const fine = couple(inner, guide(p, 'F' + s, gain * 0.34, 27, 13), 14)
    const ear = guide(p, 'E' + s, gain * 0.39, 34, 17)
    wisps.push(fine)
    paths['inner' + s] = [inner, room * bangSwing, 245, 520]
    paths['wisp' + s] = [fine, room * fineSwing, 260, 505]
    paths['thread' + s] = [fine, 0.72 * room * fineSwing, 359, 507]
    paths['temple' + s] = [ear, 0.38 * room * earSwing, 359, 690]
    paths['silk' + s] = [ear, (1 - 0.34 * far) * earSwing, 282, 722]
    paths['tendril' + s] = [mix(inner, ear, 0.68), room * 0.72 * earSwing, 332, 661]
    const edge = mix(fine, ear, 0.62)
    paths['wing' + s] = [edge, room * 0.54 * earSwing, 410, 675]
    paths['cheekLock' + s] = [edge, room * 0.82 * earSwing, 503, 668]
  }
  paths.curl = [mix(center, mix(...wisps, 0.5), 0.65), 0.69 * fineSwing, 254, 444]
  return (part, at) => {
    const path = paths[part.id]
    if (!path || !path[1]) return at
    const [[mx, my, ex, ey], strength, start, end] = path
    return (X, Y, u, v) => {
      const xy = at(X, Y, u, v)
      if (Y <= start) return xy
      const q = Math.min(1, (Y - start) / (end - start))
      const t = q * q * (2 - q)
      const m = 2 * strength * t * (1 - t),
        e = strength * t * t
      return [xy[0] + m * mx + e * ex, xy[1] + m * my + e * ey]
    }
  }
}
