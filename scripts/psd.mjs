import { frontStack } from '../public/temple-arc.js'
import { fileStem } from '../public/version.js'
import { readFile, writeFile } from 'node:fs/promises'
import { unzipSync, strFromU8 } from 'fflate'
import { writePsdBuffer, readPsd, initializeCanvas } from 'ag-psd'
import png from 'pngjs'
import assert from 'node:assert/strict'
import { parts } from '../public/parts.js'
import { resolve } from 'node:path'
const src = process.argv[2] || 'output/' + fileStem + '-layers.zip'
const dest = process.argv[3] || 'output/' + fileStem + '.psd'
assert.notEqual(resolve(src), resolve(dest))
initializeCanvas(
  () => {
    throw Error('Bitmap path expected')
  },
  (width, height) => ({ width, height, data: new Uint8ClampedArray(width * height * 4) }),
)
const files = unzipSync(await readFile(src))
function bitmap(key) {
  const { width, height, data } = png.PNG.sync.read(Buffer.from(files[key]))
  return { width, height, data: new Uint8ClampedArray(data) }
}
const { width, height, layers, study } = JSON.parse(strFromU8(files['layers.json']))
const stack = study === 'front' || study === 'side' ? frontStack(parts) : parts
assert.equal(layers.length, stack.length)
const children = layers.map((l, i) => {
  const { name, id, group, left, top, clipping, hidden } = l
  assert.equal(stack[i].id, id)
  const imageData = bitmap(l.file)
  assert.equal(imageData.width, l.width)
  assert.equal(imageData.height, l.height)
  assert.ok(
    imageData.data.some((v, i) => i % 4 === 3 && v > 10),
    id,
  )
  return {
    name: String(i + 1).padStart(2, '0') + ' · ' + group + ' / ' + name + ' [' + id + ']',
    left,
    top,
    clipping,
    hidden,
    imageData,
  }
})
const data = writePsdBuffer({ width, height, children, imageData: bitmap('preview.png') })
const copy = readPsd(data, { useImageData: true, skipThumbnail: true })
assert.equal(copy.children.length, layers.length)
for (const [i, child] of copy.children.entries()) {
  const original = children[i]
  assert.equal(child.name, original.name)
  assert.equal(child.left, original.left)
  assert.equal(child.top, original.top)
  assert.equal(!!child.hidden, original.hidden)
  assert.equal(!!child.clipping, original.clipping)
  assert.deepEqual(child.imageData.data, original.imageData.data)
}
await writeFile(dest, data, { flag: 'wx' })
console.log(
  'Round-trip passed:',
  copy.width,
  copy.height,
  copy.children.length,
  'layers,',
  data.byteLength,
  'bytes',
)
