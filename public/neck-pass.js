import { contactStrip, stripSize, stride } from './neck-band.js'
const vertex = `#version 300 es
layout(location=0) in vec2 position;
layout(location=1) in vec4 band;
uniform vec4 camera;
out vec4 contact;
void main(){
  gl_Position=vec4(position*camera.xy+camera.zw,0.,1.);
  contact=band;
}`
const fragment = `#version 300 es
precision highp float;
in vec4 contact;
out vec4 color;
uniform sampler2D original;
uniform vec4 controls; // contribution, ink removal, color blend, retained shadow
uniform vec3 geometry; // upper and lower distances, pixels per model unit
uniform bool showMask;
vec3 readSkin(vec2 uv,vec3 fallback){
  vec4 texel=texture(original,uv);
  vec3 rgb=texel.rgb/max(.01,texel.a);
  float support=smoothstep(.85,.99,texel.a)*smoothstep(.01,.065,rgb.r-rgb.b);
  return mix(fallback,rgb,support);
}
void main(){
  vec2 texel=1./vec2(textureSize(original,0));
  vec2 uv=gl_FragCoord.xy*texel;
  vec4 src=texelFetch(original,ivec2(gl_FragCoord.xy),0);
  float d=contact.x;
  float margin=contact.y;
  float ink=controls.x*controls.y*smoothstep(.1,5.8,margin);
  float tone=controls.x*controls.z*smoothstep(.5,13.,margin);
  if(max(ink,tone)<.0001 || src.a<.96 || src.r<src.b)discard;
  vec3 base=src.rgb/src.a;
  vec2 unit=geometry.z*texel;
  vec2 seam=uv+vec2(0.,d*unit.y);
  float top=geometry.x, bottom=geometry.y;
  float t=clamp((d+top)/(top+bottom),0.,1.);
  float mask=smoothstep(0.,.24,t)*(1.-smoothstep(.72,1.,t));
  // First separate the narrow ink from the underlying tone. Footprint
  // expands with the tangent, including when zoomed out.
  float guard=min(.74*top,max(4.5,3.8/geometry.z)*contact.w);
  vec3 chin=readSkin(seam+vec2(0.,top*unit.y),vec3(.99,.835,.81));
  vec3 neck=readSkin(seam+vec2(contact.z,-bottom)*unit,vec3(.98,.89,.87));
  vec3 a=readSkin(seam+vec2(0.,guard*unit.y),chin);
  vec3 b=readSkin(seam+vec2(0.,-guard*unit.y),neck);
  float narrow=1.-smoothstep(guard*.64,guard,abs(d));
  vec3 clean=mix(base,mix(a,b,smoothstep(-guard,guard,d)),narrow);
  // Use actual skin colors from both banks. Move the dark contact core
  // below the jaw, with zero gradient at either end of the bridge.
  vec3 ramp=mix(chin,neck,smoothstep(0.,1.,t));
  float dome=4.*t*(1.-t);
  vec3 core=readSkin(seam+vec2(0.,-8.*unit.y),b);
  vec3 falloff=clamp(.5*(chin+neck)-core,vec3(0.),vec3(.12,.25,.25));
  ramp-=falloff*controls.w*dome*dome;
  vec3 blended=base+ink*(clean-base)+tone*mask*(ramp-clean);
  if(showMask)blended=mix(base,vec3(.98,.23,.49),.68*max(ink*narrow,tone*mask));
  color=vec4(clamp(blended,0.,1.)*src.a,src.a);
}`

