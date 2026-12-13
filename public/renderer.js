import { crest, crestSource, crestCrop, splitCrest } from './crest.js'
import { opening, eyeTurn } from './bow.js'
import { templeSheets, pieceUV, templeExposure } from './temple-arc.js'
import { buildRims, fillRims, depthAxis, overlapGroup, createOverlapPass } from './strand.js'
import { createNeckPass } from './neck-pass.js'
import { studioContact } from './neck-band.js'
import { rimSlopes } from './portrait.js'
import { costumeTexture } from './wardrobe.js'
import { studioTable } from './fringe.js'
import { lipUV } from './mouth.js'
import { rest, newRig } from './rig.js'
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
  gl.bindAttribLocation(p, 2, 'reference')
  gl.linkProgram(p)
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p))
  gl.useProgram(p)
  return Object.fromEntries(
    [
      'view',
      'shell',
      'bands',
      'lockId',
      'under',
      'thickness',
      'alpha',
      'shade',
      'turn',
      'effect',
      'normalField',
      'depthField',
      'claynormalField',
      'claydepthField',
      'roll',
      'lighting',
      'surface',
      'debugPass',
      'castMap',
      'layer',
      'hairStyle',
      'rootArc',
      'whorlGain',
      'sideRelief',
      'templeGuard',
      'bowTurn',
      'templeFill',
      'lockDepth',
      'receive',
      'pixel',
      'joy',
      'bridge',
      'orbital',
      'eyePass',
      'pinSlide',
      'articulation',
      'depthCue',
      'contourCue',
      'rearVolume',
      'expressionLight',
      'rimSlope',
      'faceEyes',
      'faceMouth',
      'rootPoint',
      'portrait',
      'skinShadows',
      'gaze',
    ].map((name) => [name, gl.getUniformLocation(p, name)]),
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
  let fringePixels
  const drawParts = parts.slice()
  drawParts.splice(drawParts.findIndex((p) => p.id === 'cap') + 1, 0, crest)
  // Behind the face and ear, in front of the older side and rear hair.
  drawParts.splice(
    drawParts.findIndex((q) => q.id === 'face'),
    0,
    ...templeSheets,
  )
  const tile = document.createElement('canvas')
  tile.width = 792
  tile.height = 866
  const ctx = tile.getContext('2d')
  const vb = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, vb)
  gl.enableVertexAttribArray(0)
  gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 32, 0)
  gl.enableVertexAttribArray(1)
  gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 32, 16)
  gl.enableVertexAttribArray(2)
  gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 32, 24)
  gl.enable(gl.BLEND)
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true)
  const put = (img) => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img)
  // Pre-filter the cut textures independently: a mipmap of the original
  // still contains the detached paint, even after fragment-level masking.
  function texture(img, mips = true) {
    const tex = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, tex)
    for (const mode of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
      gl.texParameteri(gl.TEXTURE_2D, mode, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR)
    put(img)
    if (mips) gl.generateMipmap(gl.TEXTURE_2D)
    return { tex, w: img.width, h: img.height }
  }
  await Promise.all(
    [...new Set([...drawParts.map((p) => p.atlas), 'normal', 'depth', 'claynormal', 'claydepth'])].map(
      async (name) => {
        let img = tile
        if (name !== 'ink') {
          img = new Image()
          img.src = '/assets/' + name + '.png'
          await img.decode()
          if (name === 'body') img = costumeTexture(img)
          if (name === 'fringe' || name === 'arcsides') {
            const sample = document.createElement('canvas')
            sample.width = img.width
            sample.height = img.height
            const ctx = sample.getContext('2d')
            ctx.drawImage(img, 0, 0)
            const pixels = ctx.getImageData(0, 0, img.width, img.height).data
            const { base, blade } = splitCrest(pixels, img.width, name === 'fringe')
            assets[name + 'Base'] = texture(new ImageData(base, img.width, img.height))
            if (blade) {
              fringePixels = pixels
              assets.crest = texture(new ImageData(blade, crestCrop[2], crestCrop[3]))
            }
          }
        }
        assets[name] = texture(img, name !== 'ink')
      },
    ),
  )
  for (const [index, name] of [
    [1, 'normal'],
    [2, 'depth'],
    [3, 'claynormal'],
    [4, 'claydepth'],
  ]) {
    gl.activeTexture(gl.TEXTURE0 + index)
    gl.bindTexture(gl.TEXTURE_2D, assets[name].tex)
    gl.uniform1i(u[name + 'Field'], index)
  }
  gl.activeTexture(gl.TEXTURE0)
  const table = studioTable()
  gl.activeTexture(gl.TEXTURE6)
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
  // Floating-point coordinates are data, never premultiplied colors.
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, 1254, table.height, 0, gl.RGBA, gl.FLOAT, table.data)
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
  gl.uniform1i(u.bands, 6)
  gl.activeTexture(gl.TEXTURE0)
  // Render one union of the occluding hair first. Sampling a common mask
  // avoids counting overlapping strands more than once on the same cheek.
  const shadowTarget = gl.createFramebuffer()
  const shadowTexture = gl.createTexture()
  gl.activeTexture(gl.TEXTURE5)
  gl.bindTexture(gl.TEXTURE_2D, shadowTexture)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
  gl.uniform1i(u.castMap, 5)
  gl.activeTexture(gl.TEXTURE0)
  let sw = 0,
    sh = 0
  const overlap = createOverlapPass(gl, u.lockDepth)
  const slopes = new Float32Array(162)
  const reference = frame(rest(), newRig())
  const meshes = drawParts.map((p) => {
    const buf = gl.createBuffer(),
      indices = indexGrid(p.n, p.m)
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buf)
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW)
    const data = new Float32Array((p.n + 1) * (p.m + 1) * 8)
    const original = reference(p)
    // Anchor the whole-figure fields in the neutral pose, not screen space.
    // Never feed the moved view back into another texture lookup.
    for (let j = 0; j <= p.m; j++)
      for (let i = 0; i <= p.n; i++) {
        const [x, y] = original(i / p.n, j / p.m)
        const k = (j * (p.n + 1) + i) * 8
        data[k + 6] = (442 + x * 0.795) / 864
        data[k + 7] = (8 + y * 0.854) / 1152
      }
    return { ...p, buf, count: indices.length, data, rims: p.lock?.wall ? buildRims(p, fringePixels) : null }
  })
  fringePixels = null
  const occluders = meshes.filter((m) => m.role === 'bang' || m.role === 'cheekLock')
  const buried = occluders.filter((p) => overlapGroup[p.id] < 0)
  const neckLayers = Object.fromEntries(
    ['face', 'body', 'neck'].map((id) => [id, meshes.find((m) => m.id === id)]),
  )
  let applyNeck
  let inkKey = ''
  function paint(
    pose,
    rig,
    {
      zoom = 1,
      panX = 0,
      panY = 0,
      green = false,
      only = null,
      ignoreClips = false,
      origin = null,
      debugPass = 0,
      showNeckMask = false,
      showOverlap = false,
      arcOnly = false,
      arcMark = false,
      frontOnly = false,
      hideFront = false,
    } = {},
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
    const setView = (offset = 0, shiftX = 0) =>
      gl.uniform4f(
        u.view,
        normX,
        normY,
        (cx * 2) / width - 1 + shiftX * normX,
        1 - (cy * 2) / height + offset * normY,
      )
    gl.viewport(0, 0, width, height)
    gl.clearColor(0, +green, 0, +green)
    gl.clear(gl.COLOR_BUFFER_BIT | gl.STENCIL_BUFFER_BIT)
    setView()
    const signature = 'static'
    if (inkKey !== signature) {
      inkKey = signature
      ink(ctx, pose)
      gl.bindTexture(gl.TEXTURE_2D, assets.ink.tex)
      put(tile)
    }
    const get = frame(pose, rig)
    const { look } = get
    gl.uniform1i(u.skinShadows, look.shadows ? 1 : 0)
    const mouth = get.lips
    gl.uniform4f(u.articulation, mouth.open, mouth.pout, mouth.pressure, rig.lipDepth ?? 1)
    const eyes = get.orbits
    const ridge = get(meshes.find((p) => p.id === 'bridge'))(0.5, 0.677)
    gl.uniform3f(u.bridge, ...ridge, rig.groups.bridge?.hidden ? 0 : 1)
    const skin = get(meshes.find((p) => p.id === 'face'))
    gl.uniform2fv(u.rimSlope, rimSlopes(skin, get.head, slopes))
    gl.uniform4f(u.faceEyes, ...eyes.left.center, ...eyes.right.center)
    gl.uniform2f(u.faceMouth, ...get(meshes.find((p) => p.id === 'lip'))(0.5, 0.5))
    gl.uniform2f(u.rootPoint, ...get.head.world(...get.portrait.nasalRoot))
    gl.uniform2f(u.portrait, get.portrait.strength, look.faceLight)
    gl.uniform2f(u.gaze, eyes.gazeX, eyes.gazeY)
    gl.uniform1f(u.depthCue, eyes.depth)
    gl.uniform1f(u.rearVolume, rig.groups.crown?.hidden || rig.groups.cap?.hidden ? 0 : get.profile.body)
    gl.uniform2f(u.expressionLight, get.expression.left.glow, get.expression.right.glow)
    gl.uniform2f(
      u.contourCue,
      (rig.contour ?? 1) * (rig.earTrim ?? 1),
      (rig.contour ?? 1) * (rig.cheekVolume ?? 1),
    )

    const a = pose.x * rig.turn,
      b = pose.y * rig.tilt
    const volume = (rig.lockVolume ?? 0) * Math.min(1, rig.plane ?? 1)
    const weave =
      (only && !frontOnly) || debugPass
        ? 0
        : (rig.lockOverlap ?? 0) * smooth(0.04, 0.67, Math.abs(a)) * Math.min(1, rig.plane ?? 1)
    const axis = depthAxis(get.head)
    gl.uniform4f(u.hairStyle, weave, rig.hairGlints ? 1 : 0, showOverlap ? 1 : 0, volume)
    // Use exactly the baseline shader path at zero yaw, as the mesh does.
    gl.uniform1f(u.rootArc, a === 0 ? 0 : (rig.rootArc ?? 0))
    gl.uniform1f(u.whorlGain, rig.partingLight !== false && (a || b) ? (rig.partingDepth ?? 0) : 0)
    const sideRelief = (rig.templeDepth ?? 0) * smooth(0.01, 1, Math.abs(a)) * Math.min(1, rig.plane ?? 1)
    gl.uniform1f(u.sideRelief, sideRelief)
    gl.uniform2f(u.templeGuard, rig.templeGuard ?? 0, smooth(0.005, 0.39, Math.hypot(a, pose.z)))
    gl.uniform1f(u.templeFill, rig.templeFill ?? 0)
    gl.uniform2f(u.bowTurn, opening(-1, a, b, rig), opening(1, a, b, rig))
    gl.uniform2f(u.turn, a, b)
    gl.uniform1f(u.roll, pose.z)
    gl.uniform1f(u.thickness, rig.plane ?? 1)
    gl.uniform3f(u.lighting, rig.lightX, rig.lightY, rig.relight)
    gl.uniform1i(u.debugPass, debugPass)
    const ordered = meshes.slice()
    // The single temple ornament rolls behind the cranium on the far side.
    const behind = smooth(0.17, 0.89, -a)
    {
      const far = meshes.filter((p) => p.role === 'brooch').map((part) => ({ ...part, rear: true }))
      ordered.splice(
        ordered.findIndex((p) => p.id === 'crown'),
        0,
        ...far,
      )
    }
    gl.uniform2f(u.pixel, scale / width, scale / height)
    gl.uniform1f(u.joy, pose.smile)
    const shadowW = Math.max(1, Math.round(width * 0.5)),
      shadowH = Math.max(1, Math.round(height * 0.5))
    gl.bindFramebuffer(gl.FRAMEBUFFER, shadowTarget)
    gl.activeTexture(gl.TEXTURE5)
    if (sw !== shadowW || sh !== shadowH) {
      sw = shadowW
      sh = shadowH
      gl.bindTexture(gl.TEXTURE_2D, shadowTexture)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, sw, sh, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, shadowTexture, 0)
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE)
        throw Error('发丝投影缓冲区创建失败')
    }
    gl.bindTexture(gl.TEXTURE_2D, assets.ink.tex)
    gl.activeTexture(gl.TEXTURE0)
    gl.viewport(0, 0, sw, sh)
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT)
    const supports = weave > 0 ? buried : []
    const firstColor = occluders.length + supports.length
    const draws = [...occluders, ...supports, ...ordered]
    for (let pass = 0; pass < draws.length; pass++) {
      const depthOnly = pass >= occluders.length && pass < firstColor
      if (depthOnly && pass === occluders.length) overlap.begin(sw, sh, assets.ink.tex)
      if (pass === firstColor) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, null)
        if (weave > 0) overlap.finish()
        gl.activeTexture(gl.TEXTURE5)
        gl.bindTexture(gl.TEXTURE_2D, shadowTexture)
        gl.generateMipmap(gl.TEXTURE_2D)
        gl.activeTexture(gl.TEXTURE0)
        gl.viewport(0, 0, width, height)
      }
      const part = draws[pass],
        casting = pass < firstColor
      const { atlas, id, buf, count, n, m, data, role, side } = part
      const extra = role === 'templeArc'
      if (id === crest.id && !rig.crestFree) continue
      if (rig.crestFree && part.kind === 'ribbon' && !arcOnly) continue
      // Diagnostic pass only. Keep head fitting, eye anchors and the face
      // stencil identical even while looking through the fringe.
      if (hideFront && (extra || role === 'bang' || role === 'brooch' || role === 'cheekLock')) {
        if (hideFront !== 'exceptWings' || !id.startsWith('wing')) continue
      }
      if (frontOnly && !extra && role !== 'bang' && role !== 'cheekLock') continue
      if (arcOnly && (!extra || (typeof arcOnly === 'string' && id !== arcOnly && part.kind !== arcOnly)))
        continue
      if (extra && !arcOnly && (!rig.templeWrap || only || debugPass || rig.groups.cap?.hidden)) continue
      // Composite immediately after the skin and chin. This keeps all
      // foreground elements (including the tracked hand) untouched.
      if (
        !casting &&
        id === 'earL' &&
        !only &&
        !debugPass &&
        look.weight > 0 &&
        !rig.groups.face?.hidden &&
        !rig.groups.neck?.hidden &&
        !rig.groups.body?.hidden
      ) {
        applyNeck ??= createNeckPass(canvas)
        applyNeck(
          studioContact(get, neckLayers, look.weight),
          { x: cx, y: cy, scale },
          look.settings,
          showNeckMask,
        )
      }
      if (!look.shadows && !only && (role === 'socket' || id === 'chin' || id === 'bridge' || id === 'shelf'))
        continue
      // Keep the normal visualization free of painted blush and the
      // separate shading passes. Eyes and hair remain for registration.
      if (
        debugPass === 3 &&
        (role === 'flush' ||
          role === 'socket' ||
          id === 'chin' ||
          id === 'bridge' ||
          id === 'nose' ||
          id === 'shelf')
      )
        continue
      const writing = part.write || (role === 'body' ? 4 : 0)
      const isolated = !casting && only && only !== id
      if (isolated && !writing) continue
      if (rig.groups[id]?.hidden || (part.source && rig.groups[part.source]?.hidden)) continue
      const open = side < 0 ? pose.l : pose.r
      let opacity = part.alpha ?? 1
      if (extra) opacity = arcOnly ? 1 : templeExposure(part, pose, rig)
      else if (role === 'clothShadow') opacity = 0.88
      else if (part.source) opacity = rig.shadeLocks ?? 0.84
      else if (id === 'shadow') opacity = 1 - 0.85 * smooth(0.1, 0.85, b)
      else if (id === 'hand') opacity = smooth(0.03, 0.25, pose.raise)
      else if (id === 'chin') opacity = 0.59 * smooth(-0.04, 0.86, -b)
      else if (role === 'mouth') opacity = mouth.opacity(id)
      else if (role === 'ear') opacity = 1 - smooth(0, 0.56, a * side)
      else if (role === 'iris' || role === 'spark' || role === 'shade' || role === 'glaze')
        opacity = smooth(0.055, 0.16, open)
      else if (role === 'eye' || role === 'lower') opacity = smooth(0.045, 0.22, open)
      else if (role === 'crease') opacity = 0.65 + 0.24 * open
      else if (role === 'silk') opacity = 0.96 - 0.32 * smooth(0.35, 1, side * a)
      else if (role === 'temple') opacity = 0.84 + 0.16 * Math.max(0, -side * a)
      if (opacity < 0.004) continue
      // The shadow pass already projected this lock into its own array
      // earlier in this frame. Reuse that geometry for the colored mesh.
      const reuse = (depthOnly || !casting) && (role === 'bang' || role === 'cheekLock')
      const transform = reuse ? null : get(part)
      const split = rig.crestFree && !arcOnly
      const { tex, w, h } =
        id === crest.id
          ? assets.crest
          : split && assets[atlas + 'Base']
            ? assets[atlas + 'Base']
            : assets[atlas]
      gl.bindTexture(gl.TEXTURE_2D, tex)
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buf)
      const clip = ignoreClips || casting ? 0 : part.clip || 0
      // Different material passes write distinct bits, preserving earlier masks.
      // RGB store three independent sets of occluders. Alpha contains the
      // union for skin and eye shadows, so overlaps don't double darken.
      const { lock } = part
      const socket = side < 0 ? eyes.left : eyes.right
      gl.uniform4f(u.orbital, ...socket.center, socket.cheek, side || 0)
      gl.uniform1i(
        u.eyePass,
        !part.ocular || ignoreClips ? 0 : role === 'brow' ? 3 : role === 'lash' || role === 'lower' ? 2 : 1,
      )
      gl.uniform1f(u.pinSlide, role === 'brooch' && !part.rear && !only ? behind : 0)
      gl.uniform1i(u.lockId, lock?.index ?? -1)
      gl.uniform1i(u.under, lock?.receive ?? 0)
      gl.uniform3f(u.layer, lock?.z ?? 0, lock?.arch ?? 0, overlapGroup[id] ?? 0)
      if (depthOnly) gl.colorMask(true, true, true, true)
      else if (casting) gl.colorMask(lock?.cast === 1, lock?.cast === 2, lock?.cast === 3, true)
      else gl.colorMask(!isolated, !isolated, !isolated, !isolated)
      const draw = ([x0, y0, x1, y1], opacity) => {
        if (opacity < 0.004) return
        if (part.mirror && role !== 'spark') [x0, x1] = [x1, x0]
        if (!reuse) {
          let index = 0
          for (let j = 0; j <= m; j++)
            for (let i = 0; i <= n; i++) {
              const sx = i / n,
                sy = j / m
              const [x, y] = transform(sx, sy)
              data[index++] = x
              data[index++] = y
              if (id === crest.id) {
                const [tx, ty] = crestSource(sx, sy)
                data[index++] = tx / 1254
                data[index++] = ty / 1254
              } else if (extra) {
                const [tx, ty] = pieceUV(part, sx, sy)
                data[index++] = tx / w
                data[index++] = ty / h
              } else if (part.strip) {
                const [tx, ty] = lipUV(id, sx, sy)
                data[index++] = tx / w
                data[index++] = ty / h
              } else {
                data[index++] = mix(x0, x1, sx) / w
                data[index++] = mix(y0, y1, sy) / h
              }
              data[index++] = sx
              data[index++] = sy
              index += 2
            }
        }
        gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW)
        gl.uniform1i(
          u.surface,
          role === 'bang'
            ? 1
            : role === 'tail'
              ? 7
              : ['lock', 'temple', 'silk', 'trailing', 'cheekLock'].includes(role)
                ? 2
                : id === 'crown'
                  ? 3
                  : id === 'face'
                    ? 4
                    : id === 'pin'
                      ? 5
                      : role === 'iris'
                        ? 6
                        : 0,
        )
        gl.uniform1i(
          u.effect,
          extra && arcMark
            ? 88
            : (part.effect ??
                (id === 'crown' ? 8 : role === 'body' ? 6 : id === 'seal' ? 51 : role === 'lower' ? 52 : 0)),
        )
        if (clip || writing) {
          gl.enable(gl.STENCIL_TEST)
          gl.stencilMask(writing)
          gl.stencilFunc(clip ? gl.EQUAL : gl.ALWAYS, clip | writing, clip)
          gl.stencilOp(gl.KEEP, gl.KEEP, writing ? gl.REPLACE : gl.KEEP)
        }
        gl.uniform1f(
          u.receive,
          id === 'face'
            ? 1
            : part.ocular
              ? 0.91
              : role === 'ear'
                ? 0.68
                : id === 'bridge' || id === 'nose' || role === 'flush'
                  ? 0.63
                  : 0,
        )
        gl.uniform1f(u.shade, depthOnly ? 2 : casting ? 1 : 0)
        gl.uniform1f(u.alpha, opacity)
        const thickness = (lock?.wall ?? 0) * (rig.plane ?? 1)
        if (!casting && thickness && !debugPass && Math.abs(a) + Math.abs(b) > 0.001) {
          if (volume < 1) {
            gl.uniform1f(u.shell, thickness * (1 - volume))
            gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0)
          }
          if (volume > 0 && part.rims) {
            const strips = fillRims(part.rims, data, axis, volume, overlapGroup[id] === 1 ? sideRelief : 0)
            gl.uniform1f(u.shell, -1)
            gl.bufferData(gl.ARRAY_BUFFER, strips, gl.DYNAMIC_DRAW)
            for (let i = 0; i < 4; i++) gl.drawArrays(gl.TRIANGLE_STRIP, i * part.rims.count, part.rims.count)
            gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW)
          }
          gl.uniform1f(u.shell, 0)
        }
        // Only the distal upper lash may pass the skin stencil. It still
        // goes behind the hair. The iris keeps the original white mask.
        if (role === 'lash' && !ignoreClips && !only && !debugPass && clip && !rig.groups.face?.hidden) {
          const reveal = eyeTurn(side, a, b, rig)
          if (reveal > 0) {
            gl.stencilFunc(gl.EQUAL, 0, 1)
            gl.uniform1f(u.alpha, opacity * smooth(0, 0.31, reveal))
            gl.uniform1i(u.eyePass, 4)
            gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0)
            gl.stencilFunc(gl.EQUAL, 1, 1)
            gl.uniform1i(u.eyePass, 2)
            gl.uniform1f(u.alpha, opacity)
          }
        }
        // Two disjoint passes. Outside the face the helix stays visible.
        // Inside, only the near ear turns forward over the cheek.
        if (role === 'ear' && !ignoreClips) {
          gl.enable(gl.STENCIL_TEST)
          gl.stencilMask(0)
          gl.stencilOp(gl.KEEP, gl.KEEP, gl.KEEP)
          gl.stencilFunc(gl.EQUAL, 0, 1)
          gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0)
          gl.stencilFunc(gl.EQUAL, 1, 1)
          gl.uniform1i(u.effect, 9)
          gl.uniform1f(u.alpha, opacity * get.profile.ear(side))
        }
        gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0)
        gl.disable(gl.STENCIL_TEST)
      }
      if (id === 'hand' && pose.hand === 2) draw([576, 0, 1119, 1390], opacity)
      else draw(part.patch || part.uv || [0, 0, w, h], opacity)
    }
    gl.stencilMask(255)
    gl.colorMask(true, true, true, true)
    const cages = new Map()
    return {
      scale,
      point: (part, u, v) => {
        if (!cages.has(part)) cages.set(part, get(part))
        const [x, y] = cages.get(part)(u, v)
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
