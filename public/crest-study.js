import { rest, frame, parts } from './rig.js'
import { crest } from './crest.js'
import { whorlRig } from './whorl-study.js'

const cap = parts.find((part) => part.id === 'cap')
export function crestCamera(p, shot, w, h) {
  if (shot === 'head') {
    const scale = Math.min(w, h) / 922
    return { scale, x: w * 0.5 - scale * p.x * 18, y: h * 0.5 - scale * (376 + 54 * p.y) }
  }
  const scale = Math.min(w / 540, h / 358)
  const scene = frame(p, whorlRig('H'))
  const [x, y] = scene(cap)(568 / 1254, 29 / 446)
  return {
    scale,
    x: w * 0.5 - scale * (x - 101 * scene.head.c),
    y: h * 0.5 - scale * (y + 87 - 98 * scene.head.s),
  }
}
export function crestGuide(p, rig) {
  const point = frame(p, rig)(crest)
  return Array.from({ length: 44 }, (_, j) => point(j === 0 ? 0.59 : j === 1 ? 0.55 : 0.5, (j + 3) / 48))
}
export function paintCrestGuide(ctx, points, o) {
  ctx.save()
  ctx.translate(o.x, o.y)
  ctx.scale(o.scale, o.scale)
  ctx.beginPath()
  for (const p of points) ctx.lineTo(...p)
  ctx.strokeStyle = '#ffffffcf'
  ctx.lineWidth = 5 / o.scale
  ctx.stroke()
  ctx.strokeStyle = '#1157ea'
  ctx.lineWidth = 2.8 / o.scale
  ctx.stroke()
  for (const j of [0, 14, 29, 43]) {
    ctx.beginPath()
    ctx.arc(...points[j], 6 / o.scale, 0, 2 * Math.PI)
    ctx.fillStyle = j === 0 ? '#dc6332' : '#255ce8'
    ctx.fill()
    ctx.strokeStyle = '#fff'
    ctx.lineWidth = 2 / o.scale
    ctx.stroke()
  }
  ctx.restore()
}
