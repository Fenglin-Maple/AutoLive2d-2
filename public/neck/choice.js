import { frame, parts, newRig, rest } from '../v10/rig.js'
import { createRenderer as createStudio } from '../v11/renderer.js'
import { newRig as studioRig } from '../v11/rig.js'
import { createRenderer } from '../v10/renderer.js'
import { createSoftPass } from './soften.js'
import { standard, exposure } from './contact.js'
import { framing } from './study.js'

// This study alone maps the volume dependency of the V10 rig to V11.
// Setting chinReturn to zero recovers the V10 contour. Both candidates
// use the very same renderer, material, light, pose, and neck projection.
export const baseline = Object.freeze({ chinReturn: 0, ...standard })
export const presets = {
  light: { chinReturn: 0.25, line: 1, color: 0.92, span: 0.94, shade: 0.53 },
  middle: { chinReturn: 0.5, line: 1, color: 0.88, span: 0.92, shade: 0.59 },
  strong: { chinReturn: 0.75, line: 0.91, color: 0.73, span: 0.83, shade: 0.68 },
}
export function matched(settings) {
  return { ...baseline, chinReturn: settings.chinReturn }
}
export const defaults = presets.middle
const layer = parts.find((p) => p.id === 'face')
function contour(model) {
  const at = model(layer)
  const bank = (side) => Array.from({ length: 29 }, (_, j) => at(side, (52 + j) / 80))
  return bank(0).concat(bank(1).reverse())
}
export function overlay(c, origin, guide, ink) {
  c.save()
  c.translate(origin.x, origin.y)
  c.scale(origin.scale, origin.scale)
  c.lineWidth = 2.6 / origin.scale
  c.lineJoin = 'round'
  c.setLineDash(ink ? [8 / origin.scale, 6 / origin.scale] : [])
  c.strokeStyle = ink ? '#ce5820' : '#1659d5'
  c.beginPath()
  for (const p of guide) c.lineTo(...p)
  c.stroke()
  c.restore()
}
function newCanvas(size) {
  return Object.assign(document.createElement('canvas'), { width: size, height: size })
}
export async function createChoice(size = 900) {
  async function pipeline(create, rig) {
    const raw = newCanvas(size),
      painter = await create(raw)
    return { raw, painter, rig, soften: createSoftPass(raw) }
  }
  const [original, studio] = await Promise.all([
    pipeline(createRenderer, newRig()),
    pipeline(createStudio, studioRig()),
  ])
  const images = [newCanvas(size), newCanvas(size)]
  const contexts = images.map((c) => c.getContext('2d'))
  const test = frame({ ...rest(), x: -1, y: -1 }, { ...original.rig, chinReturn: 1 }).head
  if (!test.floor?.lift) throw Error('未加载下颌曲线，请以支持导入映射的浏览器打开对照页。')
  function draw(pose, candidate = defaults, shot = 'jaw', options = {}) {
    const { trace = false, mask = false, latest = false } = options
    const { raw, painter, rig, soften } = latest ? studio : original
    const origin = framing(pose, shot, size, size)
    const guides = []
    for (const [i, style] of [baseline, candidate].entries()) {
      const local = { ...rig, chinReturn: style.chinReturn }
      painter.paint(pose, local, { origin })
      soften(pose, local, origin, style, mask)
      const ctx = contexts[i]
      ctx.globalCompositeOperation = 'copy'
      ctx.drawImage(raw, 0, 0)
      ctx.globalCompositeOperation = 'source-over'
      if (trace) {
        guides.push(contour(frame(pose, local)))
        if (i) overlay(ctx, origin, guides[i], false)
        overlay(ctx, origin, guides[0], true)
      }
    }
    return exposure(pose, rig)
  }
  return { draw, images }
}
export function compose(images, labels, subtitle, size = 900, board = null) {
  const out = board ?? newCanvas(size)
  if (out.width !== images.length * size) out.width = images.length * size
  if (out.height !== size + 88) out.height = size + 88
  const c = out.getContext('2d')
  images.forEach((surface, j) => {
    const x = j * size
    c.fillStyle = '#edf4fe'
    c.fillRect(x, 0, size, size)
    c.drawImage(surface, x, 0, size, size)
    c.fillStyle = j === 0 ? '#0a655c' : '#2f53bd'
    c.fillRect(x, size, size, 88)
    c.textAlign = 'left'
    c.font = '600 28px "Microsoft YaHei",sans-serif'
    c.fillStyle = 'white'
    c.fillText(labels[j], x + 24, size + 55)
    c.font = '21px "Microsoft YaHei",sans-serif'
    c.textAlign = 'right'
    c.fillStyle = '#f2f5ff'
    c.fillText(subtitle, x + size - 24, size + 54)
    if (j) {
      c.fillStyle = 'white'
      c.fillRect(x - 1, 0, 2, size + 88)
    }
  })
  return out
}
