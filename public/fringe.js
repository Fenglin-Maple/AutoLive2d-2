import { capFloor, projectWhorl } from './whorl.js'
import { templeBend } from './temple-arc.js'
import { rootProjector } from './root-arc.js'
import { fringeFit } from './fringe-fit.js'
import { relief, contextZ, maps } from './relief.js'

// Trace the painted parting, split ends and long curved ink seams in original
// atlas coordinates. [source y, left bank, right bank]. Neighbouring banks
// overlap on the hidden side. Each row is a cross section of one lock.
// Metadata per lock: side, local Z lift, arch height, torsion, shell thickness,
// casting / receiving channel (1..3), start and end of root feathering.
const sections = {
  cap: [
    0,
    0,
    0,
    0,
    0,
    0,
    2,
    0,
    0,
    [
      [0, 0, 1254],
      [446, 0, 1254],
    ],
  ],
  fringeL: [
    -1,
    -12,
    6,
    0.55,
    3,
    0,
    2,
    222,
    337,
    [
      [202, 411, 628],
      [300, 294, 511],
      [400, 251, 484],
      [525, 196, 444],
      [570, 167, 407],
      [630, 152, 385],
      [700, 130, 369],
      [737, 122, 342],
      [773, 121, 325],
      [852, 121, 295],
      [914, 197, 274],
      [956, 282, 282],
    ],
  ],
  fringeR: [
    1,
    -12,
    6,
    0.58,
    3,
    0,
    2,
    222,
    337,
    [
      [202, 635, 841],
      [300, 713, 986],
      [400, 741, 1007],
      [525, 768, 1078],
      [570, 821, 1093],
      [630, 834, 1108],
      [695, 861, 1123],
      [720, 906, 1129],
      [773, 920, 1136],
      [850, 960, 1130],
      [918, 981, 1062],
      [956, 977, 977],
    ],
  ],
  threadL: [
    -1,
    -2,
    1,
    1.35,
    0.9,
    0,
    2,
    605,
    723,
    [
      [600, 313, 371],
      [680, 329, 361],
      [713, 330, 359],
      [740, 330, 359],
      [782, 326, 360],
      [845, 327, 361],
      [900, 347, 371],
    ],
  ],
  threadR: [
    1,
    -2,
    1,
    1.32,
    0.9,
    0,
    2,
    590,
    693,
    [
      [580, 865, 902],
      [675, 864, 902],
      [702, 862, 902],
      [723, 873, 906],
      [756, 876, 913],
      [816, 873, 917],
      [887, 869, 912],
    ],
  ],
  innerL: [
    -1,
    -16,
    4,
    1.11,
    2,
    0,
    1,
    250,
    373,
    [
      [213, 573, 634],
      [340, 478, 579],
      [461, 426, 536],
      [541, 421, 548],
      [624, 448, 558],
      [689, 450, 546],
      [730, 456, 517],
      [750, 460, 508],
      [757, 463, 508.4],
      [783, 469, 515],
      [820, 482, 526],
      [856, 497, 540],
      [896, 526, 555],
    ],
  ],
  innerR: [
    1,
    -17,
    4,
    1.18,
    2,
    0,
    1,
    250,
    373,
    [
      [213, 622, 678],
      [340, 649, 751],
      [460, 692, 807],
      [539, 705, 806],
      [620, 706, 790],
      [697, 701, 785],
      [748, 711, 778],
      [787, 727, 765],
      [795, 726.5, 761],
      [821, 721, 755],
      [870, 699, 741],
      [922, 674, 706],
    ],
  ],
  wispL: [
    -1,
    7,
    4,
    1.32,
    2.8,
    1,
    0,
    228,
    342,
    [
      [201, 607, 628],
      [261, 527, 555],
      [340, 474, 517],
      [400, 446, 482],
      [480, 419, 468],
      [540, 409, 465],
      [630, 398, 449],
      [694, 389, 449],
      [786, 403, 453],
      [882, 428, 471],
    ],
  ],
  wispR: [
    1,
    6,
    4,
    1.24,
    2.7,
    1,
    0,
    228,
    342,
    [
      [201, 648, 654],
      [261, 704, 712],
      [340, 716, 758],
      [402, 741, 783],
      [480, 747, 803],
      [545, 755, 816],
      [628, 785, 828],
      [705, 782, 843],
      [779, 779, 836],
      [884, 759, 816],
    ],
  ],
  reverse: [
    1,
    -3,
    7,
    0.78,
    3.5,
    0,
    1,
    217,
    333,
    [
      [199, 617, 650],
      [300, 532, 709],
      [397, 523, 735],
      [504, 529, 742],
      [625, 547, 732],
      [713, 557, 740],
      [768, 573, 735],
      [787, 580, 728],
      [800, 586, 725],
      [823, 591, 719],
      [866, 598, 698],
      [901, 612, 673],
      [911, 618, 662],
      [922, 626, 643],
      [932, 621, 642],
      [941, 612, 640],
      [957, 596, 626],
    ],
  ],
  center: [
    0,
    7,
    10,
    0.94,
    5.6,
    1,
    3,
    207,
    308,
    [
      [200, 619, 637],
      [280, 529, 604],
      [360, 479, 593],
      [450, 459, 596],
      [535, 465, 612],
      [625, 481, 625],
      [704, 493, 604],
      [740, 503, 610],
      [750, 507, 612],
      [757, 508.4, 614],
      [783, 515, 622],
      [820, 526, 630],
      [856, 540, 638],
      [896, 565, 655],
      [918, 584, 663],
      [921, 593, 665],
      [925, 612, 669],
      [932, 642, 673],
      [941, 650, 680],
      [958, 672, 704],
    ],
  ],
  wingL: [
    -1,
    10,
    12,
    0.92,
    5.8,
    2,
    0,
    207,
    313,
    [
      [192, 0, 532],
      [260, 0, 442],
      [330, 0, 384],
      [400, 0, 336],
      [484, 0, 293],
      [583, 0, 260],
      [682, 0, 246],
      [779, 0, 246],
      [867, 0, 257],
      [902, 0, 266],
      [947, 0, 288],
      [989, 0, 331],
      [1033, 0, 401],
      [1180, 0, 423],
    ],
  ],
  wingR: [
    1,
    10,
    12,
    0.94,
    5.8,
    2,
    0,
    207,
    313,
    [
      [192, 706, 1254],
      [260, 810, 1254],
      [330, 874, 1254],
      [400, 916, 1254],
      [484, 955, 1254],
      [583, 985, 1254],
      [682, 1002, 1254],
      [779, 1005, 1254],
      [866, 1002, 1254],
      [910, 991, 1254],
      [948, 972, 1254],
      [992, 914, 1254],
      [1032, 840, 1254],
      [1180, 836, 1254],
    ],
  ],
  curl: [
    0,
    27,
    8,
    1.16,
    4.2,
    3,
    0,
    236,
    377,
    [
      [201, 620, 635],
      [257, 546, 608],
      [350, 511, 594],
      [420, 490, 594],
      [469, 486, 600],
      [531, 490, 610],
      [582, 505, 624],
      [643, 533, 640],
      [692, 567, 648],
      [727, 604, 657],
      [755, 644, 671],
      [777, 698, 698],
    ],
  ],
}
export const locks = Object.fromEntries(
  Object.entries(sections).map(([id, s], index) => {
    const [side, z, arch, flex, wall, cast, receive, start, end, rows] = s
    return [id, { id, index, side, z, arch, flex, wall, cast, receive, start, end, rows }]
  }),
)
// The crescent is painted across the two central locks. Follow the
// thin curved stroke inside its original editable cage.
export const crescent = {
  ...locks.curl,
  rows: [
    [201, 620, 635],
    [257, 546, 608],
    [315, 523, 570],
    [350, 509, 546],
    [385, 498, 523],
    [420, 489, 512],
    [469, 483, 512],
    [504, 484, 516],
    [535, 487, 519],
    [565, 493, 526],
    [595, 501, 537],
    [625, 512, 550],
    [655, 526, 564],
    [685, 544, 581],
    [715, 568, 604],
    [730, 582, 616],
    [745, 599, 632],
    [760, 620, 654],
    [770, 641, 675],
    [775, 663, 694],
    [778, 690, 695],
  ],
}
const sat = (t) => Math.max(0, Math.min(1, t))
function ease(l, r, x) {
  const t = sat((x - l) / (r - l))
  return t * t * (3 - 2 * t)
}
// Hermite interpolation keeps the edges smooth up to the narrow tips.
export function section(lock, y) {
  const r = lock.rows
  let i = 0
  while (i < r.length - 2 && y > r[i + 1][0]) i++
  const p = r[Math.max(0, i - 1)],
    a = r[i],
    b = r[i + 1],
    q = r[Math.min(r.length - 1, i + 2)]
  const span = b[0] - a[0],
    t = sat((y - a[0]) / span)
  const bank = (k) => {
    const m = (b[k] - p[k]) / (b[0] - p[0]),
      n = (q[k] - a[k]) / (q[0] - a[0])
    return a[k] + (b[k] - a[k]) * t * t * (3 - 2 * t) + span * t * (1 - t) * ((1 - t) * m - t * n)
  }
  const fade = lock.id === 'cap' ? 1 - ease(364, 440, y) : ease(lock.start, lock.end, y)
  const wall = ease(298, 554, y) * (1 - ease(r.at(-1)[0] - 134, r.at(-1)[0], y))
  return [bank(1), bank(2), fade, wall]
}
// A 1254 × 14 lookup surface. Both the shadow and beauty passes sample the
// same subpixel boundaries; independent cages never cut across a horizontal row.
export function lockTable() {
  const list = Object.values(locks),
    data = new Float32Array(1254 * 4 * list.length)
  for (const lock of list)
    for (let y = 0; y < 1254; y++) data.set(section(lock, y + 0.5), 4 * (1254 * lock.index + y))
  return { height: list.length, data }
}
// Extra lookup row for the hidden paint, independent of the 14 masks.
export function studioTable() {
  const base = lockTable()
  const data = new Float32Array(base.data.length + 1254 * 4)
  data.set(base.data)
  const mid = (k) => {
    const [a, b] = section(crescent, k)
    return (a + b) * 0.5
  }
  for (let y = 0; y < 1254; y++) {
    const [l, r] = section(crescent, y + 0.5)
    const slope = (mid(y + 4.5) - mid(y - 3.5)) / 8
    data.set([l, r, 1 / Math.hypot(1, slope), -slope / Math.hypot(1, slope)], base.data.length + 4 * y)
  }
  return { height: base.height + 1, data }
}
// Cross sections sweep over a dome tangent to the fitted parting. Preserve
// the parting's measured Z. Avoid the sharp change in horizontal velocity
// when the V4 cap transitioned directly to independently pulled tips.
const measured = maps.clayLandmarks
const forward = 223 + (measured.bang - measured.eye) * 1.5
// Centerline constrained by the crown, the parting and the frontal clay
// range. Soft approach to the fringe peak keeps diagonal bows continuous.
const dome = (y) => forward - (forward - 88) * Math.max(0, 1 - y / 489) ** 1.96
const rolloff = (x) => x * x - Math.max(0, Math.abs(x) - 206) ** 2
const bound = (x, m) => m * Math.tanh(x / m)
// Horizontal sections follow the painted banks, not the bounding box.
// Limit the depth slope near the narrow tips. The apparent half-width
// of the rolled ellipse follows the same support construction as the jaw.
export function lockSection(lock, X, Y, yaw) {
  const [l, r, fade, wall] = section(lock, ((Y + 2) * 1254) / 719)
  const radius = Math.max(0, ((r - l) * 375) / 1254)
  const offset = X - (((r + l) * 375) / 1254 - 375)
  const q = Math.max(-1, Math.min(1, offset / Math.max(7, radius)))
  const arch = Math.min(0.31 * radius, 1.45 * lock.arch)
  const crown = arch * (1 - q * q) ** 2
  const exposed = Math.hypot(radius * Math.cos(yaw), arch * Math.sin(yaw)) - radius * Math.cos(yaw)
  return { crown, expansion: q * exposed * wall, radius, fade, wall, q }
}
export function projectHair(h, a, b, rig, pose, strand) {
  const lift = Math.max(0, -b),
    nod = Math.max(0, b)
  const strength = rig.plane ?? 1
  const follow = templeBend(h, a, b, rig.templeWrap)
  const whorl = projectWhorl(h, a, b, rig.partingDepth)
  const roots = rootProjector(h, a, b, rig.rootArc)
  // Horizontal and vertical compression compound when looking diagonally
  // down. Ease away the extra slope before a bank can turn inside out.
  const [depthX] = h.at(0, 430, 1),
    [baseX] = h.at(0, 430, 0)
  const compression = ease(0.64, 1.1, Math.abs(a)) * ease(0.56, 1.1, b)
  const [px, py] = h.anchor('part'),
    [qx, qy] = h.at(0, 111, dome(111))
  const topY = h.at(0, 0, dome(0))[1]
  const sway = bound(pose.swing * rig.physics, 39)
  const bend = bound(pose.tip * rig.physics, 40)
  const bounce = bound(pose.lift * rig.physics, 34)
  return (part) => {
    const { id, side, lock } = part
    const cheek = part.role === 'cheekLock',
      wing = id.startsWith('wing')
    const thread = id.startsWith('thread')
    const volume = (rig.lockVolume ?? 0) * Math.min(1, strength) * (1 - 0.52 * compression)
    const shaped = volume > 0 && !cheek && id !== 'cap'
    const fix =
      wing || cheek || id.startsWith('fringe')
        ? fringeFit.temple
        : id === 'curl'
          ? fringeFit.over
          : fringeFit.middle
    const z = cheek ? -8 : lock.z
    const flex = cheek ? 1.2 : lock.flex
    const late = thread ? 0.24 : cheek ? 0.56 : id === 'reverse' ? 0.28 : id === 'curl' ? 0.08 : 0.16
    const fineLock = thread || id.startsWith('wisp') || id === 'curl'
    const deep = id.startsWith('inner') || id.startsWith('fringe') || id === 'reverse'
    const residual = fineLock ? pose.flyaway : deep ? pose.fringeBase : pose.swing
    const relative = bound(((residual ?? pose.swing) - pose.swing) * rig.physics, 15)
    const flutter = sway + relative * 0.68
    const near = Math.max(0, -a * side),
      far = Math.max(0, a * side)
    const start = cheek ? 500 : thread ? 380 : wing ? 273 : 205
    const end = cheek ? 670 : thread ? 492 : wing ? 651 : id === 'curl' ? 447 : 525
    const impulse =
      (flutter * (1 - late) + bend * late) * (0.34 + 0.08 * near - 0.075 * far) + side * bounce * 0.066
    const extra = cheek ? 0.16 * strand(side, 0.9) + side * 4 * pose.smile : 0
    const sample = (X, Y, u, v) => {
      const U = (X + 375) / 750,
        V = (Y + 2) / 719
      const spread = ease(103, 400, Y),
        root = 1 - ease(-8, 128, Y)
      const sectionWeight = ease(147, 354, Y)
      const loose = ease(start, end, Y)
      const macro = forward + 1.43 * (contextZ(U, V) - measured.bang)
      const base = dome(Y) - (0.00088 + 0.00041 * spread) * rolloff(X)
      const broad = 0.135 * bound(macro - base, 33) * spread * (1 - ease(188, 305, Math.abs(X)))
      const fine = 0.2 * relief(U, V) * sectionWeight
      // A convex transverse arc for each lock. Its radius is limited even
      // at the ends so a point cannot turn inside out at extreme yaw.
      const arch = cheek ? 0 : lock.arch * Math.cos((u - 0.5) * Math.PI)
      // A seam on the compressed side has very little projected width.
      // Gradually join the roots on that side, then free the drawn tips.
      const fused =
        wing || id.startsWith('fringe')
          ? 0.56 * far
          : id.startsWith('wisp') || id.startsWith('inner')
            ? 0.61 * (1 - ease(296, 423, Y))
            : 0
      const layer = (z + arch) * sectionWeight * strength * (1 - 0.36 * loose) * (1 - fused)
      let correction = 0,
        widen = 0
      if (volume && (shaped || cheek)) {
        // Keep the parting attached. The tips follow the clay parallax.
        const t = ease(193, wing || cheek ? 632 : id === 'curl' ? 438 : 524, Y)
        correction = fix * t
        // Preserve the fitted eye clearance at a receding temple. The
        // oblique pitch already wraps the central tip around the brow.
        const temple = wing || cheek || id.startsWith('fringe')
        const hold = temple ? 0.91 * ease(0.07, 0.85, far) : 0.78 * ease(0.06, 0.54, Math.abs(a * b))
        widen -= correction * volume * (depthX - baseX) * hold
        if (shaped) {
          const ring = lockSection(id === 'curl' ? crescent : lock, X, Y, 0.64 * a)
          const relief = ring.wall * sectionWeight * (1 - 0.49 * far)
          correction += relief * (ring.crown - arch * 0.8 + z * 0.2)
          widen += ring.expansion * volume
        }
      }
      const d = base + broad + fine + layer + correction * volume
      const [sx, sy] = h.at(X, Y, d)
      const inner = 1 - ease(0, 380, Math.abs(X))
      const attach = inner * (1 - spread) * (1 - root)
      const glide = ease(120, 616, Y)
      const shift = a * ((30 * lift - 32 * nod) * root - (19 + 28 * nod + 17 * lift) * glide)
      const rim = ease(125, 330, Math.abs(X))
      const bank = ease(-214, 354, X * a)
      const rear = ease(-75, 320, -X * a)
      const wrap =
        X * a * a * (0.01 - 0.045 * (1 - spread)) -
        a * (1 - spread) * rear * (54 + 36 * nod - 36 * lift) -
        a * rim * spread * 12 -
        a * (bank - 0.28) * (18 + 21 * nod + 4 * lift) -
        a * nod * 11 * (1 - spread)
      const roll = side * (wing || cheek ? 1 : 0) * loose * (7 * lift + 5 * near + 6 * nod)
      const inertia = loose * (flex * impulse + extra) * (1 - 0.32 * far)
      const x =
        sx +
        widen +
        shift +
        wrap +
        (px - qx) * attach +
        roll +
        inertia -
        a * 5 * glide -
        a * rim * spread * far * 6
      const y =
        sy +
        (nod * 52 + lift * 7 - topY) * root +
        (h.at(0, Y, dome(Y))[1] - sy) * (0.78 * root + 0.17 * (1 - spread)) +
        (py - qy) * attach -
        nod * glide * 24 -
        nod * (1 - spread) * ease(65, 325, Math.abs(X)) * 47 +
        lift * 13 * ease(108, 300, Math.abs(X)) * (1 - spread) +
        loose * ((bounce * 0.145 + 0.093 * Math.abs(sway)) * flex + (wing || cheek ? 10 * lift : 0))
      const out = roots && !cheek ? roots(X, Y, x, y) : [x, y]
      if (id === 'cap' && whorl && Y < capFloor) return whorl(X, Y, out[0], out[1])
      return follow ? follow(X, Y, out[0], out[1]) : out
    }
    // The hanging tips sweep around the cheek when the eye socket rises.
    // Evaluate one soft collision per bundle and distribute the correction
    // along its free length. The apex never moves with a blink or a saccade.
    let dx = 0,
      dy = 0
    if (wing || cheek) {
      const [l, t, w, height] = part.box
      const x0 = side * (cheek ? 126 : 146),
        y0 = cheek ? 633 : 600
      const [tx, ty] = sample(x0, y0, (x0 - l) / w, (y0 - t) / height)
      const [ex, ey] = h.anchor('eye', side)
      const proximity = 1 - ease(30, 100, Math.abs(tx - ex))
      const weight = proximity * (rig.depthCue ?? 1) * 0.92 * (1 - ease(0.0, 0.77, far))
      const space = (cheek ? 81 : 65) - (ty - ey)
      const amount = 0.5 * (space + Math.sqrt(space * space + 25))
      dy = weight * bound(amount, 48)
      dx = weight * side * bound(Math.max(0, 31 - side * (tx - ex)), 21)
    }
    // The lifted cheek carries the visible ends of both overlapping
    // layers. Use atlas coordinates so their painted overlap stays closed.
    const clear =
      wing || cheek
        ? ease(0.24, 0.99, near) *
          ease(0.05, 1, b) *
          Math.min(1.25, (rig.contour ?? 1) * (rig.cheekVolume ?? 1))
        : 0
    return (X, Y, u, v) => {
      const [x, y] = sample(X, Y, u, v)
      const weight =
        wing || cheek ? ease(wing ? 464 : 497, wing ? 610 : 650, Y) * (1 - ease(179, 309, Math.abs(X))) : 0
      // Comb the overlapping temple windows towards the front of the
      // helix. Shared coordinates leave the root and eye clearance fixed.
      const earSpace =
        ease(0.38, 1, near) *
        (1 - ease(0.02, 0.74, Math.abs(b))) *
        ease(159, 284, Math.abs(X)) *
        ease(322, 524, Y) *
        (1 - ease(554, 674, Y))
      const slide = clear * ease(523, 656, Y) * (1 - ease(210, 293, Math.abs(X)))
      return h.world(x + dx * weight + side * (13 * slide - 19 * earSpace), y + dy * weight - 15 * slide)
    }
  }
}
