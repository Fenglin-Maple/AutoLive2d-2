import { rest, smooth } from './rig.js'
import { bakeSweep, Motion } from './motion.js'
import { dialogue, checks } from './dialogue.js'

const loop = (t) => ((t % 8) + 8) % 8
export const portraitStops = {
  profile: checks.profile,
  speech: [
    ['左侧张口', 0.89],
    ['圆唇', 1.59],
    ['闭唇', 2.23],
    ['转向', 3.53],
    ['侧笑', 4.72],
    ['右上笑眼', 5.22],
    ['右侧展唇', 6.87],
  ],
  light: [
    ['左上光', 1],
    ['正上光', 2],
    ['右上光', 3],
    ['转向', 4],
    ['右上回照', 5],
    ['左上回照', 7],
  ],
}
// Reuse the same lip and gaze cues but put the emphasis on large turns.
export function sideSpeech(seconds) {
  const t = loop(seconds),
    p = dialogue(t)
  const cue = (a, b, c, d) => smooth(a, b, t) * smooth(d, c, t)
  p.x = -cue(0.04, 0.72, 2.61, 3.64) + cue(3.05, 4.1, 7.2, 7.95)
  p.y =
    -0.24 * cue(0.01, 0.8, 1.22, 1.63) +
    0.54 * cue(1.34, 2.17, 2.71, 3.65) -
    0.94 * cue(3.83, 4.93, 5.41, 6.51)
  p.z *= 0.42
  p.gx = -0.21 * p.x + 0.66 * p.gx
  p.gy -= p.y * 0.15
  return p
}
export const bakeSideSpeech = (idle = false) => bakeSweep(Motion, 120, false, idle, sideSpeech)
// Hold the head still while the key crosses each side of the face. These
// values are local to the study and exporter, never saved to the user's rig.
export function lightPose(seconds) {
  const t = loop(seconds)
  const hold = smooth(0, 0.54, t) * smooth(8, 7.46, t)
  const sign = 2 * smooth(3.48, 4.52, t) - 1
  return {
    ...rest(),
    x: sign * 0.91 * hold,
    y: (0.31 * sign - 0.15) * hold,
    z: 0.09 * sign * hold,
    gx: -sign * 0.18 * hold,
    smile: 0.24 + 0.19 * hold,
  }
}
export function lampAt(seconds) {
  const t = loop(seconds)
  const swing = Math.sin(((t - 2) * Math.PI) / 2)
  const x = t < 4 ? swing : -swing
  const hold = smooth(0, 0.55, t) * smooth(8, 7.45, t)
  return {
    lightX: x * 0.94 * hold - 0.53 * (1 - hold),
    lightY: (0.88 - 0.62 * swing * swing) * hold + 0.61 * (1 - hold),
    relight: 0.68 + 0.32 * hold,
  }
}
