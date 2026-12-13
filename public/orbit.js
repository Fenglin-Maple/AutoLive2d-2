import { eyeTurn } from './bow.js'
import { orbitFit } from './orbitfit.js'
const clamp = (x, min = 0, max = 1) => Math.max(min, Math.min(max, x))
const mix = (x, y, t) => x + (y - x) * t
function ease(x) {
  const t = clamp(x)
  return t * t * (3 - 2 * t)
}

// Both eyes, skin, nose and blush are evaluated before head roll. Angles
// are dimensionless fractions of the two calibrated axes in anatomy.js.
export function orbitState(h, a, b, pose, rig, response, portrait) {
  const depth = rig.depthCue ?? 1,
    emote = rig.emote ?? 1
  const joy = ease((pose.smile - 0.23) / 0.76),
    down = Math.max(0, b),
    up = Math.max(0, -b)
  const close = (side) => clamp(1 - (side < 0 ? pose.l : pose.r))
  const gazeX = clamp(pose.gx + (pose.followEyeX || 0) + (pose.dartX || 0) * emote, -1.3, 1.3)
  const gazeY = clamp(pose.gy + (pose.followEyeY || 0) + (pose.dartY || 0) * emote, -1.3, 1.3)
  const [nx, ny] = h.anchor('nose')
  const tip = [nx + a * depth * (3.8 + 1.8 * down), ny - 1.6 + 2.8 * down - 1.1 * up]
  const nearScale = 1 + 0.044 * Math.abs(a) - 0.04 * b * b
  const farScale = 1 - 0.345 * Math.abs(a) - 0.088 * a * a - 0.04 * b * b
  const curvature = Math.pow(farScale / nearScale, orbitFit.exponent)
  const ratio = mix(farScale / nearScale, curvature, depth)
  function eye(side) {
    const far = Math.max(a * side, 0),
      near = Math.max(0, -a * side)
    const action = side < 0 ? response.left : response.right
    const wink = ease(close(side) - close(-side))
    const cheek =
      clamp(
        0.7 * joy +
          0.2 * wink +
          0.27 * (pose.cheek || 0) +
          0.46 * (side < 0 ? pose.squintL || 0 : pose.squintR || 0) +
          0.14 * joy * close(side),
      ) * emote
    const open =
      (1 - close(side)) *
      (1 - 0.14 * down * down - 0.035 * far * down - 0.073 * far * up) *
      (1 - 0.13 * cheek) *
      (1 - action.narrow)
    const [x, y] = h.anchor('eye', side)
    const sx = far ? farScale : nearScale
    const irisX = far ? nearScale * ratio : sx
    const sy = 1 - 0.07 * b * b - 0.038 * far
    return { side, near, far, action, x, y, open, cheek, wink, sx, sy, irisX }
  }
  const left = eye(-1),
    right = eye(1)
  const state = {
    a,
    b,
    depth,
    emote,
    joy,
    up,
    down,
    tip,
    left,
    right,
    gazeX,
    gazeY,
    portrait,
    rim: h.rim,
    world: h.world,
  }
  const gain = rig.orbitSupport ?? 0
  if (gain && Math.abs(a) > 0.21) {
    const orbit = a > 0 ? right : left
    orbit.reach = fitTemple(state, orbit, pose, rig, gain)
  }
  // Keep the socket shader and soft shadow on the fitted surface. The
  // original anatomy anchors remain available to the fitting diagnostics.
  for (const e of [left, right]) {
    e.center = e.reach ? h.world(...e.reach(e.x, e.y)) : h.world(e.x, e.y)
  }
  return state
}

