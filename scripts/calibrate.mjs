// Recover a gently regularized geometric relief from the two aligned material passes.
// This does not rewrite or recolor any of the original images.
import { readFile, writeFile } from 'node:fs/promises'
import { PNG } from 'pngjs'
const asset = async (name) =>
  PNG.sync.read(await readFile(new URL('../public/assets/' + name + '.png', import.meta.url)))
const [base, depth, normal, silk, fullZ, fullN, long, cheeks] = await Promise.all(
  ['fringe', 'depth', 'normal', 'silk', 'fulldepth', 'fullnormal', 'longpair', 'cheekpair'].map(asset),
)
function sample(im, u, v, k = 3) {
  const x = Math.floor(u * im.width),
    y = Math.floor(v * im.height)
  return x < 0 || x >= im.width || y < 0 || y >= im.height ? 0 : im.data[(y * im.width + x) * 4 + k] / 255
}
const stats = {}
for (const [name, im] of Object.entries({ depth, normal })) {
  let union = 0,
    match = 0,
    cov = 0,
    outline = 0
  for (let y = 0; y < im.height; y++)
    for (let x = 0; x < im.width; x++) {
      const u = (x + 0.5) / im.width,
        v = (y + 0.5) / im.height
      const a = sample(base, u, v) > 0.5,
        b = sample(im, u, v) > 0.5
      if (a || b) union++
      if (a && b) match++
      if (a) cov++
      if (sample(im, u, v) > 0.02 && sample(im, u, v) < 0.98) outline++
    }
  const iou = match / union
  stats[name] = {
    width: im.width,
    height: im.height,
    maskIoU: iou,
    coverage: match / cov,
    edgePixels: outline,
  }
  if (iou < 0.94) throw Error('Material footprint diverges from fringe: ' + name + ' ' + iou)
}
// Detect independent components on the two halves, not assuming identical placements.
const pair = (silk) =>
  [0, 1].map((which) => {
    let x0 = silk.width,
      y0 = silk.height,
      x1 = 0,
      y1 = 0,
      n = 0
    for (let y = 0; y < silk.height; y++)
      for (let x = (which * silk.width) / 2; x < ((which + 1) * silk.width) / 2; x++) {
        if (silk.data[4 * (y * silk.width + x) + 3] < 40) continue
        n++
        x0 = Math.min(x, x0)
        y0 = Math.min(y, y0)
        x1 = Math.max(x, x1)
        y1 = Math.max(y, y1)
      }
    if (n < 500 || x0 < 4 || x1 > silk.width - 5) throw Error('Invalid wisp silhouette')
    return { uv: [x0 - 4, y0 - 4, x1 + 5, y1 + 5], pixels: n }
  })
stats.silk = pair(silk)
stats.long = pair(long)
stats.cheeks = pair(cheeks)
if (stats.silk[0].uv[2] >= stats.silk[1].uv[0]) throw Error('Paired wisps overlap')

// Read all depths from one image in one common coordinate system. Record the
// anchor patches separately from the local micro-relief estimate. Z is relative.
const patch = (im, x, y, channel = 0) => {
  const values = []
  for (let j = -5; j <= 5; j++)
    for (let i = -5; i <= 5; i++) {
      if (sample(im, (x + i + 0.5) / im.width, (y + j + 0.5) / im.height) > 0.9)
        values.push(im.data[((y + j) * im.width + x + i) * 4 + channel])
    }
  if (values.length < 60) throw Error('Anchor outside the generated surface')
  return values.sort((a, b) => a - b)[values.length >> 1]
}
const points = {
  eye: [352, 464],
  bang: [450, 346],
  sideBang: [400, 407],
  nose: [450, 525],
  cheek: [355, 531],
  chin: [450, 631],
  neck: [450, 712],
  back: [356, 690],
  lock: [287, 756],
  mouth: [451, 579],
}
const landmarks = Object.fromEntries(Object.entries(points).map(([k, xy]) => [k, patch(fullZ, ...xy)]))
if (
  !(
    landmarks.back < landmarks.neck &&
    landmarks.neck < landmarks.eye &&
    landmarks.eye < landmarks.cheek &&
    landmarks.cheek < landmarks.bang
  )
)
  throw Error('Inconsistent depth order')
stats.landmarks = landmarks
// The two full passes were generated at different horizontal registrations.
const originD = 451,
  originN = 446
const anchorWeight = (im, u, v) => sample(im, u, v) > 0.88
let overlap = 0,
  union = 0
