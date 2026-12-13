import { exposure, junction } from './contact.js'
import { createNeckPass } from '../neck-pass.js'
export function createSoftPass(canvas) {
  const pass = createNeckPass(canvas)
  return (pose, rig, origin, settings, showMask = false) => {
    if (!exposure(pose, rig) || (!settings.line && !settings.color)) return
    pass(junction(pose, rig), origin, settings, showMask)
  }
}
