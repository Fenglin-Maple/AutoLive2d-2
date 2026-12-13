import { frame, parts, clamp, mix, smooth } from './rig.js'
import { ink } from './ink.js'
import { vertex, fragment } from './materials.js'
function shaders(gl) {
  const p = gl.createProgram()
  for (const [type, src] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ]) {
    const shader = gl.createShader(type)
    gl.shaderSource(shader, src)
    gl.compileShader(shader)
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader))
    gl.attachShader(p, shader)
  }
  gl.bindAttribLocation(p, 0, 'pos')
  gl.bindAttribLocation(p, 1, 'coord')
  gl.linkProgram(p)
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p))
  gl.useProgram(p)
  return Object.fromEntries(
    ['view', 'alpha', 'shade', 'turn', 'effect'].map((name) => [name, gl.getUniformLocation(p, name)]),
  )
}
function indexGrid(n, m) {
  const indices = []
  for (let j = 0; j < m; j++)
    for (let i = 0; i < n; i++) {
      const v = j * (n + 1) + i
      indices.push(v, v + 1, v + n + 1, v + n + 1, v + 1, v + n + 2)
    }
  return new Uint16Array(indices)
}
export async function createRenderer(canvas) {
  const gl = canvas.getContext('webgl2', {
    alpha: true,
    premultipliedAlpha: true,
    antialias: true,
    stencil: true,
    preserveDrawingBuffer: false,
  })
  if (!gl) throw Error('需要 WebGL 2，请在支持硬件加速的 Edge 或 Chrome 中打开。')
  const u = shaders(gl),
    assets = {}
  const tile = document.createElement('canvas')
  tile.width = 792
  tile.height = 866
  const ctx = tile.getContext('2d')
  const vb = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, vb)
  gl.enableVertexAttribArray(0)
  gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 24, 0)
  gl.enableVertexAttribArray(1)
  gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 24, 16)
  gl.enable(gl.BLEND)
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true)
  const put = (img) => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img)
  await Promise.all(
    [...new Set(parts.map((p) => p.atlas))].map(async (name) => {
      let img = tile
      if (name !== 'ink') {
        img = new Image()
        img.src = '/assets/' + name + '.png'
        await img.decode()
      }
      const tex = gl.createTexture()
      gl.bindTexture(gl.TEXTURE_2D, tex)
      for (const mode of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
        gl.texParameteri(gl.TEXTURE_2D, mode, gl.CLAMP_TO_EDGE)
      gl.texParameteri(
        gl.TEXTURE_2D,
        gl.TEXTURE_MIN_FILTER,
        name === 'ink' ? gl.LINEAR : gl.LINEAR_MIPMAP_LINEAR,
      )
      put(img)
      if (name !== 'ink') gl.generateMipmap(gl.TEXTURE_2D)
      assets[name] = { tex, w: img.width, h: img.height }
    }),
  )
  const meshes = parts.map((p) => {
    const buf = gl.createBuffer(),
      indices = indexGrid(p.n, p.m)
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buf)
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW)
    return { ...p, buf, count: indices.length, data: new Float32Array((p.n + 1) * (p.m + 1) * 6) }
  })
  let inkKey = ''
  function paint(
    pose,
    rig,
    { zoom = 1, panX = 0, panY = 0, green = false, only = null, ignoreClips = false, origin = null } = {},
  ) {
    const width = canvas.width,
      height = canvas.height
    const scale = origin ? origin.scale : Math.min(height / 1450, width / 1080) * zoom
    const cx = origin ? origin.x : width * 0.5 + scale * panX,
      cy = origin
        ? origin.y
        : height * 0.5 +
          scale * (panY - 615) -
          Math.min(93 * scale, Math.max(0, height - scale * 1450) * 0.31)
    const normX = (2 * scale) / width,
      normY = (-2 * scale) / height
    const setView = (offset = 0) =>
      gl.uniform4f(u.view, normX, normY, (cx * 2) / width - 1, 1 - (cy * 2) / height + offset * normY)
    gl.viewport(0, 0, width, height)
    gl.clearColor(0, +green, 0, +green)
    gl.clear(gl.COLOR_BUFFER_BIT | gl.STENCIL_BUFFER_BIT)
    setView()
    const signature = [pose.mouth, pose.smile, pose.round].map((a) => Math.round(a * 90)).join('/')
    if (inkKey !== signature) {
      inkKey = signature
      ink(ctx, pose)
      gl.bindTexture(gl.TEXTURE_2D, assets.ink.tex)
      put(tile)
    }
    const get = frame(pose, rig)

    const a = pose.x * rig.turn,
      b = pose.y * rig.tilt
    gl.uniform2f(u.turn, a, b)
    const ordered = meshes.slice()
    // The single temple ornament rolls behind the cranium on the far side.
    const behind = smooth(0.37, 0.88, -a)
    if (behind > 0) {
      const far = meshes.filter((p) => p.role === 'brooch').map((part) => ({ ...part, rear: true }))
      ordered.splice(
        ordered.findIndex((p) => p.id === 'crown'),
        0,
        ...far,
      )
    }
    for (const part of ordered) {
      const { atlas, id, buf, count, n, m, data, role, side } = part
      const writing = part.write || (role === 'body' ? 4 : 0)
      const isolated = only && only !== id
      if (isolated && !writing) continue
      if (rig.groups[id]?.hidden) continue
      const open = side < 0 ? pose.l : pose.r
      let opacity = part.alpha ?? 1
      if (role === 'brooch') opacity = part.rear ? behind : 1 - behind
      else if (id === 'shadow') opacity = 1 - 0.85 * smooth(0.1, 0.85, b)
      else if (id === 'hand') opacity = smooth(0.03, 0.25, pose.raise)
      else if (id === 'chin') opacity = 0.59 * smooth(-0.04, 0.86, -b)
      else if (id === 'teeth') opacity = smooth(0.13, 0.23, pose.mouth) * (1 - smooth(0.58, 0.88, pose.round))
      else if (role === 'ear') opacity = 1 - smooth(0, 0.56, a * side)
      else if (role === 'eye' || role === 'lower') opacity = smooth(0.045, 0.22, open)
      else if (role === 'crease') opacity = 0.65 + 0.24 * open
      else if (role === 'temple') opacity = 0.84 + 0.16 * Math.max(0, -side * a)
      if (opacity < 0.004) continue
      const transform = get(part)
      const { tex, w, h } = assets[atlas]
      gl.bindTexture(gl.TEXTURE_2D, tex)
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buf)
      const clip = ignoreClips ? 0 : part.clip || 0
      // Different material passes write distinct bits, preserving earlier masks.
      gl.colorMask(!isolated, !isolated, !isolated, !isolated)
      const draw = ([x0, y0, x1, y1], opacity) => {
        if (opacity < 0.004) return
        if (part.mirror && role !== 'spark') [x0, x1] = [x1, x0]
        let index = 0
        for (let j = 0; j <= m; j++)
          for (let i = 0; i <= n; i++) {
            const sx = i / n,
              sy = j / m
            const [x, y] = transform(sx, sy)
            data[index++] = x
            data[index++] = y
            data[index++] = mix(x0, x1, sx) / w
            data[index++] = mix(y0, y1, sy) / h
            data[index++] = sx
            data[index++] = sy
          }
        gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW)
        gl.uniform1i(u.effect, part.effect ?? (id === 'crown' ? 8 : role === 'body' ? 6 : 0))
        if (clip || writing || role === 'bang') {
          gl.enable(gl.STENCIL_TEST)
          gl.stencilMask(writing)
          gl.stencilFunc(clip ? gl.EQUAL : gl.ALWAYS, clip | writing, clip)
          gl.stencilOp(gl.KEEP, gl.KEEP, writing ? gl.REPLACE : gl.KEEP)
        }
        if (role === 'bang') {
          gl.stencilFunc(gl.EQUAL, 1, 1)
          setView(10 + Math.max(0, b) * 4)
          gl.uniform1f(u.shade, 1)
          gl.uniform1f(u.alpha, 0.14 * opacity)
          gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0)
          gl.disable(gl.STENCIL_TEST)
          setView()
        }
        gl.uniform1f(u.shade, 0)
        gl.uniform1f(u.alpha, opacity)
        gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0)
        gl.disable(gl.STENCIL_TEST)
      }
      if (id === 'hand' && pose.hand === 2) draw([576, 0, 1119, 1390], opacity)
      else draw(part.uv || [0, 0, w, h], opacity)
    }
    gl.stencilMask(255)
    gl.colorMask(true, true, true, true)
    return {
      scale,
      point: (part, u, v) => {
        const [x, y] = get(part)(u, v)
        return [cx + x * scale, cy + y * scale]
      },
    }
  }
  return { paint }
}
export function sizeCanvas(canvas) {
  const dpr = Math.min(2, window.devicePixelRatio || 1)
  const w = Math.max(1, Math.round(canvas.clientWidth * dpr)),
    h = Math.max(1, Math.round(canvas.clientHeight * dpr))
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w
    canvas.height = h
  }
  return dpr
}