// Probe the neutral opening BEFORE the extra fit. Use the eyelid's own
// projection and the skull at that height; a blink or gaze must not
// resize the iris. Units are model coordinates before head roll.
function fitTemple(state, e, pose, rig, gain) {
  const { side, far } = e
  const { down, up, b } = state
  const reference = {
    ...e,
    action: { ...e.action, pad: 0 },
    cheek: 0,
    wink: 0,
    open: 1 - 0.14 * down * down - 0.035 * far * down - 0.073 * far * up,
  }
  const neutral = {
    ...state,
    [side < 0 ? 'left' : 'right']: reference,
    gazeY: 0,
    joy: 0,
    world: (x, y) => [x, y],
  }
  const sample = eyeMesh(neutral, { role: 'eye', side }, pose, rig)
  // Sample 3.4% from the outer edge and 47% down the 155 × 107
  // sclera patch. Anchor the expansion near the nasal corner.
  const yRef = 479 + 0.47 * 107
  const [outer, level] = sample(side * (205 - 0.034 * 155), yRef)
  const [inner] = sample(side * 54, yRef)
  const gap = side * (state.rim(side, level) - outer)
  const aim = mix(5.3 + 8 * (1 - far) + up * (4 + 8 * (1 - far)), 1.5 + 4.35 * (1 - far), ease(b / 0.93))
  const active = gain * ease((far - 0.21) / 0.24) * ease((far - 0.12) / (0.34 + 0.32 * up))
  const move = active * clamp(gap - aim, -2, 18)
  const height = 1 + 0.053 * active * ease((far - 0.45) / 0.68)
  const span = Math.max(49, side * (outer - inner))
  return (px, py) => {
    let t = (side * (px - inner)) / span
    if (t > 1) t = 1 + 0.12 * Math.tanh((t - 1) / 0.12)
    if (t < 0) t = 0.12 * Math.tanh(t / 0.12)
    return [px + side * move * t, level + (py - level) * height]
  }
}

