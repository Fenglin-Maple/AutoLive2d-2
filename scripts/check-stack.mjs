import { frontStack } from '../public/temple-arc.js'
import { fileStem } from '../public/version.js'
// Round-trip and numerically compare the visible PSD stack against the exported WebGL frame.
import { readFile } from 'node:fs/promises'
import { initializeCanvas, readPsd } from 'ag-psd'
import { unzipSync } from 'fflate'
import { PNG } from 'pngjs'
import assert from 'node:assert/strict'
import { parts } from '../public/parts.js'
initializeCanvas(
  () => {
    throw Error('Use imageData')
  },
  (width, height) => ({ width, height, data: new Uint8ClampedArray(width * height * 4) }),
)
const root = new URL('../output/', import.meta.url)
const psd = readPsd(await readFile(process.argv[3] ?? new URL(fileStem + '.psd', root)), {
  useImageData: true,
  skipThumbnail: true,
})
const files = unzipSync(await readFile(process.argv[2] ?? new URL(fileStem + '-layers.zip', root)))
const { width, height, children } = psd,
  preview = PNG.sync.read(Buffer.from(files['preview.png']))
const metadata = JSON.parse(Buffer.from(files['layers.json']))
assert.equal(width, preview.width)
assert.equal(height, preview.height)
const stack = metadata.study === 'front' || metadata.study === 'side' ? frontStack(parts) : parts
assert.equal(children.length, stack.length)
const frame = new Float32Array(width * height * 4)
let group
function draw(layer, dest, clip) {
  const { width: w, height: h, data } = layer.imageData
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = 4 * (y * w + x)
      let opacity = data[i + 3] / 255
      if (!opacity) continue
      const j = 4 * ((layer.top + y) * width + layer.left + x)
      const coverage = clip ? opacity * dest[j + 3] : opacity
      for (let k = 0; k < 3; k++) dest[j + k] = data[i + k] * coverage + dest[j + k] * (1 - opacity)
      if (!clip) dest[j + 3] = opacity + (1 - opacity) * dest[j + 3]
    }
}
function commit() {
  if (!group) return
  for (let i = 0; i < frame.length; i += 4) {
    const a = group[i + 3]
    if (!a) continue
    for (let k = 0; k < 4; k++) frame[i + k] = group[i + k] + frame[i + k] * (1 - a)
  }
  group = null
}
for (let n = 0; n < children.length; n++) {
  const layer = children[n],
    info = metadata.layers[n]
  assert.ok(layer.name.includes('[' + stack[n].id + ']'))
  assert.equal(layer.left, info.left)
  assert.equal(layer.top, info.top)
  assert.equal(!!layer.clipping, info.clipping)
  assert.equal(!!layer.hidden, info.hidden)
  assert.deepEqual(Buffer.from(layer.imageData.data), PNG.sync.read(Buffer.from(files[info.file])).data)
  if (layer.hidden) continue
  if (!layer.clipping) {
    commit()
    if (children[n + 1]?.clipping) group = new Float32Array(frame.length)
  } else assert.ok(group)
  draw(layer, group || frame, layer.clipping)
}
commit()
let error = 0,
  count = 0,
  visible = 0
for (let i = 0; i < frame.length; i += 4) {
  const a = preview.data[i + 3] / 255
  if (a === 0 && frame[i + 3] === 0) continue
  let delta = 0
  for (let k = 0; k < 3; k++) delta += Math.abs(frame[i + k] - preview.data[i + k] * a)
  delta += 255 * Math.abs(frame[i + 3] - a)
  error += delta / 4
  count++
  if (delta / 4 > 8) visible++
}
console.log(
  JSON.stringify(
    {
      dimensions: [width, height],
      numLayers: children.length,
      nonemptyPixels: count,
      meanPremultipliedError: error / count,
      overEight: visible,
      ratio: visible / count,
    },
    null,
    2,
  ),
)
assert.ok(error / count < 1.5 && visible / count < 0.01)
