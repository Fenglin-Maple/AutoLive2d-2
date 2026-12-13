import { newRig as oldRig, smooth } from '../v10/rig.js'
import { Motion, bakeSweep } from '../v10/motion.js'
import { bakeProfile, dialogue, checks } from '../v10/dialogue.js'
import { createRenderer as original } from '../v10/renderer.js'
import { createRenderer as studio } from '../v11/renderer.js'
import { newRig } from '../v11/rig.js'
import { rigVersion } from '../v11/version.js'
import { createSoftPass } from './soften.js'
import { exposure } from './contact.js'

export const titles = ['V10 原版', 'V10 柔和过渡', 'V' + rigVersion + ' 轮廓修形']
export const cues = {
  profile: checks.profile,
  talk: [
    ['左上张嘴', 0.9],
    ['圆唇', 1.59],
    ['闭唇', 2.24],
    ['回正', 3.52],
    ['右上笑眼', 5.22],
    ['收笑', 5.98],
    ['歪头', 6.82],
  ],
}
// Keep the original V10 mouth, eye, spring and breathing channels.
// Turn across the two shoulders to expose the neck while the jaw moves.
export function speaking(t) {
  const p = dialogue(t)
  const cue = (a, b, c, d) => smooth(a, b, t) * smooth(d, c, t)
  const l = cue(0.04, 0.76, 2.64, 3.48),
    r = cue(3.5, 4.61, 6.9, 7.94)
  p.x = r - l
  p.y = -(r + l)
  p.z += 0.24 * cue(1.18, 1.83, 2.3, 3.05) - 0.41 * cue(5.88, 6.73, 6.9, 7.74)
  return p
}
export function tracks() {
  return { profile: bakeProfile(), talk: bakeSweep(Motion, 120, false, true, speaking) }
}
export function framing(pose, shot, w, h) {
  const a = pose.x,
    b = pose.y
  const [span, cx, cy] =
    shot === 'neck'
      ? [342, 19 * a, 710 + 32 * b]
      : shot === 'face'
        ? [955, 24 * a, 466 + 30 * b]
        : [520, 43 * a, 632 + 65 * b]
  const scale = Math.min(w, h) / span
  return { scale, x: w / 2 - cx * scale, y: h / 2 - cy * scale }
}
function canvas(w, h) {
  return Object.assign(document.createElement('canvas'), { width: w, height: h })
}
export async function createStudy(size = 824) {
  const raw = canvas(size, size),
    latest = canvas(size, size)
  const [v10, reference] = await Promise.all([original(raw), studio(latest)])
  const soften = createSoftPass(raw),
    v10Rig = oldRig(),
    current = newRig()
  const images = titles.map(() => canvas(size, size))
  const contexts = images.map((el) => el.getContext('2d'))
  for (const c of contexts) c.globalCompositeOperation = 'copy'
  function draw(pose, settings, shot = 'jaw', mask = false, showLatest = true) {
    const origin = framing(pose, shot, size, size)
    v10.paint(pose, v10Rig, { origin })
    // The first two panels use the very same framebuffer, before and
    // after the contact pass. Camera, V10 pose and lighting cannot drift.
    contexts[0].drawImage(raw, 0, 0)
    soften(pose, v10Rig, origin, settings, mask)
    contexts[1].drawImage(raw, 0, 0)
    if (showLatest) {
      reference.paint(pose, current, { origin })
      contexts[2].drawImage(latest, 0, 0)
    }
    return exposure(pose, v10Rig)
  }
  return { draw, images }
}

export function plate(images, caption = '', side = 640) {
  const out = canvas(side * images.length, side + 82),
    c = out.getContext('2d')
  const colors = ['#536780', '#126454', '#335acb']
  for (const [i, image] of images.entries()) {
    const x = i * side
    c.fillStyle = '#edf4fe'
    c.fillRect(x, 0, side, side)
    c.drawImage(image, x, 0, side, side)
    c.fillStyle = colors[i]
    c.fillRect(x, side, side, 82)
    c.fillStyle = 'white'
    c.font = '600 26px "Microsoft YaHei",sans-serif'
    c.fillText(titles[i], x + 24, side + 51)
    c.textAlign = 'right'
    c.font = '20px "Microsoft YaHei",sans-serif'
    c.fillStyle = '#ffffffdd'
    c.fillText(caption, x + side - 22, side + 49)
    c.textAlign = 'left'
    if (i > 0) {
      c.fillStyle = 'white'
      c.fillRect(x - 1, 0, 2, side)
    }
  }
  return out
}
