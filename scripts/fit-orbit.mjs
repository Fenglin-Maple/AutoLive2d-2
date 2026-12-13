import { readFile, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'

// Manually traced in the 1600x900 rendered Flow pairs. Each eye holds
// [x start, x end, y, visible iris x start, iris x end]. All points are
// observed screen coordinates. Prompt angles are deliberately not labels.
export const reference = [
  {
    id: 'turn',
    label: '轻侧转',
    far: [251, 321, 365, 270, 315],
    near: [395, 488, 365, 405, 458],
    nose: [347, 412],
  },
  {
    id: 'up',
    label: '微仰',
    far: [482, 555, 327, 491, 537],
    near: [310, 403, 327, 338, 392],
    nose: [454, 366],
  },
  {
    id: 'down',
    label: '轻低头',
    far: [238, 304, 374, 253, 297],
    near: [374, 462, 372, 386, 437],
    nose: [328, 423],
  },
  {
    id: 'reveal',
    label: '拨开发束',
    far: [1013, 1073, 412, 1026, 1070],
    near: [1150, 1256, 412, 1165, 1223],
    nose: [1089, 469],
  },
  {
    id: 'ear',
    label: '大侧转',
    far: [1011, 1059, 406, 1023, 1056],
    near: [1127, 1227, 406, 1144, 1197],
    nose: [1064, 462],
  },
  {
    id: 'bow',
    label: '侧转后低头',
    far: [213, 266, 417, 223, 261],
    near: [331, 430, 433, 345, 398],
    nose: [270, 484],
  },
  {
    id: 'dive',
    label: '深低头',
    far: [203, 257, 420, 214, 253],
    near: [329, 426, 436, 343, 395],
    nose: [265, 492],
    check: true,
  },
  // Eye corners and apex of closed upper lashes, then mouth corners/top/bottom.
  {
    id: 'smile',
    label: '笑眼',
    lids: [
      [1058, 372, 1098, 361, 1139, 372],
      [1219, 371, 1258, 361, 1299, 372],
    ],
    mouth: [1148, 1209, 444, 476],
  },
  {
    id: 'laugh',
    label: '微侧笑眼',
    lids: [
      [1049, 369, 1080, 358, 1118, 366],
      [1197, 368, 1235, 357, 1278, 369],
    ],
    mouth: [1130, 1190, 445, 474],
  },
]
export const round = (n) => Math.round(n * 10000) / 10000
export function measure(r) {
  const width = (q) => q[1] - q[0]
  if (!r.far)
    return {
      arch: round(r.lids.reduce((s, [x, a, mid, b, z, c]) => s + ((a + c) * 0.5 - b) / (z - x), 0) * 0.5),
      aspect: round((r.mouth[3] - r.mouth[2]) / width(r.mouth)),
    }
  return {
    opening: round(width(r.far) / width(r.near)),
    iris: round(width(r.far.slice(3)) / width(r.near.slice(3))),
  }
}
export function solve(refs) {
  const rows = refs.filter((r) => !r.check && r.far).map(measure)
  const expr = refs.filter((r) => r.lids).map(measure)
  // Independent fit for spherical iris vs. the foreshortened aperture.
  // Unit intercept at frontal view. Use ratios to cancel camera scale.
  const dot = rows.reduce((s, r) => s + Math.log(r.opening) * Math.log(r.iris), 0)
  const norm = rows.reduce((s, r) => s + Math.log(r.opening) ** 2, 0)
  return {
    exponent: round(dot / norm),
    lidArch: round(expr.reduce((s, r) => s + r.arch, 0) / expr.length),
    mouthAspect: round(expr.reduce((s, r) => s + r.aspect, 0) / expr.length),
  }
}
if (resolve(process.argv[1] || '') === fileURLToPath(import.meta.url)) {
  const data = []
  for (const row of reference) {
    const bytes = await readFile(new URL('../public/guides/orbits/' + row.id + '.webp', import.meta.url))
    if (bytes.toString('ascii', 8, 12) !== 'WEBP') throw Error(row.id)
    data.push({ ...row, ...measure(row), sha256: createHash('sha256').update(bytes).digest('hex') })
  }
  const fit = solve(reference)
  await writeFile(
    new URL('../public/orbitfit.js', import.meta.url),
    '// Generated from the paired clay views by scripts/fit-orbit.mjs.\nexport const orbitFit=' +
      JSON.stringify(fit, null, 2) +
      '\nexport const studies=' +
      JSON.stringify(data, null, 2) +
      '\n',
  )
  console.log(
    fit,
    data.map((r) => [r.id, r.opening, r.iris, r.arch, r.aspect]),
  )
}
