import { driftCurve } from './locks-motion.js'
import { drapeFit } from './drapefit.js'
const sat = (x) => Math.max(0, Math.min(1, x))
const smooth = (l, h, x) => {
  const t = sat((x - l) / (h - l))
  return t * t * (3 - 2 * t)
}
const limit = (x, m) => m * Math.tanh(x / m)
const mix = (x, y, t) => x + (y - x) * t
// The front sprite was painted with a curved center line. Target the
// crossing at brooch height, retaining that curve on the free ends.
const pinY = 1080,
  atPin = 280
const chestRadius = pinY * 0.5 * drapeFit.span
const rollTravel = 0.5 * pinY * drapeFit.tiltGain
// An elliptical shoulder section, expressed in the moving torso frame.
// The front lock takes the front branch and the outer strand the rear.
// This is a local kinematic constraint, not a whole-cloth simulation.
export function shoulderContact(lateral, y, z, outer) {
  const d = (lateral - 220) / 204,
    e = (y - 1062) / 273
  // Smooth the silhouette of the proxy. A raw square root has infinite
  // slope at the rim, which can flip triangles at a grazing contact.
  const radial = 1 - d * d - e * e
  const surface =
    radial <= 0
      ? 0
      : radial < 0.49
        ? 0.7 * (1.5 * (radial / 0.49) - 0.5 * (radial / 0.49) ** 2)
        : Math.sqrt(radial)
  const target = outer ? -58 * surface : 116 * surface
  const overlap = outer ? z - target : target - z
  const push = surface * limit(0.5 * (overlap + Math.hypot(overlap, 5)), 55)
  const adjusted = z + (outer ? -push : push)
  return { push, adjusted, target }
}
// The collar edge and the upper arc of each bow loop are moving padded
// supports. The projected strand slides outwards as it approaches the loop,
// then follows the rounded edge down. The shadow uses the same clearance.
export function collarSupport(torso, side, rig) {
  const id = side < 0 ? 'loopL' : 'loopR'
  const [bx, by] = torso.ornament({ id, side, kind: 'loop' })(side * 127, 1152)
  const [cx, cy] = torso.body(side * 211, 929)
  const loop = rig.groups[id]?.hidden ? 0 : 1
  const cs = Math.cos(torso.angle),
    sn = Math.sin(torso.angle)
  return (x, y, z) => {
    const d = side * ((x - bx) * cs + (y - by) * sn),
      height = (y - by) * cs - (x - bx) * sn
    const button = loop * (1 - smooth(-8, 129, d)) * (1 - smooth(6, 152, Math.abs(height)))
    const collar = (1 - smooth(0, 118, Math.abs(x - cx))) * (1 - smooth(0, 129, Math.abs(y - cy)))
    const contact = (1 - smooth(113, 184, z)) * (rig.pinContact ?? 0)
    const arc = contact * button
    const shoulder = contact * collar
    return {
      dx: side * (21 * arc + 7 * shoulder),
      dy: 7 * arc * limit(height / 50, 1) - 4 * shoulder,
      pressure: Math.min(1, arc + 0.6 * shoulder),
    }
  }
}
export function drapeFrame(h, pose, rig, a, b, trim, torso) {
  const shoulder = rig.shoulder ?? 1,
    amount = (rig.longSwing ?? 1) * rig.physics
  const roll = pose.z * 0.385,
    nod = Math.max(0, b)
  const sway = pose.torsoX || 0,
    bodyY = pose.torsoY || 0,
    lean = pose.torsoRoll || 0
  const curve = (side, type) => driftCurve(pose, side, type, amount)
  const field = [curve(-1, 'rear'), curve(1, 'rear')]
  // One continuous field for all three atlas windows. Their shared rows
  // receive the same displacement even where the front locks swing away.
  function back(X, Y) {
    const top = 1 - smooth(394, 1430, Y),
      t = smooth(390, 1610, Y)
    const u = smooth(-365, 365, X)
    const [lx, lz] = field[0](t),
      [rx, rz] = field[1](t)
    const x = mix(limit(lx, 105), limit(rx, 105), u),
      z = mix(limit(lz, 96), limit(rz, 96), u)
    const edge = smooth(242, 493, Math.abs(X))
    const wrap = trim * top * smooth(0, 265, -a * X)
    const swing = x * (0.58 + 0.31 * edge) + 0.19 * a * z
    const arc = X * 0.00037 * z + X * 0.000086 * Math.abs(x)
    const shift = (-61 + 34 * trim) * a - (Y - 440) * h.s * 0.45
    const settle = (1 - top) * sway * 0.57 + edge * X * 0.019 * t
    return [
      X * (1 - 0.079 * wrap) + top * shift + swing + arc + settle,
      Y +
        top * (pose.bob - 34 * b + X * h.s * 0.47) +
        (96 * nod + 24 * trim) * (1 - smooth(132, 550, Y)) +
        0.13 * z * b -
        (x * x + z * z) * 0.00061 +
        bodyY * t * 0.45,
    ]
  }
  function lock(side, outer) {
    const dynamic = curve(side, outer ? 'outer' : 'main')
    const lateral = side * (outer ? 288 : 268)
    const [rootX, rootY] = h.at(lateral, 404, outer ? -34 : 43)
    const [px, py] = h.world(rootX, rootY)
    const near = Math.max(0, -side * a),
      far = Math.max(0, side * a)
    const height = outer ? 1299 : 1341
    // A low shoulder pushes a lock out, while a high attachment changes
    // how much length hangs below the collar. The torso itself follows
    // head rotation more slowly.
    const [shoulderX, shoulderY] = torso.shoulderAt(side)
    const pitch = b * (outer ? -24 : 22)
    const hang = side * rollTravel * roll + pitch
    const pull = side * (chestRadius - atPin - chestRadius * drapeFit.tightening * nod) * 0.8
    const outward = side * (72 + 40 * near - 23 * far)
    const shift = -pinY * drapeFit.sideOffset * a
    const support = collarSupport(torso, side, rig)
    const width = 1 - 0.16 * a * a + 0.056 * near - 0.07 * trim * near
    return (X, Y) => {
      const t = sat((Y - 410) / (height - 410)),
        free = smooth(437, 968, Y)
      const shoulderBand = smooth(564, 886, Y) * (1 - smooth(922, 1315, Y))
      const below = smooth(637, 1140, Y)
      const [dx, dz] = dynamic(t)
      const x = limit(dx, outer ? 104 : 86),
        z = limit(dz, 91)
      const slack = limit((x * x + z * z) * 0.00073, 18)
      const follow = 1 - smooth(401, 1100, Y)
      const headX = px + (X - lateral) * width - (Y - 404) * h.s * 0.82
      const headY = py + (Y - 404) * h.c + (X - lateral) * h.s * 0.78
      const movedX = shoulderX * (outer ? 0.23 : 0.56) * shoulder
      const movedY = shoulderY * (outer ? 0.29 : 0.61) * shoulder
      const waistX = X + movedX + sway * 0.74 + shift + lean * (Y - 945) * 0.044
      const waistY = Y + movedY + pose.bob + hang + bodyY * 0.71 + X * lean * 0.037
      // With the head turned, depth motion contributes to apparent side
      // motion as well as to length and to the separation shadow.
      const restZ = outer ? -39 : 87
      const lateralDistance = side * (mix(waistX, headX, follow) - sway - shoulderX)
      const chestY = mix(waistY, headY, follow) - bodyY - shoulderY - (X - sway) * lean * 0.055
      const rawZ = restZ + z * 0.76 + 15 * (near - far) + 14 * nod
      const hit = shoulderContact(lateralDistance, chestY, rawZ, outer)
      const displacement = (hit.adjusted - rawZ) * shoulder
      const depth = (0.22 * a + 0.13 * side) * (z + displacement)
      const push = outer
        ? outward * (0.5 * free + 0.5 * below) + side * 18 * shoulderBand
        : pull * below + side * shoulderBand * (7 + 11 * near - 12 * nod) - 18 * roll * free
      const contact = outer ? 0.91 : 1 - 0.26 * shoulderBand * shoulder
      const slide = (x * (outer ? 1.04 : 1.07) + depth) * contact + side * 0.14 * hit.push * shoulder
      const x0 = mix(waistX, headX, follow) + push * shoulder + slide
      const y0 =
        mix(waistY, headY, follow) + (z + displacement) * b * 0.19 - slack - 0.11 * hit.push * shoulder
      const curl = side * (outer ? 22 : 10) * Math.sin(t * Math.PI) * free
      const endX = x0 + curl * shoulder
      const endY = y0 + (outer ? 13 : 0) * below + shoulderBand * shoulder * (11 * near - 5 * far)
      if (outer || !rig.pinContact || Y < 610) return [endX, endY]
      const slideBy = support(endX, endY, hit.adjusted)
      return [endX + slideBy.dx, endY + slideBy.dy]
    }
  }
  function shadow(source, side) {
    const support = collarSupport(torso, side, rig)
    const dynamic = curve(side, 'main')
    const [shoulderX, shoulderY] = torso.shoulderAt(side)
    return (X, Y, u, v) => {
      const [x, y] = source(u, v)
      const [, z] = dynamic(sat((Y - 410) / 931))
      const hit = shoulderContact(
        side * (x - sway - shoulderX),
        y - bodyY - shoulderY - (x - sway) * lean * 0.055,
        87 + 0.76 * limit(z, 91) - 15 * side * a + 14 * nod,
        false,
      )
      const gap =
        (5 + 14 * smooth(0, 98, hit.adjusted - hit.target)) *
        (1 - 0.38 * support(x, y, hit.adjusted).pressure)
      const dx = -rig.lightX * rig.relight * gap + side * 2
      const dy = 4.7 + (0.55 + 0.33 * rig.lightY) * gap
      return [x + dx, y + dy]
    }
  }
  return { back, lock, shadow }
}
