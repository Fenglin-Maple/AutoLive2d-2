import { rings } from './headmodel.js'
const $ = (s) => document.querySelector(s)
const data = await fetch('/guides/fit.json').then((r) => r.json())
const source = new Map()
let row = data.rows.find((r) => r.id === 'clayturn'),
  mode = 'overlay',
  grouped = false,
  angle,
  pitch
const wire = $('#mesh'),
  overlay = $('#overlay')
const degrees = (x) => Math.round((x * 180) / Math.PI)
function cameraText() {
  $('#angles').textContent = '左右 ' + degrees(angle) + '°　俯仰 ' + -degrees(pitch) + '°'
}
function reset() {
  angle = row.pose[0] * 0.64
  pitch = row.pose[1] * 0.455
}
function scores() {
  $('#metricTitle').textContent = grouped ? (row.set === 'train' ? '拟合组' : '留出组') + '误差' : '本张误差'
  $('#all').textContent = grouped ? '查看本张' : '查看分组'
  const old = grouped ? data[row.set].old : row.old.metrics,
    fit = grouped ? data[row.set].fit : row.fit.metrics
  $('#scores').innerHTML = [
    ['points', '标记点'],
    ['jaw', '下颌轮廓'],
  ]
    .map(
      ([k, name]) =>
        '<tr><td>' + name + '</td><td>' + old[k].toFixed(2) + '</td><td>' + fit[k].toFixed(2) + '</td></tr>',
    )
    .join('')
}
function drawOverlay() {
  const ctx = overlay.getContext('2d'),
    img = source.get(row.id)
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.clearRect(0, 0, 1200, 1200)
  ctx.setTransform(1.5, 0, 0, 1.5, -48, 10)
  ctx.drawImage(img, 0, 0)
  const drawPoints = (fields, color, cross) => {
    ctx.strokeStyle = color
    ctx.fillStyle = color
    ctx.lineWidth = 2.3
    for (const key of ['L', 'R', 'lip', 'chin']) {
      if (!fields[key]) continue
      const [x, y] = fields[key]
      ctx.beginPath()
      if (cross) {
        ctx.moveTo(x - 6, y)
        ctx.lineTo(x + 6, y)
        ctx.moveTo(x, y - 6)
        ctx.lineTo(x, y + 6)
      } else ctx.arc(x, y, 5.5, 0, 2 * Math.PI)
      ctx.stroke()
    }
  }
  function boundary(points, color, dash) {
    ctx.save()
    ctx.strokeStyle = color
    ctx.lineWidth = 2.3
    ctx.setLineDash(dash)
    ctx.beginPath()
    points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))
    ctx.stroke()
    ctx.restore()
  }
  if ($('#seen').checked) {
    drawPoints(row, '#da5b1a', true)
    if ($('#line').checked) {
      boundary(row.jaw, '#f18a48', [2, 4])
      for (const [x, y] of row.jaw) {
        ctx.beginPath()
        ctx.arc(x, y, 2.65, 0, Math.PI * 2)
        ctx.fill()
      }
    }
  }
  for (const [key, flag, color] of [
    ['old', '#prior', '#8a57cb'],
    ['fit', '#result', '#008981'],
  ]) {
    if (!$(flag).checked) continue
    drawPoints(row[key].points, color, false)
    if (!$('#line').checked) continue
    const left = row[key].profile.filter((_, i) => i % 2 === 0)
    const right = row[key].profile.filter((_, i) => i % 2 === 1).reverse()
    const lo = Math.min(...row.jaw.map((p) => p[1])) - 15
    boundary(
      [...left, ...right].filter((p) => p[1] >= lo),
      color,
      key === 'old' ? [7, 5] : [],
    )
  }
  cameraText()
}
function renderMesh() {
  const ctx = wire.getContext('2d')
  const seg = 64
  const cosY = Math.cos(angle),
    sinY = Math.sin(angle),
    p0 = 0.58 * pitch,
    p1 = 0.42 * pitch
  const grid = rings.map(([y, r, z, d]) =>
    Array.from({ length: seg }, (_, i) => {
      const x = Math.sin((i * 2 * Math.PI) / seg) * r,
        depth = z + Math.cos((i * 2 * Math.PI) / seg) * d
      // Rigid view of the exact neutral OBJ vertices, without live skin correctives.
      const yy = (y - 430) * Math.cos(p0) + depth * Math.sin(p0),
        zz = depth * Math.cos(p0) - (y - 430) * Math.sin(p0)
      const side = x * cosY + zz * sinY,
        back = zz * cosY - x * sinY
      return [
        600 + side * 1.48,
        600 + (yy * Math.cos(p1) + back * Math.sin(p1)) * 1.48,
        back * Math.cos(p1) - yy * Math.sin(p1),
      ]
    }),
  )
  const quads = []
  for (let i = 1; i < grid.length; i++)
    for (let j = 0; j < seg; j++) {
      const k = (j + 1) % seg,
        a = grid[i - 1][j],
        b = grid[i - 1][k],
        c = grid[i][k],
        d = grid[i][j]
      const x = b[0] - a[0],
        y = b[1] - a[1],
        z = b[2] - a[2],
        X = d[0] - a[0],
        Y = d[1] - a[1],
        Z = d[2] - a[2]
      const nx = y * Z - z * Y,
        ny = z * X - x * Z,
        nz = x * Y - y * X
      if (nz <= 0) continue
      const light = Math.max(0, (-nx * 0.45 - ny * 0.68 + nz * 0.7) / Math.hypot(nx, ny, nz))
      quads.push({ a, b, c, d, i, j, depth: a[2] + b[2] + c[2] + d[2], light })
    }
  ctx.clearRect(0, 0, 1200, 1200)
  const gridOn = $('#grid').checked
  for (const { a, b, c, d, i, j, light } of quads.sort((u, v) => u.depth - v.depth)) {
    ctx.beginPath()
    ctx.moveTo(a[0], a[1])
    ctx.lineTo(b[0], b[1])
    ctx.lineTo(c[0], c[1])
    ctx.lineTo(d[0], d[1])
    ctx.closePath()
    ctx.fillStyle = ctx.strokeStyle = 'hsl(206 54% ' + (41 + light * 46) + '%)'
    ctx.lineWidth = 1.55
    ctx.fill()
    ctx.stroke()
    if (gridOn) {
      ctx.strokeStyle = '#12375caa'
      ctx.lineWidth = 1.45
      ctx.beginPath()
      ctx.moveTo(a[0], a[1])
      if (j % 2 === 0) ctx.lineTo(d[0], d[1])
      if ((i - 1) % 6 === 0) {
        ctx.moveTo(a[0], a[1])
        ctx.lineTo(b[0], b[1])
      }
      ctx.stroke()
    }
  }
  cameraText()
}
function redraw() {
  const solid = mode === 'mesh'
  for (const button of document.querySelectorAll('[data-mode]'))
    button.setAttribute('aria-pressed', button.dataset.mode === mode)
  for (const button of document.querySelectorAll('[data-view]'))
    button.setAttribute('aria-pressed', button.dataset.view === row.id)
  $('#heading').textContent = row.name + '  /  ' + (row.set === 'train' ? '拟合' : '留出')
  $('#caption').textContent = solid
    ? '拖动旋转。这里显示拟合后导出的中立头部体积网格，五官、头发和表情层另行绑定。'
    : '十字为白模标注，空心圆为预测值。虚线表示对照轮廓，实线表示本版轮廓。'
  $('#keys').hidden = solid
  $('#orbit').hidden = !solid
  wire.hidden = !solid
  overlay.hidden = solid
  if (solid) renderMesh()
  else {
    reset()
    drawOverlay()
  }
  scores()
}
for (const r of data.rows) {
  const button = document.createElement('button'),
    img = new Image()
  button.dataset.view = r.id
  button.title = r.name
  img.alt = ''
  img.src = r.src
  source.set(r.id, img)
  button.append(img, document.createTextNode(r.name))
  $('#' + r.set).append(button)
  button.onclick = async () => {
    await img.decode()
    row = r
    reset()
    redraw()
  }
}
for (const b of document.querySelectorAll('[data-mode]'))
  b.onclick = () => {
    mode = b.dataset.mode
    redraw()
  }
for (const input of document.querySelectorAll('input')) input.onchange = redraw
$('#all').onclick = () => {
  grouped = !grouped
  scores()
}
for (const [id, v] of [
  ['front', 0],
  ['side', 90],
  ['back', 180],
])
  $('#' + id).onclick = () => {
    angle = (v * Math.PI) / 180
    pitch = 0
    renderMesh()
  }
$('#match').onclick = () => {
  reset()
  renderMesh()
}
let drag
wire.onpointerdown = (e) => {
  wire.setPointerCapture(e.pointerId)
  drag = [e.clientX, e.clientY, angle, pitch]
}
wire.onpointermove = (e) => {
  if (!drag || !wire.hasPointerCapture(e.pointerId)) return
  const k = 3.8 / wire.clientWidth
  angle = drag[2] + k * (e.clientX - drag[0])
  pitch = Math.max(-1.3, Math.min(1.3, drag[3] + k * (e.clientY - drag[1])))
  renderMesh()
}
await source.get(row.id).decode()
reset()
redraw()
