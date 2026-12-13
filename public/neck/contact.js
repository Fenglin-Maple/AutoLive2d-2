import { frame, parts, smooth } from '../v10/rig.js'
import { uniformBox, uniformUV } from '../v10/torso.js'
import { locateContact } from '../neck-band.js'
export { contactStrip, stripSize, stride } from '../neck-band.js'
const face = parts.find((p) => p.id === 'face')
export const standard = { line: 1, color: 1, span: 0.96, shade: 0.49 }
const [ox, oy, w, h] = uniformBox
const [, , tw, th] = uniformUV

export function exposure(pose, rig) {
  const turn = smooth(0.08, 0.9, Math.abs(pose.x * rig.turn))
  const up = smooth(0.1, 0.91, -pose.y * rig.tilt)
  return turn * up
}

export function junction(pose, rig) {
  const scene = frame(pose, rig)
  const body = (x, y) => scene.torso.body(ox + (x * w) / tw, oy + (y * h) / th)
  return locateContact(face, scene(face), body, exposure(pose, rig))
}
