import { newRig, rest, parts } from './rig.js'
export const clusters = [
  ['发根', ['cap']],
  ['额角底束', ['fringeL', 'fringeR']],
  ['内层短锋', ['innerL', 'innerR']],
  ['眉前细发', ['wispL', 'wispR', 'threadL', 'threadR']],
  ['中央长束', ['reverse', 'center']],
  ['弧形外束', ['wingL', 'wingR']],
  ['月牙薄束', ['curl']],
  ['颊边碎发', ['cheekLockL', 'cheekLockR']],
]
export function isolate(ids) {
  const rig = newRig()
  for (const part of parts) if (!ids.includes(part.id)) rig.groups[part.id] = { hidden: true, shapes: {} }
  return rig
}
// Render a genuine isolated cluster. Preserve spacing within matched pairs.
export function thumbnail(canvas, renderer, dest, index) {
  const ids = clusters[index][1]
  const [width, height] = [
    [736, 270],
    [590, 450],
    [252, 438],
    [438, 401],
    [241, 450],
    [747, 591],
    [172, 333],
    [552, 187],
  ][index]
  const cy = [125, 334, 327, 318, 330, 394, 284, 582][index]
  const scale = Math.min((0.9 * canvas.width) / width, (0.91 * canvas.height) / height)
  renderer.paint(rest(), isolate(ids), {
    origin: { x: canvas.width / 2, y: canvas.height / 2 - cy * scale, scale },
  })
  const c = dest.getContext('2d')
  c.drawImage(canvas, 0, 0, dest.width, dest.height)
}