function makeProgram(gl) {
  const p = gl.createProgram()
  for (const [kind, text] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ]) {
    const shader = gl.createShader(kind)
    gl.shaderSource(shader, text)
    gl.compileShader(shader)
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader))
    gl.attachShader(p, shader)
    gl.deleteShader(shader)
  }
  gl.linkProgram(p)
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p))
  return p
}
export function createNeckPass(canvas) {
  // The main renderer owns this context. Save the bindings left
  // by its renderer, and use an independent vertex array and sampler.
  const gl = canvas.getContext('webgl2')
  const main = gl.getParameter(gl.CURRENT_PROGRAM),
    buffer = gl.getParameter(gl.ARRAY_BUFFER_BINDING)
  const program = makeProgram(gl)
  const location = (name) => gl.getUniformLocation(program, name)
  const camera = location('camera'),
    controls = location('controls'),
    geometry = location('geometry'),
    mask = location('showMask')
  gl.useProgram(program)
  gl.uniform1i(location('original'), 7)
  gl.useProgram(main)
  const vao = gl.createVertexArray(),
    strip = gl.createBuffer(),
    source = gl.createTexture()
  const data = new Float32Array(stripSize)
  gl.bindVertexArray(vao)
  gl.bindBuffer(gl.ARRAY_BUFFER, strip)
  gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW)
  gl.enableVertexAttribArray(0)
  gl.enableVertexAttribArray(1)
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 4 * stride, 0)
  gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 4 * stride, 8)
  gl.bindVertexArray(null)
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
  gl.activeTexture(gl.TEXTURE7)
  gl.bindTexture(gl.TEXTURE_2D, source)
  for (const key of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
    gl.texParameteri(gl.TEXTURE_2D, key, gl.CLAMP_TO_EDGE)
  for (const key of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER])
    gl.texParameteri(gl.TEXTURE_2D, key, gl.LINEAR)
  gl.activeTexture(gl.TEXTURE0)
  let lastWidth = 0,
    lastHeight = 0
  return (zone, origin, settings, showMask = false) => {
    if (zone.weight === 0 || (!settings.line && !settings.color)) return
    const band = contactStrip(zone, settings.span, data)
    if (!band) return
    const { width: w, height: h } = canvas,
      { x, y, scale } = origin
    // Limit the copy to the actual sample footprint, even in a 4K
    // viewport. Include off-center neck reads, bilinear taps and AA.
    let l = w,
      r = 0,
      t = h,
      b = 0
    for (let i = 0; i < data.length; i += stride) {
      const px = x + data[i] * scale,
        py = y + data[i + 1] * scale
      const sx = px + data[i + 4] * scale
      l = Math.min(l, px, sx)
      r = Math.max(r, px, sx)
      t = Math.min(t, py)
      b = Math.max(b, py)
    }
    l = Math.max(0, Math.floor(l) - 4)
    t = Math.max(0, Math.floor(t) - 4)
    r = Math.min(w, Math.ceil(r) + 4)
    b = Math.min(h, Math.ceil(b) + 4)
    if (r <= l || b <= t) return
    gl.activeTexture(gl.TEXTURE7)
    if (lastWidth !== w || lastHeight !== h) {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
      lastWidth = w
      lastHeight = h
    }
    gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, l, h - b, l, h - b, r - l, b - t)
    gl.activeTexture(gl.TEXTURE0)
    gl.useProgram(program)
    gl.bindVertexArray(vao)
    gl.bindBuffer(gl.ARRAY_BUFFER, strip)
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, data)
    gl.uniform4f(camera, (2 * scale) / w, (-2 * scale) / h, (2 * x) / w - 1, 1 - (2 * y) / h)
    gl.uniform4f(controls, band.weight, settings.line, settings.color, settings.shade)
    gl.uniform3f(geometry, band.above, band.below, scale)
    gl.uniform1i(mask, showMask ? 1 : 0)
    // Existing stencil bit 4 is written by neck and clothing. The
    // neck pass cannot cross the silhouette into the back hair.
    gl.disable(gl.BLEND)
    gl.enable(gl.STENCIL_TEST)
    gl.stencilMask(0)
    gl.stencilFunc(gl.EQUAL, 4, 4)
    gl.stencilOp(gl.KEEP, gl.KEEP, gl.KEEP)
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, data.length / stride)
    gl.stencilMask(255)
    gl.disable(gl.STENCIL_TEST)
    gl.enable(gl.BLEND)
    gl.bindVertexArray(null)
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    gl.useProgram(main)
  }
}
