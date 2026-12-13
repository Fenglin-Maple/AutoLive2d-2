import { crest, projectCrest } from './crest.js'
import { projectHeadHair, stillHeadHair } from './head-hair.js'
import { stillTemple, projectGravity } from './gravity.js'
import { projectBow } from './bow.js'
import { projectSidelocks } from './sidelock.js'
import { supportWhorl } from './whorl.js'
import { curveHair, arcPanel } from './temple-curve.js'
import { templeProjector, templeFollow } from './temple-arc.js'
import { stillExpression, expressionState } from './expression.js'
import { defaultLook, appearance, jawLooks } from './look.js'
import { portraitFrame } from './portrait.js'
import { profileState } from './profile.js'
import { torsoFrame, stillCloth } from './torso.js'
import { drapeFrame } from './drape.js'
import { stillHair } from './locks-motion.js'
import { castJawShadow } from './jaw.js'
import { rigVersion } from './version.js'
import { orbitState, eyeMesh } from './orbit.js'
import { mouthShape, oralProject } from './mouth.js'
import { projectHair } from './fringe.js'
import { parts } from './parts.js'
import { makeHead } from './volume.js'
export { parts }
const cap = parts.find((p) => p.id === 'cap')
export const editableParts = parts.slice()
editableParts.splice(editableParts.indexOf(cap) + 1, 0, crest)
// Units are model pixels. Positive X is screen right, positive Y is down.
// Texture rectangles reference the unmodified source atlases, never the stage.
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v))
export const mix = (a, b, t) => a + (b - a) * t
export function smooth(a, b, x) {
  const t = clamp((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}
export const rest = () => ({
  x: 0,
  y: 0,
  z: 0,
  l: 1,
  r: 1,
  mouth: 0,
  ...stillHair,
  ...stillTemple,
  ...stillHeadHair,
  crestArch: 0,
  crestTail: 0,
  crestSway: 0,
  ...stillCloth,
  ...stillExpression,
  jawLag: 0,
  spread: 0,
  press: 0,
  slide: 0,
  smile: 0.24,
  brow: 0,
  gx: 0,
  gy: 0,
  round: 0,
  tongue: 0,
  sway: 0,
  tip: 0,
  swing: 0,
  flyaway: 0,
  fringeBase: 0,
  lift: 0,
  lagL1: 0,
  lagL2: 0,
  lagL3: 0,
  lagR1: 0,
  lagR2: 0,
  lagR3: 0,
  bob: 0,
  torsoX: 0,
  torsoY: 0,
  torsoRoll: 0,
  sail: 0,
  followEyeX: 0,
  followEyeY: 0,
  dartX: 0,
  dartY: 0,
  cheek: 0,
  squintL: 0,
  squintR: 0,
  arch: 0,
  corner: 0,
  hand: 0,
  hx: -360,
  hy: 900,
  rot: 0,
  raise: 0,
  side: -1,
})
export const keys = ['左上', '上', '右上', '左', '正面', '右', '左下', '下', '右下']
export const newRig = () => ({
  version: rigVersion,
  ...defaultLook,
  rootArc: 0,
  templeWrap: 0,
  templeDetails: true,
  templeCurve: 0,
  templeFall: 0,
  partingDepth: 0,
  templeWidth: 0,
  templeDepth: 0,
  bowGap: 0,
  rootLay: 0,
  farEye: 0,
  templeFill: 0,
  orbitSupport: 0,
  sideGravity: 0,
  crestStand: 0,
  templeGuard: 0,
  bangSwing: 0,
  fineSwing: 0,
  earSwing: 0,
  crestFree: false,
  crestLift: 0.65,
  crestCurl: 0,
  crestSpring: 1,
  partingLight: true,
  lockVolume: 1,
  lockOverlap: 1,
  hairGlints: true,
  pinContact: 1,
  chinReturn: 1,
  faceDepth: 1,
  faceLight: 1,
  jawCurve: 1,
  rearVolume: 1,
  smileFollow: 1,
  talkFollow: 1,
  earTrim: 1,
  cheekVolume: 1,
  bodyTurn: 1,
  breathe: 1,
  fabric: 1,
  longSwing: 1,
  shoulder: 1,
  shadeLocks: 0.84,
  jawDrive: 1,
  lipDepth: 1,
  depthCue: 1,
  emote: 1,
  plane: 1,
  contour: 1,
  groups: {},
  physics: 1,
  turn: 1,
  tilt: 1,
  trim: 0.83,
  relight: 0.68,
  lightX: -0.53,
  lightY: 0.61,
})
export const gridSize = 5
export const neutralKey = () => ({ dx: 0, dy: 0, w: 1, h: 1, offset: Array(gridSize * gridSize * 2).fill(0) })
export function parseRig(data) {
  if (
    !Number.isInteger(data?.version) ||
    data.version < 1 ||
    data.version > rigVersion ||
    typeof data.groups !== 'object' ||
    !data.groups
  )
    throw Error('格式不符')
  const out = newRig()
  const num = (n, min, max) => {
    if (!Number.isFinite(n) || n < min || n > max) throw Error('参数超出范围')
    return n
  }
  out.physics = num(data.physics, 0, 2)
  out.turn = num(data.turn, 0, 1.1)
  out.tilt = num(data.tilt, 0, 1.1)
  if (data.version >= 13) {
    if (data.crestFree !== undefined) {
      if (typeof data.crestFree !== 'boolean') throw Error('独立呆毛开关无效')
      out.crestFree = data.crestFree
    }
    for (const k of ['crestLift', 'crestSpring', 'crestCurl'])
      if (data[k] !== undefined) out[k] = num(data[k], k === 'crestCurl' ? -1 : 0, 1)
    if (data.templeWrap !== undefined) out.templeWrap = num(data.templeWrap, 0, 1)
    if (data.templeDetails !== undefined) {
      if (typeof data.templeDetails !== 'boolean') throw Error('鬓发细束开关无效')
      out.templeDetails = data.templeDetails
    }
    if (data.partingLight !== undefined) {
      if (typeof data.partingLight !== 'boolean') throw Error('发根明暗开关无效')
      out.partingLight = data.partingLight
    }
    for (const key of [
      'rootArc',
      'templeCurve',
      'templeFall',
      'partingDepth',
      'templeWidth',
      'templeDepth',
      'bowGap',
      'rootLay',
      'farEye',
      'templeFill',
      'orbitSupport',
      'sideGravity',
      'crestStand',
      'templeGuard',
      'bangSwing',
      'fineSwing',
      'earSwing',
    ])
      if (data[key] !== undefined) out[key] = num(data[key], 0, 1)
    for (const k of ['lockVolume', 'lockOverlap', 'pinContact']) out[k] = num(data[k], 0, 1)
    if (typeof data.hairGlints !== 'boolean') throw Error('发丝高光开关无效')
    out.hairGlints = data.hairGlints
  }
  if (data.version >= 12) {
    if (typeof data.jawMode !== 'string' || !Object.hasOwn(jawLooks, data.jawMode))
      throw Error('下颌方案无效')
    out.jawMode = data.jawMode
    for (const k of ['v11Features', 'faceShadows']) {
      if (typeof data[k] !== 'boolean') throw Error('五官光影开关无效')
      out[k] = data[k]
    }
    for (const k of ['neckSoftness', 'frontSoftness']) out[k] = num(data[k], 0, 1)
  }
  if (data.version >= 11) {
    for (const k of ['chinReturn', 'faceDepth', 'faceLight']) out[k] = num(data[k], 0, 1.25)
  }
  if (data.version >= 10) {
    for (const k of ['jawCurve', 'rearVolume', 'smileFollow', 'talkFollow']) out[k] = num(data[k], 0, 1.25)
  }
  if (data.version >= 9) {
    for (const key of ['earTrim', 'cheekVolume', 'bodyTurn', 'breathe', 'fabric'])
      out[key] = num(data[key], 0, 1.25)
  }
  if (data.version >= 8) {
    out.longSwing = num(data.longSwing, 0, 1.5)
    out.shoulder = num(data.shoulder, 0, 1.25)
    out.shadeLocks = num(data.shadeLocks, 0, 1)
  }
  if (data.version >= 7) {
    out.jawDrive = num(data.jawDrive, 0, 1.25)
    out.lipDepth = num(data.lipDepth, 0, 1.25)
  }
  if (data.version >= 6) {
    out.depthCue = num(data.depthCue, 0, 1.25)
    out.emote = num(data.emote, 0, 1.25)
  }
  if (data.version >= 5) {
    out.plane = num(data.plane, 0, 1.25)
    out.contour = num(data.contour, 0, 1.25)
  }
  if (data.version >= 3) {
    out.trim = num(data.trim, 0, 1)
    out.relight = num(data.relight, 0, 1)
    out.lightX = num(data.lightX, -1, 1)
    out.lightY = num(data.lightY, -1, 1)
  }
  for (const { id } of editableParts) {
    const g = data.groups[id]
    if (!g) continue
    const group = (out.groups[id] = { hidden: !!g.hidden, shapes: {} })
    for (let i = 0; i < 9; i++) {
      const s = g.shapes?.[i]
      if (!s) continue
      if (!Array.isArray(s.offset) || s.offset.length !== 50) throw Error('网格尺寸异常')
      group.shapes[i] = {
        dx: num(s.dx, -200, 200),
        dy: num(s.dy, -200, 200),
        w: num(s.w, 0.5, 1.5),
        h: num(s.h, 0.5, 1.5),
        offset: s.offset.map((p) => num(p, -150, 150)),
      }
    }
  }
  return out
}
// Partition of unity over the 3 × 3 pose grid. Independent corrections at all four corners.
export function weights(x, y) {
  const rows = [Math.max(0, -y), 1 - Math.abs(y), Math.max(y, 0)],
    cols = [Math.max(0, -x), 1 - Math.abs(x), Math.max(x, 0)]
  return rows.flatMap((row) => cols.map((col) => row * col))
}
function blendKeys(group, weights) {
  if (!group) return null
  let k
  for (let i = 0; i < 9; i++) {
    const s = group.shapes[i],
      f = weights[i]
    if (!s || !f) continue
    k ??= neutralKey()
    k.dx += s.dx * f
    k.dy += s.dy * f
    k.w += (s.w - 1) * f
    k.h += (s.h - 1) * f
    for (let j = 0; j < 50; j++) k.offset[j] += s.offset[j] * f
  }
  return k
}
function lattice(k, u, v) {
  const col = Math.min(3, Math.floor(u * 4)),
    row = Math.min(3, Math.floor(v * 4)),
    a = u * 4 - col,
    b = v * 4 - row
  const val = (i) => mix(mix(k[i], k[i + 2], a), mix(k[i + 10], k[i + 12], a), b)
  const i = 2 * (row * 5 + col)
  return [val(i), val(i + 1)]
}
export function frame(pose, rig) {
  const { x, y, z, bob, smile, mouth, brow } = pose
  const a = x * rig.turn,
    b = y * rig.tilt,
    up = Math.max(0, -b),
    down = Math.max(0, b)
  const look = appearance(pose, rig)
  const profile = profileState(a, b, rig)
  const trim = (rig.trim ?? 0.83) * smooth(0.08, 1.04, Math.abs(a))
  const response = expressionState(pose, rig)
  const lips = mouthShape(pose, rig, response)
  const h = makeHead(a, b, z, bob, lips.hinge.jaw, !rig.groups.cap?.hidden, rig.contour, lips.hinge, {
    ...rig,
    chinReturn: look.chinReturn,
  })
  const drift = pose.sway * rig.physics,
    swing = (pose.swing ?? 0) * rig.physics,
    lift = (pose.lift ?? 0) * rig.physics
  const ws = weights(x, y)
  const ox = pose.torsoX ?? 0
  const sail = (pose.sail ?? 0) * rig.physics
  const portrait = portraitFrame(h, a, b, look)
  const eyes = orbitState(h, a, b, pose, rig, response, portrait)
  const oral = oralProject(h, lips, rig, portrait)
  function strand(side, t) {
    const key = side < 0 ? 'lagL' : 'lagR',
      s = 1 - t
    const p1 = pose[key + 1] || 0,
      p2 = pose[key + 2] || 0,
      p3 = pose[key + 3] || 0
    return rig.physics * (3 * t * s * s * p1 + 3 * t * t * s * p2 + t * t * t * p3)
  }

  const torso = torsoFrame(pose, rig, h, a, b)
  const drape = drapeFrame(h, pose, rig, a, b, trim, torso)
  const followTemple = templeFollow(h, a, rig.templeWrap)
  const combed = curveHair(h, a, b, rig, projectHair(h, a, b, rig, pose, strand), parts)
  const bowed = projectBow(h, a, b, rig, projectSidelocks(h, a, b, rig, pose, combed))
  const hair = projectGravity(a, b, rig, pose, bowed)
  const follow = projectHeadHair(a, b, rig, pose)
  function build(part) {
    const { id, role, side, flex } = part
    if (part.ocular) return eyeMesh(eyes, part, pose, rig)
    if (role === 'socket') {
      const e = side < 0 ? eyes.left : eyes.right
      return (X, Y, u, v) => {
        const x = e.x + (u - 0.5) * 220 * e.sx,
          y = e.y - 17 + (v - 0.5) * 174 * e.sy
        return e.reach ? h.world(...e.reach(x, y)) : h.world(x, y)
      }
    }
    if (id === 'bridge' || id === 'nose') {
      const [nx, ny] = eyes.tip
      return (X, Y, u, v) => {
        const dx = (u - 0.5) * (id === 'nose' ? 42 : 96)
        const dy = (v - (id === 'nose' ? 0.5 : 0.677)) * (id === 'nose' ? 39 : 161)
        return h.world(
          nx + dx * (1 - 0.15 * a * a) - dy * a * (0.04 - 0.075 * b),
          ny + dy * (1 - 0.08 * b * b) - dx * 0.106 * a * b,
        )
      }
    }
    if (id === 'face') return (X, Y, u, v) => h.face(u, v)
    if (id === 'chin') return (X, Y, u, v) => h.underside(u, v)
    if (id === 'shadow') {
      return castJawShadow(model(parts.find((p) => p.id === 'face')), h.tx + 23 * a + 6 * z, part.n)
    }
    if (role === 'body') return torso.body
    if (role === 'ornament') return torso.ornament(part)
    if (role === 'clothShadow') {
      const source = model(parts.find((p) => p.id === part.source))
      const depth = part.kind === 'tail' ? 11 : part.kind === 'loop' ? 7 : 5
      return (X, Y, u, v) => {
        const [x, y] = source(u, v)
        const gap = depth * (0.32 + 0.68 * v)
        return [x - rig.lightX * gap * rig.relight, y + gap * (0.67 + 0.35 * rig.lightY * rig.relight)]
      }
    }
    if (role === 'tail') return drape.back
    if (role === 'lock' || role === 'trailing') return drape.lock(side, role === 'trailing')
    if (role === 'lockShadow') return drape.shadow(model(parts.find((p) => p.id === part.source)), side)
    if (id === 'mantleShadow') {
      const body = model(parts.find((p) => p.id === 'body'))
      return (X, Y, u, v) => {
        const [x, y] = body(u, v)
        return [x - 11 * rig.lightX * rig.relight + (u - 0.5) * 23, y - 15]
      }
    }
    if (id === 'crown') {
      const support = supportWhorl(a, b, rig.partingDepth)
      // Orthographic projection of the hair ellipsoid about the posterior pole.
      const [cx, cy] = h.at(0, 394, -103 + 68 * trim)
      const w = 1 + 0.062 * a * a - 0.204 * trim,
        hh = 1 - 0.052 * b * b - 0.057 * trim
      return (X, Y, u, v) => {
        const [rearX, rearY] = profile.dome(u, v)
        const edge = 4 * u * (1 - u) * 4 * v * (1 - v)
        const sx = cx + rearX + X * w + edge * (68 - 32 * trim) * a
        const sy =
          cy + rearY + (Y - 376) * hh + edge * b * 49 + 15 * down + 27 * down * (1 - smooth(0, 0.44, v))
        return h.world(sx, support ? sy - support(sx, v) : sy)
      }
    }
    if (role === 'ear') {
      const [cx, cy] = h.anchor('ear', side)
      const visible = Math.max(0, -a * side),
        exposed = smooth(0.11, 0.91, visible)
      const strength = rig.contour ?? 1
      // Lower helix follows the jaw inward instead of sticking out like
      // a second cheek. Keep the earlobe attached in both pitch directions.
      const bend = strength * (0.44 + exposed * 0.56)
      const raised = exposed * Math.min(1.25, strength * (rig.earTrim ?? 1)) * smooth(0, 1, up)
      const reveal = profile.ear(side)
      const centerY = cy - bend * (5 + 9 * up - 3 * down) - 5 * raised + reveal * (4 + 8 * up)
      const sx = 0.78 + 0.33 * visible - 0.23 * bend - 0.1 * raised + 0.07 * reveal
      const height = 133 - 15 * bend - 16 * raised + reveal * (2 + 8 * up)
      const rim = h.rim(side, centerY)
      const attach =
        mix(cx, rim + side * (4 - 8 * bend - 5 * raised), 0.93 * exposed) - side * 6 * bend * (1 - exposed)
      return (X, Y, u, v) => {
        const y = centerY + (v - 0.5) * height
        const follow = clamp(h.rim(side, y) - rim, -36, 36)
        return h.world(
          attach + (u - 0.5) * 89 * sx + 0.53 * bend * follow + side * reveal * (2.5 + 7 * (0.5 - v)),
          y,
        )
      }
    }
    if (role === 'templeArc') return arcPanel(h, part, a, rig, templeProjector(h, part, pose, rig))
    if (role === 'silk') {
      // The same pair was extracted in one atlas. Pin both roots behind the
      // main hair, letting the tips separate at slightly different phases.
      const near = Math.max(0, -side * a),
        far = Math.max(0, side * a)
      return (X, Y, u, v) => {
        const free = smooth(0.04, 1, v)
        const root = h.at(263 * side, 252, 110)
        const fall = Math.sin(Math.PI * v)
        const arc = side * (20 + 13 * near) * fall
        const posX =
          root[0] +
          (X - 267 * side) * (0.85 - 0.18 * far) +
          arc +
          (12 * side + 38 * a) * free -
          side * far * (28 + 22 * down + (16 + 30 * down) * free)
        const posY = root[1] + (Y - 252) * (1 - 0.055 * b * b) + lift * free * 0.24
        const offset = followTemple?.(side, v, true)
        const [hx, hy] = h.world(posX + (offset?.[0] ?? 0), posY + (offset?.[1] ?? 0))
        return [
          hx + 0.53 * strand(side, free) + free * swing * 0.21,
          hy - Math.abs(strand(side, free)) * 0.076,
        ]
      }
    }
    if (role === 'temple') {
      const near = Math.max(0, -side * a)
      const [rx, ry] = h.at(side * 258, 401, 83)
      return (X, Y) => {
        const t = smooth(365, 700, Y)
        const width = 1 - 0.2 * a * a + 0.06 * near - trim * near * 0.093
        const xx = mix(rx + (X - side * 258) * width, X - side * 12, t)
        const yy = Y + (ry - 401) * (1 - t)
        const offset = followTemple?.(side, (Y - 176) / 513, false)
        const [hx, hy] = h.world(xx + (offset?.[0] ?? 0), yy + (offset?.[1] ?? 0))
        return [
          mix(hx, xx + h.tx * 0.4, t) + t * (0.32 * swing + 0.7 * ox) + 0.21 * strand(side, t),
          mix(hy, yy + bob, t) + 0.055 * t * Math.abs(swing),
        ]
      }
    }
    if (role === 'bang' || role === 'cheekLock') return hair(part)
    if (role === 'brooch') {
      const [x0, y0] = h.at(-320 + 25 * trim, 340, 128)
      const width = 1 + 0.36 * a
      return (X, Y, u, v) => {
        const tip = smooth(450, 765, Y) * flex
        return h.world(
          x0 + (X + 337) * width + tip * (drift * 0.36 + swing * 0.25 + sail * 0.25),
          y0 + (Y - 340) + tip * lift * 0.2,
        )
      }
    }
    if (role === 'flush') {
      const [cx, cy] = h.at(side * 137, 601, 206 - 42 * Math.max(0, a * side) - 23 * Math.max(0, -a * side))
      const e = side < 0 ? eyes.left : eyes.right
      const cheekX = mix(cx, e.x + side * 15 * e.sx, 0.46),
        cheekY = mix(cy, e.y + 64 * e.sy, 0.57)
      return (X, Y, u, v) =>
        h.world(
          cheekX +
            (u - 0.5) *
              (151 + 16 * e.action.glow) *
              (1 - 0.34 * side * a) *
              (1 - portrait.strength * 0.15 * e.far) -
            a * portrait.strength * (4 + 10 * e.far) +
            side * (5 * lips.broad - 6 * lips.pout) +
            0.18 * lips.hinge.slide,
          cheekY +
            (v - 0.5) * 123 -
            portrait.strength * e.far * (6 + 5 * up) -
            15 * e.cheek -
            9 * e.action.pad +
            0.31 * lips.hinge.travel -
            5.8 * lips.broad +
            side * 2.2 * (pose.corner || 0),
        )
    }
    if (role === 'mouth') return oral(id)
    if (id === 'hand')
      return (X, Y, u, v) => {
        const { side, rot, raise, hx, hy } = pose
        const forearm = clamp((v - 0.39) / 0.61),
          angle = rot + side * 0.3 * (1 - raise)
        const x = side === 1 ? -X : X
        const px = hx + x * Math.cos(angle) - Y * Math.sin(angle)
        const py = hy + Y * Math.cos(angle) + 740 * (1 - raise) + x * Math.sin(angle)
        if (v < 0.39) return [px, py]
        const cuff = hy + 740 * (1 - raise) + x * Math.sin(angle)
        return [
          mix(hx + x * Math.cos(angle), side * 396 + x * 1.07, forearm),
          mix(cuff, Math.max(1580, hy + 740 * (1 - raise) + 280), forearm),
        ]
      }
    throw Error('Unknown layer ' + id)
  }
  // Apply the existing shirt cage in atlas space before independent corrections.
  // A shadow already receives the corrected source, so it never inherits twice.
  const shirt = parts.find((p) => p.id === 'body')
  const parent = blendKeys(rig.groups.body, ws)
  const model = (part) => {
    const {
      box: [x, y, w, h],
      id,
    } = part
    const k = blendKeys(rig.groups[id], ws)
    const project =
      id === crest.id ? projectCrest(model.head, model(cap), rig, pose) : follow(part, build(part))
    return (u, v) => {
      const X = x + w * u,
        Y = y + h * v
      let [px, py] = project(X, Y, u, v)
      if (parent && part.role === 'ornament') {
        const [left, top, width, height] = shirt.box
        const s = (X - left) / width,
          t = (Y - top) / height
        const [dx, dy] = lattice(parent.offset, s, t)
        px += parent.dx + dx + (s - 0.5) * width * (parent.w - 1)
        py += parent.dy + dy + (t - 0.5) * height * (parent.h - 1)
      }
      if (k) {
        const [i, j] = lattice(k.offset, u, v)
        const influence = id === crest.id ? smooth(0.13, 0.28, v) : 1
        px += influence * (k.dx + i + (u - 0.5) * w * (k.w - 1))
        py += influence * (k.dy + j + (v - 0.5) * h * (k.h - 1))
      }
      return [px, py]
    }
  }
  model.expression = response
  model.portrait = portrait
  model.profile = profile
  model.orbits = eyes
  model.lips = lips
  model.look = look
  model.head = h
  model.torso = torso
  return model
}
export class Spring {
  value = 0
  velocity = 0
  goal = 0
  advance(goal, dt) {
    this.goal = goal
    for (let t = Math.min(0.1, dt); t > 0; t -= 0.008) {
      const step = Math.min(t, 0.008)
      this.velocity += (112 * (goal - this.value) - 12 * this.velocity) * step
      this.value += this.velocity * step
    }
    return clamp(this.value - goal, -75, 75)
  }
}
