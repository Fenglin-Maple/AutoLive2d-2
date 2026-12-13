import { vowels } from './motion.js'
import { parts, rest, newRig } from './rig.js'
export const lookSheet = { cell: 720, bar: 66, span: 545, centerY: 560 }
export function lookOrigin(size, x) {
  const scale = size / lookSheet.span
  return { scale, x: size * 0.5 - scale * 43 * x, y: size * 0.5 - scale * lookSheet.centerY }
}
// A fixed look sheet. Neither the editor's live binding nor previous
// captures influence the reference settings.
export function looks(canvas, buffers, painters) {
  const styles = [
    ['V11 原版', {}],
    ['B · 默认', {}],
    ['B · 关脸部阴影', { faceShadows: false }],
    ['B · 关 V11 五官光影', { v11Features: false }],
  ]
  const { cell, bar } = lookSheet
  canvas.width = cell * styles.length
  canvas.height = 2 * cell
  const ctx = canvas.getContext('2d')
  for (const [i, [title, options]] of styles.entries()) {
    const index = i === 0 ? 0 : 1
    const size = buffers[index].width
    const rig = { ...newRig(), ...options }
    for (const [j, x] of [0, -1].entries()) {
      const pose = { ...rest(), x, y: -1, smile: 0.24 }
      const origin = lookOrigin(size, x)
      painters[index].paint(pose, rig, { origin })
      const X = i * cell,
        Y = j * cell
      ctx.fillStyle = '#edf4ff'
      ctx.fillRect(X, Y, cell, cell)
      ctx.drawImage(buffers[index], X, Y, cell, cell)
      ctx.fillStyle = i === 0 ? '#485d81' : i === 1 ? '#345dda' : '#253a64'
      ctx.fillRect(X, Y, cell, bar)
      ctx.fillStyle = 'white'
      ctx.font = '600 28px "Microsoft YaHei",sans-serif'
      ctx.fillText(title, X + 24, Y + 44)
      ctx.fillStyle = '#e0edff'
      ctx.font = '24px "Microsoft YaHei",sans-serif'
      ctx.fillText(j ? '左上' : '正抬头', X + cell - 106, Y + 43)
    }
  }
}
export function review(canvas, buffers, painters, kind, rig) {
  if (kind === 'looks') return looks(canvas, buffers, painters)
  const sets = {
    compare: [
      [-1, -1],
      [0, -1],
      [1, -1],
      [0, -1, 0.06, 0.81, 1, 1, 0.72],
    ],
    light: [
      [-0.94, -0.46],
      [0, 0.05],
      [0.94, -0.46],
      [0.68, 0.43, -0.28, 0.36, 1, 1, 0.65],
    ],
    stress: [
      [0.38, -0.27, 0.4, 0.11],
      [0.62, 0.53, -0.47, 0.45],
      [-0.55, -0.84, -0.18, 0.35],
      [-0.72, 0.79, 0.54, 0.11],
      [0, 0, 0, 0.65, 0, 0, 1],
      [0, 0.4, 0.3, 0.39, 0, 1, 0.72],
      [0.4, -0.54, 0, 0.8, 1, 0.21],
      [0, 1, 0, 1],
      [-1, -1, -1, 0.68],
      [1, 1, 1, 1],
      [1, -1, 1, 0.2],
      [-1, 1, -1, 0.9],
    ],
    blink: [1, 0.8, 0.6, 0.4, 0.32, 0.23, 0.13, 0].map((open) => [0, 0, 0, 0.15, open, open, 0.43]),
    volume: [
      [0, 0],
      [0, -1],
      [1, 0],
      [-1, 0.82],
    ],
  }
  const set = sets[kind],
    layers = ['compare', 'volume', 'light'].includes(kind),
    cell = 720
  canvas.width = cell * 4
  canvas.height = layers ? cell * 2 : Math.ceil(set.length / 4) * cell
  const ctx = canvas.getContext('2d')
  for (let i = 0; i < (layers ? 8 : set.length); i++) {
    const [x, y, z = 0, mouth = 0, l = 1, r = 1, smile = 0.24] = set[i % set.length]
    const pose = { ...rest(), x, y, z, mouth, l, r, smile }
    const prev = kind === 'compare' && i < 4 ? 0 : 1
    let params = prev ? rig : newRig()
    if (kind === 'volume' && i < 4) {
      params = structuredClone(rig)
      for (const part of parts)
        if (!['face', 'chin', 'earL', 'earR', 'nose', 'shadow', 'neck', 'body', 'crown'].includes(part.id))
          params.groups[part.id] = { hidden: true, shapes: {} }
    }
    if (kind === 'light') params = { ...rig, lightX: i < 4 ? -0.9 : 0.9, lightY: 0.38, relight: 1 }
    const zoom = kind === 'blink' ? 2.36 : 1.31
    painters[prev].paint(
      pose,
      params,
      kind === 'compare'
        ? {
            origin: {
              x: buffers[prev].width * (0.5 - (x * 40) / 1080),
              y: buffers[prev].height * (0.5 - 513 / 600),
              scale: buffers[prev].width / 600,
            },
          }
        : { zoom, panY: kind === 'blink' ? 98 : 156 },
    )
    const X = (i % 4) * cell,
      Y = Math.floor(i / 4) * cell
    ctx.fillStyle = (i + Math.floor(i / 4)) % 2 ? '#e1edff' : '#fafbff'
    ctx.fillRect(X, Y, cell, cell)
    ctx.drawImage(buffers[prev], X, Y, cell, cell)
    if (kind === 'compare') {
      ctx.fillStyle = prev ? '#365de4' : '#667287'
      ctx.beginPath()
      ctx.roundRect(X + 20, Y + 20, 89, 47, 12)
      ctx.fill()
      ctx.fillStyle = 'white'
      ctx.font = '600 25px Segoe UI'
      ctx.fillText(prev ? 'V12' : 'V11', X + 40, Y + 52)
    }
  }
}
export async function clayComparison(canvas, buffer, renderer, rig) {
  const guides = await Promise.all(
    ['clayfront', 'clayturn', 'claylift'].map(async (id) => {
      const img = new Image()
      img.src = '/assets/' + id + '.png'
      await img.decode()
      return img
    }),
  )
  canvas.width = 3 * 800
  canvas.height = 1600
  const ctx = canvas.getContext('2d')
  const poses = [
    [0, 0],
    [-1, 0],
    [0, -1],
  ]
  for (let i = 0; i < 3; i++) {
    const x = i * 800,
      img = guides[i]
    ctx.fillStyle = i % 2 ? '#566681' : '#4e607c'
    ctx.fillRect(x, 0, 800, 800)
    ctx.fillStyle = i % 2 ? '#e5efff' : '#f5f9ff'
    ctx.fillRect(x, 800, 800, 800)
    const s = 1.1 * img.width
    ctx.drawImage(img, (img.width - s) / 2, -45, s, s, x, 0, 800, 800)
    renderer.paint({ ...rest(), x: poses[i][0], y: poses[i][1] }, rig, { zoom: 1.29, panY: 138 })
    ctx.drawImage(buffer, x, 800, 800, 800)
  }
}
export function mouthStudy(out, buffer, renderer, rig) {
  const size = 760
  out.width = 3 * size
  out.height = 2 * size
  const c = out.getContext('2d')
  for (let i = 0; i < 6; i++) {
    const [label, params] = vowels[i],
      x = (i % 3) * size,
      y = Math.floor(i / 3) * size
    renderer.paint({ ...rest(), ...params }, rig, { zoom: 5.1, panY: -52 })
    c.fillStyle = '#e0eaff'
    c.fillRect(x, y, size, size)
    c.drawImage(buffer, x, y, size, size)
    c.fillStyle = '#3759ce'
    c.beginPath()
    c.roundRect(x + 20, y + 20, 96, 73, 14)
    c.fill()
    c.textAlign = 'center'
    c.font = '600 36px "Microsoft YaHei",sans-serif'
    c.fillStyle = 'white'
    c.fillText(label, x + 68, y + 70)
    c.strokeStyle = '#ffffff'
    c.lineWidth = 3
    c.strokeRect(x, y, size, size)
  }
}
export async function mapStudy(out) {
  const images = await Promise.all(
    ['original', 'fulldepth', 'fullnormal', 'clayfront', 'claydepth', 'claynormal'].map(async (id) => {
      const image = new Image()
      image.src = '/assets/' + id + '.png'
      await image.decode()
      return image
    }),
  )
  const w = 640,
    h = 854
  out.width = 3 * w
  out.height = 2 * h
  const c = out.getContext('2d')
  for (const [i, img] of images.entries()) {
    const x = (i % 3) * w,
      y = Math.floor(i / 3) * h
    c.fillStyle = '#25334b'
    c.fillRect(x, y, w, h)
    const ratio = Math.min(w / img.width, (h - 62) / img.height)
    c.drawImage(img, x + (w - img.width * ratio) / 2, y + 62, img.width * ratio, img.height * ratio)
    c.fillStyle = '#16233a'
    c.fillRect(x, y, w, 61)
    c.fillStyle = 'white'
    c.font = '500 27px "Microsoft YaHei",sans-serif'
    c.textAlign = 'center'
    c.fillText(
      ['原画', '原画 → 深度', '原画 → 法线', '白模参考', '白模 → 深度', '白模 → 法线'][i],
      x + w / 2,
      y + 42,
    )
    c.strokeStyle = '#526381'
    c.lineWidth = 1.5
    c.strokeRect(x, y, w, h)
  }
}
