import { readFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
const guides = JSON.parse(await readFile(new URL('../public/guides/fit.json', import.meta.url)))
const markers = {
  center: [680, 951],
  reverse: [615, 947],
  curl: [692, 774],
  wingL: [375, 1155],
  wingR: [887, 1156],
}
// Tips, in guide pixels, following the order in markers. The final two
// views are for validation and are excluded from the depth fit. Omit a hidden or ambiguous endpoint.
const observations = {
  clayfront: [
    [464, 480],
    [428, 480],
    [470, 386],
    [335, 568],
    [547, 563],
  ],
  clayturn: [[353, 470], [319, 468], [345, 376], null, [466, 562]],
  right: [
    [509, 480],
    [473, 480],
    [523, 386],
    [380, 567],
    [590, 563],
  ],
  claylift: [
    [465, 382],
    [427, 383],
    [469, 272],
    [335, 487],
    [550, 477],
  ],
  bow: [[464, 523], [427, 522], [470, 440], null, null],
  rise: [[527, 432], [494, 431], [539, 331], null, [597, 527]],
  dive: [
    [373, 485],
    [338, 483],
    [359, 391],
    [264, 570],
    [473, 570],
  ],
  uptest: [
    [359, 398],
    [327, 403],
    [355, 297],
    [249, 520],
    [471, 493],
  ],
}
export async function measureFringe({ parts, rest, frame, newRig }) {
  const result = []
  let ref
  for (const [id, marks] of Object.entries(observations)) {
    const row = guides.rows.find((r) => r.id === id)
    const bytes = await readFile(new URL('../public' + row.src, import.meta.url))
    if (createHash('sha256').update(bytes).digest('hex') !== row.sha256)
      throw Error(id + ' changed. Check the annotated tips.')
    const [x, y] = row.pose
    const scene = frame({ ...rest(), x, y }, newRig())
    const eye = (s) => scene.head.world(...scene.head.anchor('eye', s))
    const left = eye(-1),
      right = eye(1)
    const errors = Object.entries(markers).map(([key, [px, py]], i) => {
      const mark = marks[i]
      if (!mark) return null
      const part = parts.find((q) => q.id === key),
        [l, t, r, b] = part.uv
      return scene(part)((px - l) / (r - l), (py - t) / (b - t)).map(
        (v, j) => mark[j] - (row.L[j] + row.R[j]) / 2 - (v - (left[j] + right[j]) / 2) * guides.unit,
      )
    })
    if (!ref) {
      ref = errors
      continue
    }
    const { at } = scene.head,
      zero = at(0, 450, 0)
    const axis = at(0, 450, 1).map((v, j) => (v - zero[j]) * guides.unit)
    for (let i = 0; i < marks.length; i++)
      if (errors[i]) {
        const delta = errors[i].map((v, j) => v - ref[i][j])
        result.push({
          id,
          group: i < 2 ? 'middle' : i === 2 ? 'over' : 'temple',
          axis,
          delta,
          test: ['dive', 'uptest'].includes(id),
        })
      }
  }
  return result
}
export function residuals(rows) {
  return [false, true].map((check) => {
    const set = rows.filter((r) => r.test === check)
    return { count: set.length, mean: set.reduce((s, r) => s + Math.hypot(...r.delta), 0) / set.length }
  })
}