for (let y = 0; y < 1152; y++)
  for (let x = 0; x < 864; x++) {
    const u = (x + 0.5) / 864,
      v = (y + 0.5) / 1152
    const a = anchorWeight(fullZ, u, v),
      b = anchorWeight(fullN, ((x - originD) * 0.95 + originN + 0.5) / 864, v)
    if (a && b) overlap++
    if (a || b) union++
  }
stats.fullIoU = overlap / union
if (stats.fullIoU < 0.9) throw Error('Full pass registration failed')
// Sample each real alpha edge on the mouth atlases. The interior and the
// lower arc have very different curvature; align their corners and interpolate
// the profiles along a common lip coordinate instead of scaling a bounding box.
const mouth = await asset('oralatlas'),
  lips = await asset('lipatlas')
const curves = {}
for (const [name, img, left, right, top, end] of [
  ['lip', mouth, 95, 416, 140, 405],
  ['seal', lips, 135, 376, 225, 305],
  ['outline', lips, 104, 407, 715, 800],
  ['lipLower', lips, 616, 919, 700, 890],
]) {
  const track = []
  for (let i = 0; i <= 48; i++) {
    const x = Math.round(left + ((right - left) * i) / 48)
    let lo = 1e4,
      hi = -1,
      weighted = 0,
      count = 0
    for (let y = top; y < end; y++)
      for (let k = -1; k <= 1; k++) {
        const alpha = img.data[(y * img.width + x + k) * 4 + 3]
        if (alpha < 32) continue
        weighted += alpha * y
        count += alpha
        lo = Math.min(lo, y)
        hi = Math.max(hi, y)
      }
    if (name === 'lip') track.push([lo, hi])
    else track.push(count ? Math.round((weighted / count) * 100) / 100 : null)
  }
  if (name !== 'lip')
    for (let i = 0; i <= 48; i++) {
      if (track[i] !== null) continue
      const prior = track
        .slice(0, i)
        .reverse()
        .find((p) => p !== null)
      const after = track.slice(i + 1).find((p) => p !== null)
      track[i] = ((prior ?? after) + (after ?? prior)) / 2
    }
  curves[name] = { left, right, track }
}
await writeFile(
  new URL('../public/lipcurves.js', import.meta.url),
  '// Generated by scripts/calibrate.mjs\nexport const curves=' + JSON.stringify(curves) + '\n',
)
const [sculpt, sculptZ, sculptN] = await Promise.all(['clayfront', 'claydepth', 'claynormal'].map(asset))
const maskFit = (a, b) => {
  let same = 0,
    area = 0
  for (let i = 3; i < a.data.length; i += 4) {
    const x = a.data[i] >= 128,
      y = b.data[i] >= 128
    if (x || y) area++
    if (x && y) same++
  }
  return same / area
}
stats.clay = {
  depth: maskFit(sculpt, sculptZ),
  normal: maskFit(sculpt, sculptN),
  aligned: maskFit(sculptZ, sculptN),
}
stats.sourcePair = maskFit(fullZ, fullN)
stats.clayLandmarks = Object.fromEntries(
  Object.entries(points).map(([k, [x, y]]) => [k, patch(sculptZ, x - 9, y)]),
)
if (stats.clay.aligned < 0.965 || stats.clay.depth < 0.95 || stats.clay.normal < 0.95)
  throw Error('Clay maps out of register')
if (
  stats.clayLandmarks.eye >= stats.clayLandmarks.bang ||
  stats.clayLandmarks.cheek >= stats.clayLandmarks.nose
)
  throw Error('Face depth order')
// Downsample only fully covered texels to avoid learning the transparent matte.
const N = 49,
  total = N * N,
  cell = 1 / (N - 1)
