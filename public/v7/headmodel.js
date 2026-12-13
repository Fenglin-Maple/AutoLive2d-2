import { buildSurface, projectHead } from './anatomy.js'
import { fit } from './headfit.js'
export const rings = buildSurface(fit)
export function fittedHead(a, b, z, bob, jawOpen, hair = true, hinge = null) {
  return projectHead(rings, fit, a, b, z, bob, jawOpen, hair, hinge)
}
