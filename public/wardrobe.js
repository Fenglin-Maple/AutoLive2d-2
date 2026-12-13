// Paths in a 600 x 500 window of body.png, starting at (424,315).
// Keep the real color, highlights and asymmetric brush lines on the visible
// parts. The hidden roots and shirt underneath are completed at texture upload.
const shapes = [
  [
    'tieRed',
    '绯红飘带',
    'tail',
    1,
    [292, 99, 490, 406],
    'M351 182 Q434 241 452 258 C472 299 468 358 467 391 Q432 312 351 182Z',
    'M299 115 L384 148 Q454 210 452 261 Q430 271 391 242 L322 157Z',
    '#a73240',
  ],
  [
    'tieL',
    '左侧蓝飘带',
    'tail',
    -1,
    [186, 99, 316, 464],
    'M281 151 L288 165 Q295 223 301 263 C302 310 261 403 235 449 C218 418 197 366 202 321 Q206 285 256 186Z',
    'M303 117 C295 151 285 206 246 218 L258 159Z',
    '#243473',
  ],
  [
    'tieR',
    '右侧蓝飘带',
    'tail',
    1,
    [286, 99, 414, 464],
    'M313 165 L320 151 L343 183 Q390 275 398 321 C403 359 385 411 365 449 C333 386 301 300 302 274 Q306 211 313 165Z',
    'M298 117 C303 149 318 200 356 215 L348 159Z',
    '#23336c',
  ],
  [
    'loopL',
    '左侧蓝领结',
    'loop',
    -1,
    [115, 95, 313, 291],
    'M129 172 C154 151 208 126 256 123 Q269 130 281 151 C249 203 195 237 150 275 C139 253 128 184 129 172Z',
    'M215 137 Q249 118 300 111 L277 160 L239 181Z',
    '#273776',
  ],
  [
    'loopR',
    '右侧红领结',
    'loop',
    1,
    [285, 95, 486, 278],
    'M320 151 L346 121 C389 128 445 148 470 166 C473 182 460 240 452 260 C412 232 355 204 320 151Z',
    'M302 111 Q356 117 391 132 L346 180 L326 159Z',
    '#982f3c',
  ],
  [
    'jewel',
    '领口星形胸针',
    'jewel',
    0,
    [228, 18, 373, 194],
    'M300 29 C318 60 335 94 360 109 C334 128 320 150 301 181 C282 150 268 128 240 109 C266 91 281 61 300 29Z',
  ],
]
// Pack independent sampling windows below the original shirt. Coordinates
// stay in the original atlas for attachment and the editor's cage.
let x = 16
export const ornaments = shapes.map(([id, name, kind, side, box, path, root, color]) => {
  const [l, t, r, b] = box
  const patch = [x, 1110, x + r - l, 1110 + b - t]
  x += r - l + 32
  return { id, name, kind, side, box, path, root, color, patch, uv: [424 + l, 315 + t, 424 + r, 315 + b] }
})
export const atlasHeight = 1504

export function costumeTexture(source) {
  const canvas = document.createElement('canvas')
  canvas.width = source.width
  canvas.height = atlasHeight
  const c = canvas.getContext('2d')
  c.drawImage(source, 0, 0)
  c.translate(424, 315)
  function fill(path, color, line, width = 1.6) {
    const shape = new Path2D(path)
    c.fillStyle = color
    c.fill(shape)
    if (line) {
      c.lineWidth = width
      c.strokeStyle = line
      c.stroke(shape)
    }
  }
  c.lineJoin = 'round'
  // The old painted shadows extend several pixels past the outlines.
  // A feathered piece of matching fabric covers just this opening. The
  // soft margin ends before the original sleeve seams.
  const cloth = document.createElement('canvas')
  cloth.width = 600
  cloth.height = 520
  const fabric = cloth.getContext('2d')
  const folds = fabric.createLinearGradient(109, 0, 491, 0)
  for (const [n, color] of [
    [0, '#f0e9f8'],
    [0.18, '#eee8f7'],
    [0.32, '#e8e2f3'],
    [0.41, '#f4effb'],
    [0.5, '#e6dff0'],
    [0.58, '#f5f0fc'],
    [0.71, '#e2dcef'],
    [0.85, '#f1eaf9'],
    [1, '#eee8f8'],
  ])
    folds.addColorStop(n, color)
  fabric.fillStyle = folds
  fabric.fillRect(0, 0, 600, 520)
  const sheen = fabric.createLinearGradient(0, 155, 0, 360)
  sheen.addColorStop(0, '#fcf5ff9e')
  sheen.addColorStop(1, '#f7eeff00')
  fabric.fillStyle = sheen
  fabric.fillRect(0, 0, 600, 520)
  fabric.fillStyle = '#c3bddb55'
  fabric.fill(
    new Path2D(
      'M300 126 Q284 255 299 385 Q301 242 314 165Z M240 196 Q215 296 183 354 Q229 289 240 196Z M355 177 Q362 251 425 372 Q369 241 355 177Z',
    ),
  )
  fabric.globalCompositeOperation = 'destination-in'
  fabric.filter = 'blur(9px)'
  fabric.fillStyle = '#fff'
  fabric.fill(
    new Path2D(
      'M106 145 L215 103 L384 103 L496 146 L493 403 L451 427 L408 366 L400 479 L196 479 L176 295 L115 313Z',
    ),
  )
  c.save()
  c.clip(
    new Path2D(
      'M0 74 L140 124 L184 133 L201 133 L215 123 L299 106 L393 128 L409 134 L456 128 L600 75 L600 520 L0 520Z',
    ),
  )
  c.drawImage(cloth, 0, 0)
  c.restore()
  // Reconstruct the small part hidden by the clasp. Continue each white
  // stripe along its measured tangent before drawing the V-neck seam.
  c.save()
  c.clip(new Path2D('M233 108 Q259 89 300 19 Q343 92 367 108 L423 106 L399 135 Q303 184 201 135 L176 106Z'))
  fill('M170 86 H422 V142 Q300 168 170 142Z', '#30437e', '#1b2552')
  const scarf = c.createLinearGradient(196, 0, 411, 0)
  scarf.addColorStop(0, '#c94453')
  scarf.addColorStop(0.5, '#771e34')
  scarf.addColorStop(1, '#c14450')
  fill('M162 84 Q302 123 436 84 L398 135 Q301 162 202 134Z', scarf, '#571d32')
  fill('M171 85 L300 125 L427 85 L421 95 L300 140 L177 94Z', '#5e112c6b')
  fill('M174 22 H426 V90 L300 127 L174 90Z', '#4057ad', '#121f49')
  fill(
    'M206 43 L300 74 L394 43 V55 L300 86 L206 55Z M206 70 L300 99 L394 70 V82 L300 111 L206 82Z',
    '#f7f6ff',
  )
  fill('M247 0 H353 L300 104Z', '#4159b2', '#142045', 2.3)
  c.restore()
  // Each island gets its own transparent margin for trilinear sampling.
  c.resetTransform()
  for (const {
    box: [l, t],
    patch,
    path,
    root,
    color,
  } of ornaments) {
    c.save()
    c.translate(patch[0] - l, patch[1] - t)
    if (root) fill(root, color, kindInk(color))
    const line = new Path2D(path)
    c.save()
    c.clip(line)
    c.drawImage(source, -424, -315)
    c.restore()
    c.lineWidth = 1.8
    c.strokeStyle = color ? kindInk(color) : '#492b32'
    c.stroke(line)
    c.restore()
  }
  return canvas
}
const kindInk = (color) => (color.startsWith('#2') ? '#121c49' : '#591828')
