import { readFileSync } from 'node:fs'
import { PNG } from 'pngjs'
import assert from 'node:assert/strict'
import { frame, rest } from '../public/rig.js'
import { whorlRig } from '../public/whorl-study.js'
import { crest, crestSource } from '../public/crest.js'
import { bakeGravity } from '../public/gravity-study.js'
import { crestCamera } from '../public/crest-study.js'
import { atlasProjector } from '../public/temple-curve-view.js'
const I = whorlRig('I')
const delta = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1])
let join = 0,
  poses = 0
for (let i = -11; i <= 11; i++)
  for (let j = -11; j <= 11; j++) {
    const p = { ...rest(), x: i / 10, y: j / 10 },
      f = frame(p, I),
      at = f(crest),
      point = atlasProjector(f)
    for (let n of [4, 5, 6, 7, 8])
      for (let m of [2, 3, 4]) {
        const u = m / 6,
          v = n / 96
        join = Math.max(join, delta(at(u, v), point('cap', ...crestSource(u, v))))
      }
    poses++
  }
const track = bakeGravity()
let margin = Infinity,
  arch = 0,
  tip = 0,
  root = 0
for (let i = 0; i < 480; i++) {
  const p = track(i / 60),
    a = frame(p, I)(crest),
    b = frame(p, { ...I, crestSpring: 0 })(crest)
  root = Math.max(root, delta(a(0.59, 3 / 48), b(0.59, 3 / 48)))
  arch = Math.max(arch, delta(a(0.5, 0.37), b(0.5, 0.37)))
  tip = Math.max(tip, delta(a(0.5, 0.956), b(0.5, 0.956)))
  for (const shot of ['crest', 'head']) {
    const o = crestCamera(p, shot, 960, 1080)
    for (let k = 1; k < 48; k++) {
      const pos = a(0.5, k / 48)
      const x = pos[0] * o.scale + o.x,
        y = pos[1] * o.scale + o.y
      margin = Math.min(margin, x, y, 960 - x, 1080 - y)
    }
  }
}
console.log({ poses, join, arch, tip, root, margin })
assert.ok(join < 0.5 && root < 1e-6 && margin > 20)
function connected({ data, width, height }, th = 18) {
  const m = new Uint8Array(width * height)
  for (let i = 0; i < m.length; i++) m[i] = data[i * 4 + 3] > th ? 1 : 0
  let sizes = []
  for (let i = 0; i < m.length; i++)
    if (m[i]) {
      let n = 0,
        l = width,
        r = 0,
        t = height,
        b = 0
      const todo = [i]
      m[i] = 0
      while (todo.length) {
        const v = todo.pop()
        n++
        l = Math.min(l, v % width)
        r = Math.max(r, v % width)
        t = Math.min(t, Math.floor(v / width))
        b = Math.max(b, Math.floor(v / width))
        for (let d = -1; d <= 1; d++)
          for (let k = -1; k <= 1; k++) {
            const h = v + width * d + k
            if (m[h]) {
              m[h] = 0
              todo.push(h)
            }
          }
      }
      sizes.push([n, l, t, r, b])
    }
  return sizes.sort((a, b) => b[0] - a[0]).slice(0, 6)
}
if (process.argv[2]) {
  const img = PNG.sync.read(readFileSync(process.argv[2]))
  const areas = connected(img)
  console.log('alpha > 18: pixels, left, top, right, bottom', areas)
  assert.equal(areas.length, 1)
  const [pixels, l, t, r, b] = areas[0]
  assert.ok(pixels > 10000 && l > 5 && t > 5 && r < img.width - 5 && b < img.height - 5)
}
if (process.argv[3]) {
  const { width, height, data } = PNG.sync.read(readFileSync(process.argv[3]))
  assert.deepEqual([width, height], [3240, 6426])
  for (let row = 0; row < 9; row++) {
    let count = 0
    for (let y = 80; y < 714; y++)
      for (let x = 0; x < 1080; x++) {
        const at = 4 * ((row * 714 + y) * width + 1080 + x)
        if (Math.abs(data[at] - data[at + 4320]) > 8) count++
      }
    assert.ok(count > 1000, 'missing crest at row ' + row)
  }
}