// Center of the opaque painted lash line in the source atlas sampled at
// its mesh columns. Closed lids keep the hand-drawn lash tips and line weight.
const seam = [510, 511, 514, 515, 508, 501, 494, 490, 487, 485, 485, 486, 488, 491, 496, 502, 514, 525, 536]
function lashAt(u) {
  const f = 18 * clamp(u),
    i = Math.min(17, Math.floor(f))
  return mix(seam[i], seam[i + 1], f - i)
}
export function eyeMesh(state, part, pose, rig) {
  const { side, role } = part
  const { a, b, world, depth, emote, joy, down, gazeX, gazeY } = state
  const { far, near, action, x, y, open, cheek, wink, sx, sy, irisX } = side < 0 ? state.left : state.right
  const { smile, brow } = pose
  const ball = role === 'iris' || role === 'spark' || role === 'glaze'
  const arch = orbitFit.lidArch * 161
  const asym = emote * side * (pose.arch || 0)
  const half = 1 - open
  const reach = role === 'brow' ? null : side < 0 ? state.left.reach : state.right.reach
  const limit = role === 'brow' ? 0 : eyeTurn(side, a, b, rig)

  return (X, Y, u, v) => {
    const along = (X - side * 127) * side
    const t = clamp((along + 76) / 154)
    const bow = 4 * t * (1 - t)
    // A blink sweeps down. A happy closure raises the cheeks and curves up.
    const smileLid = clamp(0.8 * joy + 0.23 * wink + 0.21 * cheek)
    const closeY =
      553 -
      action.pad * (1.4 + 4.6 * bow) -
      13 * smileLid +
      (7 - (7 + arch) * smileLid) * bow -
      3.1 * t +
      4.1 * down
    const follow = (4.1 * gazeY - 2.4 * cheek) * open
    if (ball) {
      X += gazeX * (20 - 4 * far) + side * 3
      // Follow the rising lid by shifting the eye as a unit; its diameter
      // and the alignment of the pupil, gloss and catchlights are preserved.
      Y += gazeY * 14 - 11.5 * action.pad
      if (role === 'spark') {
        X -= gazeX * 7 + 6 * a + rig.lightX * 5
        Y -= gazeY * 5 + 4 * b + rig.lightY * 3
      }
    } else if (role === 'eye' || role === 'shade') {
      const floor = ease((Y - 527) / 58)
      const raised =
        Y + (bow * 8.7 - 2.9) * floor - (10 * cheek + 5.9 * action.pad) * floor * (0.4 + 0.6 * bow)
      Y = mix(closeY + 0.018 * (Y - 530), raised, open) + follow
    } else if (role === 'lash') {
      const base = lashAt(side < 0 ? u : 1 - u)
      const closed =
        closeY + 0.75 * (Y - base) - 0.53 * Math.max(0, Y - base - 8) + smileLid * 2.8 * (1 - bow)
      Y = mix(Y, closed, half) + follow - 3 * cheek * bow * open
    } else if (role === 'lower') {
      Y =
        mix(
          Y + 6.1 * bow - (10 * cheek + 5.9 * action.pad) * (0.4 + 0.6 * bow),
          closeY + 3 + (Y - 576) * 0.29,
          half,
        ) + follow
    } else if (role === 'crease') {
      Y += half * (43 - 29 * smileLid) + follow - 3 * cheek - 3 * action.pad
    } else if (role === 'brow') {
      Y += -brow * 30 - smile * 6 + along * (0.14 * brow + 0.053 * smile) - 4 * near + down * 3
      // The inner third and arch do more of the work than the brow tail.
      Y -= action.brow * (0.66 + 0.45 * bow - 0.24 * t) + action.pad * (4.1 * bow - 5.6 * t)
      Y += emote * (wink * 6.2 - 5 * joy * bow + 3.4 * gazeY) - (13 + along * 0.15) * asym
    }
    // Iris and specular are on a rounded eyeball. Its gaze and size remain
    // independent of closing the white stencil. Tangents flatten at the rim.
    const dx = X - side * 113,
      dy = Y - 540.5
    const scale = ball ? irisX : sx
    const curve = ball ? 0.00048 : 0.00085
    const wrap = depth * (ball ? 1 : 0.28)
    // The inner corner curves around the nasal plane before the depth mask
    // cuts the iris. Keep the lash taper rather than slicing its tip off.
    const inner = ease((-side * dx) / 87)
    const avoid = depth * side * ease((far - 0.39) / 0.66) * (0.8 + 9.3 * state.up)
    const corner = ball ? 0 : avoid * inner
    const Xp =
      x +
      corner +
      dx * scale -
      curve * a * dx * dx -
      dy * a * (0.034 + 0.031 * b) -
      wrap * a * (ball ? 0.00061 * dy * dy : 0.00031 * dy * dy)
    const Yp =
      y +
      dy * (ball ? 1 - 0.048 * b * b - 0.017 * far : sy) -
      0.131 * a * b * dx -
      (ball ? 0.00053 : 0.00079) * b * dx * dx +
      0.00032 * side * a * dx * dx
    const [rx, ry] = state.portrait.socket(side, dx, dy, ball)
    if (!limit) {
      return reach ? world(...reach(Xp + rx, Yp + ry)) : world(Xp + rx, Yp + ry)
    }
    const outside = side * dx
    const outer = ease((outside - 12) / 86)
    const tip = role === 'lash' ? Math.max(0, outside - 90) : 0
    const arc = Math.exp(-((dy / 46) ** 2))
    const shift = ball ? -2.4 - 0.067 * outside + 1.8 * arc : -4.1 - 6 * outer + 9 * arc * outer + 0.26 * tip
    const px = Xp + rx + side * limit * shift
    const lid = role === 'lash' || role === 'crease' || role === 'eye' || role === 'shade'
    const dome = lid ? bow * open * ease((547 - Y) / 35) : 0
    const py = Yp + ry + limit * ((ball ? 0.7 : 4.7) * outer - 0.1 * tip - 6.4 * dome)
    // A soft limit turns the orbital patch back in before it meets the
    // silhouette. Keep the external brush free to taper beyond the rim.
    const margin = 7 - 13 * ease(tip / 32)
    const over = side * (px - state.rim(side, py)) + margin
    const tuck = 0.445 * (over + Math.hypot(over, 11))
    const clear = ease((far - 0.27) / 0.37) * (rig.farEye ?? 0)
    const resolved = px - side * clear * tuck
    return reach ? world(...reach(resolved, py)) : world(resolved, py)
  }
}