const clamp = (x, max) => Math.max(-max, Math.min(max, x))
const grid = Array.from({ length: total }, (_, i) => {
  let h = 0,
    gx = 0,
    gy = 0,
    count = 0
  for (let a = -3; a <= 3; a++)
    for (let b = -3; b <= 3; b++) {
      const u = ((i % N) + a / 7) * cell,
        v = (Math.floor(i / N) + b / 7) * cell
      if ([base, normal, depth].some((im) => sample(im, u, v) < 0.92)) continue
      h += sample(depth, u, v, 0)
      // OpenGL map uses +Y upward. The texture grid advances downward.
      const nz = Math.max(0.35, sample(normal, u, v, 2) * 2 - 1)
      gx += clamp((1 - 2 * sample(normal, u, v, 0)) / nz, 1.5)
      gy += clamp((2 * sample(normal, u, v, 1) - 1) / nz, 1.5)
      count++
    }
  return { h: h / (count || 1), gx: gx / (count || 1), gy: gy / (count || 1), w: count / 49 }
})
function adjacent(i) {
  const near = []
  if (i % N) near.push([i - 1, 'gx', -1])
  if (i % N < N - 1) near.push([i + 1, 'gx', 1])
  if (i >= N) near.push([i - N, 'gy', -1])
  if (i < total - N) near.push([i + N, 'gy', 1])
  return near
}
const near = grid.map((_, i) => adjacent(i))
// Remove the low-frequency dome already supplied by the skull.
const target = grid.map((p, i) => {
  let w = 0,
    h = 0,
    gx = 0,
    gy = 0
  for (let y = -6; y <= 6; y++)
    for (let x = -6; x <= 6; x++) {
      const j = i + x + y * N
      if (!grid[j] || (i % N) + x < 0 || (i % N) + x >= N) continue
      const q = grid[j],
        f = q.w * Math.exp(-(x * x + y * y) / 20)
      h += q.h * f
      gx += q.gx * f
      gy += q.gy * f
      w += f
    }
  return p.w
    ? {
        h: clamp((p.h - h / w) * 82, 18),
        gx: clamp((p.gx - gx / w) * 10, 4.5),
        gy: clamp((p.gy - gy / w) * 10, 4.5),
        w: p.w,
      }
    : { h: 0, gx: 0, gy: 0, w: 0 }
})
// Screened Poisson fit. Data fidelity anchors heights; local normal gradients
// keep the separate ribbons rounded, with harmonic falloff beyond the edge.
let height = target.map((p) => p.h)
for (let pass = 0; pass < 64; pass++)
  height = height.map((_, i) => {
    const p = target[i]
    let z = 0.72 * p.w * p.h,
      w = 0.72 * p.w + 0.045
    for (const [j, k, dir] of near[i]) {
      const q = target[j],
        confidence = Math.min(p.w, q.w)
      z += height[j] - 0.5 * dir * (p[k] + q[k]) * confidence
      w++
    }
    return z / w
  })
// The broad dome is fit to the depths of the ENTIRE character. Sample
// low-frequency values inside the hair, not across the foreground/background cut.
const macro = grid.map((p, i) => {
  const u = (i % N) * cell,
    v = Math.floor(i / N) * cell
  const x = 442 + (u - 0.5) * 750 * 0.795,
    y = 8 + v * 719 * 0.854
  let sum = 0,
    f = 0
  for (let j = -18; j <= 18; j += 3)
    for (let k = -18; k <= 18; k += 3) {
      const ux = (x + k) / 864,
        vy = (y + j) / 1152
      if (!anchorWeight(sculptZ, ux, vy) || sample(base, u + k / 596, v + j / 614) < 0.65) continue
      const d = sample(sculptZ, ux, vy, 0) * 255
      if (d < 105) continue
      sum += d
      f++
    }
  return { value: f ? sum / f : 0, weight: Math.min(1, f / 85) * p.w }
})
let context = macro.map((p) => p.value || stats.clayLandmarks.eye)
for (let pass = 0; pass < 42; pass++)
  context = context.map((d, i) => {
    const w = macro[i].weight
    return (macro[i].value * w + near[i].reduce((s, [j]) => s + context[j], 0)) / (near[i].length + w)
  })
const field = context.map((v) => Math.round(v * 10) / 10)
const z = height.map((v) => Math.round(v * 100) / 100)
stats.relief = { size: N, min: Math.min(...z), max: Math.max(...z) }
console.log(stats)
await writeFile(
  new URL('../public/relief.js', import.meta.url),
  '// Generated from the full-character maps, isolated fringe and paired atlases by scripts/calibrate.mjs.\n' +
    'export const maps=' +
    JSON.stringify(stats, null, 2) +
    '\nconst z=' +
    JSON.stringify(z) +
    '\nconst field=' +
    JSON.stringify(field) +
    '\n' +
    `function lookup(z,u,v){
 const n=maps.relief.size
 const x=Math.max(0,Math.min(1,u))*(n-1),y=Math.max(0,Math.min(1,v))*(n-1)
 const ix=Math.min(n-2,Math.floor(x)),iy=Math.min(n-2,Math.floor(y))
 const j=ix+n*iy,s=x-ix,t=y-iy
 return ((1-s)*z[j]+s*z[j+1])*(1-t)+((1-s)*z[j+n]+s*z[j+n+1])*t
}
export const relief=(u,v)=>lookup(z,u,v)
export const contextZ=(u,v)=>lookup(field,u,v)
`,
)
