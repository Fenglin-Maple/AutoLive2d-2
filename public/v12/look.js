// Per-rig controls. Keep the artist's existing chinReturn multiplier
// independent of the preset so changing looks is reversible.
export const jawLooks = Object.freeze({
  B: { shape: 0.5, line: 1, color: 0.88, span: 0.92, shade: 0.59 },
  A: { shape: 0, line: 1, color: 1, span: 0.96, shade: 0.49 },
  V11: { shape: 1, line: 0, color: 0, span: 1, shade: 0 },
})
export const defaultLook = {
  jawMode: 'B',
  v11Features: true,
  faceShadows: true,
  neckSoftness: 1,
  frontSoftness: 1,
}
const ease = (l, r, value) => {
  const t = Math.min(1, Math.max(0, (value - l) / (r - l)))
  return t * t * (3 - 2 * t)
}
export function appearance(pose, rig) {
  const mode = rig.jawMode ?? 'V11'
  const preset = jawLooks[mode]
  const yaw = Math.abs(pose.x * rig.turn)
  const raised = ease(0.1, 0.91, -pose.y * rig.tilt)
  const side = ease(0.08, 0.9, yaw)
  const blend = side + (1 - side) * (rig.frontSoftness ?? 1)
  const weight = mode === 'V11' ? 0 : raised * blend * (rig.neckSoftness ?? 1)
  const arch = 1 - side
  const settings = {
    line: preset.line,
    color: preset.color + arch * (1 - preset.color) * 0.65,
    span: preset.span + 0.04 * arch,
    shade: preset.shade * (1 - 0.16 * arch),
  }
  return {
    mode,
    settings,
    weight,
    chinReturn: preset.shape * (rig.chinReturn ?? 1),
    faceDepth: rig.v11Features === false ? 0 : (rig.faceDepth ?? 1),
    faceLight: rig.v11Features === false ? 0 : (rig.faceLight ?? 1),
    shadows: rig.faceShadows !== false,
  }
}
