import { frontStack, templeExposure } from './temple-arc.js'
import { rootPose } from './root-study.js'
import { zipSync, strToU8 } from './zip.js'
import { parts, newRig, rest } from './rig.js'
const png = async (canvas) =>
  new Uint8Array(await (await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'))).arrayBuffer())

// A neutral, slightly smiling PSD preview. Additional angle-specific artwork
// is packed in hidden layers. Bare pupils and tongue retain their full pixels.
export async function layerStack(canvas, renderer, report, study = null) {
  const before = [canvas.width, canvas.height]
  const width = 1800,
    height = study ? 1800 : 2400
  const origin = study ? { x: 900, y: 110, scale: 2.13 } : { x: 900, y: 67, scale: 1.53 }
  const rig = newRig(),
    pose = study ? rootPose(study === 'side' ? 1.28 : 0) : { ...rest(), mouth: 0.68, smile: 0.55 }
  const stack = study ? frontStack(parts) : parts
  if (study) {
    rig.rootArc = 1
    rig.templeWrap = 1
  }
  const files = {},
    layers = []
  const sheet = document.createElement('canvas')
  sheet.width = width
  sheet.height = height
  const ctx = sheet.getContext('2d', { willReadFrequently: true })
  const crop = document.createElement('canvas')
  try {
    canvas.width = width
    canvas.height = height
    renderer.paint(pose, rig, { origin, frontOnly: !!study })
    files['preview.png'] = await png(canvas)
    for (const [i, part] of stack.entries()) {
      const { id, name, group } = part
      report('拆分 ' + (i + 1) + ' / ' + stack.length + '　' + name)
      const extra = part.role === 'templeArc'
      const hidden = extra
        ? !templeExposure(part, pose, rig)
        : id === 'hand' || id === 'chin' || id === 'seal'
      const param =
        id === 'hand'
          ? { ...pose, raise: 1, hand: 1 }
          : id === 'chin'
            ? { ...pose, y: -1 }
            : id === 'seal'
              ? { ...pose, mouth: 0 }
              : pose
      const clipping = [2, 8, 16].includes(part.clip)
      renderer.paint(
        param,
        rig,
        extra ? { origin, arcOnly: id } : { origin, only: id, ignoreClips: clipping, frontOnly: !!study },
      )
      ctx.clearRect(0, 0, width, height)
      ctx.drawImage(canvas, 0, 0)
      const data = ctx.getImageData(0, 0, width, height).data
      let l = width,
        r = 0,
        t = height,
        b = 0
      for (let y = 0; y < height; y++) {
        let start = width,
          end = 0
        for (let x = 0, j = y * width * 4 + 3; x < width; x++, j += 4)
          if (data[j] > 0) {
            start = Math.min(x, start)
            end = x + 1
          }
        if (start < end) {
          l = Math.min(l, start)
          r = Math.max(r, end)
          t = Math.min(t, y)
          b = y + 1
        }
      }
      if (l >= r || t >= b) throw Error('空白图层 ' + id)
      crop.width = r - l
      crop.height = b - t
      crop.getContext('2d').drawImage(sheet, -l, -t)
      const file = 'layers/' + String(i + 1).padStart(2, '0') + '-' + id + '.png'
      files[file] = await png(crop)
      layers.push({ id, name, group, file, left: l, top: t, width: r - l, height: b - t, hidden, clipping })
    }
    files['layers.json'] = strToU8(
      JSON.stringify({ width, height, origin, pose, layers, study: study ?? undefined }, null, 2),
    )
    return zipSync(files, { level: 0 })
  } finally {
    ;[canvas.width, canvas.height] = before
  }
}
