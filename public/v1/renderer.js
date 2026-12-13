import { frame, parts, clamp, mix, smooth } from './rig.js'

// One small dynamic atlas for continuous visemes, eyebrows and specular nose mark.
function ink(ctx, p) {
  ctx.clearRect(0, 0, 400, 376)
  ctx.save()
  ctx.translate(48, 48)
  ctx.shadowColor = '#ff997d'
  ctx.shadowBlur = 16
  ctx.fillStyle = 'rgba(255,255,255,.9)'
  ctx.beginPath()
  ctx.ellipse(0, -6, 10, 12, 0.68, 0, Math.PI * 2)
  ctx.fill()
  ctx.shadowBlur = 0
  ctx.fillStyle = '#cd766c'
  ctx.beginPath()
  ctx.ellipse(0, 17, 1.6, 4, -0.35, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
  ctx.fillStyle = '#6a4960'
  ctx.beginPath()
  ctx.moveTo(101, 74)
  ctx.bezierCurveTo(200, 34, 290, 23, 394, 48)
  ctx.bezierCurveTo(354, 53, 296, 36, 256, 41)
  ctx.quadraticCurveTo(181, 45, 101, 74)
  ctx.fill()
  ctx.save()
  ctx.translate(192, 230)
  const o = clamp(p.mouth),
    smile = clamp(p.smile, -0.57, 1),
    round = clamp(p.round)
  const w = (50 + 56 * smile + 18 * o) * (1 - 0.54 * round),
    h = 120 * Math.pow(o, 0.85)
  const curve = 24 * smile + 2
  ctx.beginPath()
  ctx.moveTo(-w, -curve)
  ctx.bezierCurveTo(-w * 0.63, curve * 0.45 - h * 0.16, w * 0.63, curve * 0.45 - h * 0.16, w, -curve)
  ctx.bezierCurveTo(0.68 * w, curve * 0.45 + h * 1.13, -0.68 * w, curve * 0.45 + h * 1.13, -w, -curve)
  ctx.closePath()
  const shade = ctx.createLinearGradient(0, -16, 0, h + 18)
  shade.addColorStop(0, '#812937')
  shade.addColorStop(1, '#de7875')
  ctx.fillStyle = shade
  ctx.fill()
  ctx.save()
  ctx.clip()
  ctx.fillStyle = '#ff9990'
  ctx.beginPath()
  ctx.ellipse(0, h * 0.85, w * 0.82, h * 0.46, 0, 0, Math.PI * 2)
  ctx.fill()
  if (o > 0.18 && round < 0.8) {
    ctx.fillStyle = '#fff8f1'
    ctx.beginPath()
    ctx.ellipse(0, -h * 0.17 - 8, w * 1.13, Math.min(35, h * 0.45), 0, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.restore()
  ctx.beginPath()
  ctx.moveTo(-w, -curve)
  ctx.bezierCurveTo(-w * 0.63, curve * 0.45 - h * 0.16, w * 0.63, curve * 0.45 - h * 0.16, w, -curve)
  ctx.lineWidth = 4.6
  ctx.lineCap = 'round'
  ctx.strokeStyle = '#aa4347'
  ctx.stroke()
  if (o > 0.02) {
    ctx.beginPath()
    ctx.moveTo(w, -curve)
    ctx.bezierCurveTo(0.68 * w, curve * 0.45 + h * 1.13, -0.68 * w, curve * 0.45 + h * 1.13, -w, -curve)
    ctx.lineWidth = 2.8
    ctx.strokeStyle = '#b45656'
    ctx.stroke()
  }
  ctx.fillStyle = '#ffffffca'
  ctx.beginPath()
  ctx.ellipse(-2, h * 0.85 + 14 + curve * 0.2, 10, 3, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}
function shaders(gl) {
  const p = gl.createProgram()
  for (const [type, src] of [
    [
      gl.VERTEX_SHADER,
      `attribute vec4 pos; varying vec2 uv; uniform vec4 view;
   void main(){gl_Position=vec4(pos.xy*view.xy+view.zw,0.,1.);uv=pos.zw;}`,
    ],
    [
      gl.FRAGMENT_SHADER,
      `precision highp float; varying vec2 uv; uniform sampler2D art;
   uniform float alpha; uniform float shade; uniform float cheek;
   void main(){
    vec4 v=texture2D(art,uv);
    if(cheek!=0.){
      vec2 pixel=uv*1254.;
      float edge=187.+(pixel.y-700.)*.385;
      float inside=(cheek>0.?1232.-pixel.x:pixel.x)-edge;
      // The occluded ear retracts along the existing cheek line.
      if(pixel.y>684.&&pixel.y<921.&&inside<0.)
       v*=1.-smoothstep(.22,.77,abs(cheek))*smoothstep(0.,2.,-inside);
    }
    if(v.a<.012)discard;
    if(shade>0.)v.rgb=vec3(.57,.23,.30)*v.a;
    gl_FragColor=v*alpha*smoothstep(.008,.055,v.a);
   }`,
    ],
  ]) {
    const shader = gl.createShader(type)
    gl.shaderSource(shader, src)
    gl.compileShader(shader)
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader))
    gl.attachShader(p, shader)
  }
  gl.bindAttribLocation(p, 0, 'pos')
  gl.linkProgram(p)
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p))
  gl.useProgram(p)
  return Object.fromEntries(
    ['view', 'alpha', 'shade', 'cheek'].map((name) => [name, gl.getUniformLocation(p, name)]),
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
  tile.width = 400
  tile.height = 376
  const ctx = tile.getContext('2d')
  const vb = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, vb)
  gl.enableVertexAttribArray(0)
  gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0)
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
    return { ...p, buf, count: indices.length, data: new Float32Array((p.n + 1) * (p.m + 1) * 4) }
  })
  let inkKey = ''
  function paint(pose, rig, { zoom = 1, panX = 0, panY = 0, green = false } = {}) {
    const width = canvas.width,
      height = canvas.height
    const scale = Math.min(height / 1450, width / 1080) * zoom
    const cx = width * 0.5 + scale * panX,
      cy =
        height * 0.5 + scale * (panY - 615) - Math.min(93 * scale, Math.max(0, height - scale * 1450) * 0.31)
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
    for (const part of meshes) {
      const { atlas, id, buf, count, n, m, data } = part
      if (rig.groups[id]?.hidden || (id === 'hand' && pose.raise < 0.005)) continue
      const transform = get(part)
      const { tex, w, h } = assets[atlas]
      gl.bindTexture(gl.TEXTURE_2D, tex)
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buf)
      function draw([x0, y0, x1, y1], opacity = 1) {
        if (opacity < 0.004) return
        let index = 0
        for (let j = 0; j <= m; j++)
          for (let i = 0; i <= n; i++) {
            const a = i / n,
              b = j / m
            const [x, y] = transform(a, b)
            data[index++] = x
            data[index++] = y
            data[index++] = mix(x0, x1, a) / w
            data[index++] = mix(y0, y1, b) / h
          }
        gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW)
        gl.uniform1f(u.cheek, id === 'face' ? pose.x * rig.turn : 0)
        const masked = atlas === 'eyes' || id === 'lip' || id === 'nose'
        if (masked && !rig.groups.face?.hidden) {
          gl.enable(gl.STENCIL_TEST)
          gl.stencilFunc(gl.EQUAL, 1, 255)
          gl.stencilOp(gl.KEEP, gl.KEEP, gl.KEEP)
        }
        if (id === 'face') {
          gl.enable(gl.STENCIL_TEST)
          gl.stencilFunc(gl.ALWAYS, 1, 255)
          gl.stencilOp(gl.KEEP, gl.KEEP, gl.REPLACE)
        }
        if (id === 'cap') {
          gl.enable(gl.STENCIL_TEST)
          gl.stencilFunc(gl.EQUAL, 1, 255)
          gl.stencilOp(gl.KEEP, gl.KEEP, gl.KEEP)
          setView(12)
          gl.uniform1f(u.shade, 1)
          gl.uniform1f(u.alpha, 0.14)
          gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0)
          gl.disable(gl.STENCIL_TEST)
          setView()
        }
        gl.uniform1f(u.shade, 0)
        gl.uniform1f(u.alpha, opacity)
        gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0)
        if (id === 'face' || masked) gl.disable(gl.STENCIL_TEST)
      }
      if (atlas === 'eyes') {
        const f = smooth(0.08, 0.29, id === 'eyeL' ? pose.l : pose.r)
        draw(part.uv, f)
        draw([part.uv[0], 589, part.uv[2], 940], 1 - f)
      } else if (id === 'hand') {
        draw(pose.hand === 2 ? [576, 0, 1119, 1390] : part.uv, smooth(0.03, 0.25, pose.raise))
      } else if (id === 'browR') draw([400, 0, 100, 100], 0.64)
      else if (id === 'browL') draw(part.uv, 0.64)
      else draw(part.uv || [0, 0, w, h], id === 'pin' ? 1 - smooth(0.68, 1.05, -pose.x) * 0.08 : 1)
    }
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
