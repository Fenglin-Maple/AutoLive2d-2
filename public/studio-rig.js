import { newRig, parseRig } from './rig.js'
import { hairPreset } from './whorl-study.js'

// The startup look advances independently of the binding format. Only the
// editor upgrades a saved look. A JSON import or a live preview stays exact.
const styles = [...'CDEFGHIJK'].map((id) => [id, hairPreset(id)])
export const currentHair = styles.at(-1)[0]
const base = newRig()
const startupLook = { jawMode: base.jawMode, ...hairPreset(currentHair) }
export const studioRig = () => ({ ...newRig(), ...startupLook })
export const previewRig = (saved) => (saved == null ? studioRig() : parseRig(saved))
export function startStudio(saved) {
  const previous = previewRig(saved)
  if (Object.keys(startupLook).every((key) => previous[key] === startupLook[key])) return { rig: previous }
  return { rig: { ...previous, ...startupLook }, previous }
}

const keys = Object.keys(hairPreset(currentHair))
export function activeHair(rig) {
  const match = (shape) => keys.every((key) => shape[key] === rig[key])
  if (match(base)) return 'V13'
  return styles.find(([, shape]) => match(shape))?.[0] ?? 'custom'
}
