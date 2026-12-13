import { lockSpan } from './sidelock.js'
import { section, crescent } from './fringe.js'

// Local comparisons only. The sign distinguishes the earlier (buried)
// lock from the later one. No global reordering of translucent artwork.
export const overlapGroup = {
  fringeL: -1,
  fringeR: -1,
  wingL: 1,
  wingR: 1,
  innerL: -2,
  innerR: -2,
  wispL: 2,
  wispR: 2,
  reverse: -3,
  center: 3,
}
// Sample the SAME diagonal as indexGrid. This also carries the artist's
// free-form corrections onto the edge without running the rig twice.
function anchor(n, m, u, v) {
  const col = Math.min(n - 1, Math.floor(n * u)),
    row = Math.min(m - 1, Math.floor(m * v))
  let x = u * n - col,
    y = v * m - row
  const flip = x + y > 1
  if (flip) {
    x = 1 - x
    y = 1 - y
  }
  const j = 8 * (row * (n + 1) + col + (flip ? n + 2 : 0))
  const sign = flip ? -8 : 8
  return { j, k: j + sign, l: j + sign * (n + 1), x, y }
}
const at = (data, { j, k, l, x, y }, axis) =>
  data[j + axis] * (1 - x - y) + data[k + axis] * x + data[l + axis] * y

// Intersect each bank with the painted alpha. An atlas crop can contain
// transparent padding or a second disconnected tip. Stop at the first
// opaque run and feather away before it becomes narrower than a stroke.
export function paintedEdge(pixels, sy, L, R, side) {
  const row = Math.min(1253, Math.max(0, Math.floor(sy)))
  const opaque = (i) => pixels[4 * (row * 1254 + i) + 3] >= 128
  const start = side < 0 ? L : R
  let x = side < 0 ? Math.ceil(L - 0.5) : Math.floor(R - 0.5)
  const inside = (i) => i >= 0 && i < 1254 && i + 0.5 >= L && i + 0.5 <= R
  while (inside(x) && Math.abs(x + 0.5 - start) < 30 && !opaque(x)) x -= side
  const valid = inside(x) && opaque(x)
  if (!valid) return { edge: start, pick: start, amount: 0 }
  const edge = side < 0 ? Math.max(x, L) : Math.min(x + 1, R)
  let length = 0
  while (length < 16 && inside(x - side * length) && opaque(x - side * length)) length++
  const pick = x + 0.5 - side * Math.min(5, (length - 1) * 0.42)
  const amount =
    Math.min(1, Math.max(0, (length - 2) / 11)) * Math.min(1, Math.max(0, (29 - Math.abs(edge - start)) / 9))
  return { edge, pick, amount }
}
// Each bank carries a small rounded return from the painted front all
// the way to its recessed rim. The hidden portion is covered by the front.
export function buildRims(part, pixels) {
  const {
    lock,
    n,
    m,
    uv: [l, t, r, b],
  } = part
  const rows = Math.ceil((b - t) / 4),
    samples = []
  for (const side of [-1, 1]) {
    const strip = []
    for (let i = 0; i <= rows; i++) {
      const v = i / rows,
        sy = t + v * (b - t)
      const [L, R, fade, wall] = section(lock.id === 'curl' ? crescent : lock, sy)
      const { edge: sx, pick, amount } = paintedEdge(pixels, sy, L, R, side)
      const radius = Math.min(lock.wall * 1.76, Math.max(0, (R - L) * 0.105)) * wall * fade * amount
      const u = Math.min(1, Math.max(0, (sx - l) / (r - l)))
      const edge = anchor(n, m, u, v)
      const inner = anchor(n, m, Math.max(0, Math.min(1, u - (side * 6) / (r - l))), v)
      const prev = strip.at(-1)
      const split = prev && Math.abs(sx - prev.sx) > 12
      if (split) prev.radius = 0
      strip.push({ edge, inner, radius: split ? 0 : radius, sx, px: pick / 1254, py: sy / 1254 })
    }
    samples.push(strip)
  }
  const count = (rows + 1) * 2
  // Two arcs per side, each rendered as a triangle strip.
  const vertices = new Float32Array(count * 4 * 8)
  return { samples, count, vertices }
}
export function depthAxis(head) {
  const a = head.place(0, 430, 0),
    b = head.place(0, 430, 1)
  return [b[0] - a[0], b[1] - a[1]]
}
export function fillRims(rims, data, axis, gain, sideRelief = 0) {
  const { samples, count, vertices } = rims
  let bank = 0
  for (const strip of samples) {
    let k = bank++ * count * 16
    for (const { edge, inner, radius, px, py } of strip) {
      const x = at(data, edge, 0),
        y = at(data, edge, 1)
      const dx = x - at(data, inner, 0),
        dy = y - at(data, inner, 1)
      const r = radius * gain * (1 + sideRelief * lockSpan(py * 1254) * 1.1)
      // Move half a texel under the upper bank; no hairline cracks.
      for (let j = 0; j < 2; j++) {
        let p = k + j * count * 8
        for (let corner = 0; corner < 2; corner++) {
          const t = (j + corner) * 0.5
          const lip = t === 0 ? -0.34 : t === 0.5 ? 0.032 * r : -0.067 * r
          vertices[p++] = x + lip * dx - t * axis[0] * r
          vertices[p++] = y + lip * dy - t * axis[1] * r
          vertices[p++] = px
          vertices[p++] = py
          vertices[p++] = t
          vertices[p++] = radius
          vertices[p++] = 0
          vertices[p++] = 0
        }
      }
      k += 16
    }
  }
  return vertices
}

// A second half-resolution buffer holds only the local supporting locks.
// Its RGB channels represent the three crossing families. Use MAX so
// left/right contributions do not depend on which half was drawn first.
export function createOverlapPass(gl, uniform) {
  const tex = gl.createTexture(),
    target = gl.createFramebuffer()
  let w = 0,
    h = 0
  gl.activeTexture(gl.TEXTURE8)
  gl.bindTexture(gl.TEXTURE_2D, tex)
  for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER])
    gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR)
  for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
  gl.uniform1i(uniform, 8)
  gl.activeTexture(gl.TEXTURE0)
  return {
    begin(width, height, placeholder) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, target)
      gl.activeTexture(gl.TEXTURE8)
      if (w !== width || h !== height) {
        gl.bindTexture(gl.TEXTURE_2D, tex)
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0)
        if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE)
          throw Error('发束遮挡缓冲区创建失败')
        w = width
        h = height
      }
      gl.bindTexture(gl.TEXTURE_2D, placeholder)
      gl.activeTexture(gl.TEXTURE0)
      gl.colorMask(true, true, true, true)
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.blendEquation(gl.MAX)
    },
    finish() {
      gl.blendEquation(gl.FUNC_ADD)
      gl.activeTexture(gl.TEXTURE8)
      gl.bindTexture(gl.TEXTURE_2D, tex)
      gl.activeTexture(gl.TEXTURE0)
    },
  }
}
