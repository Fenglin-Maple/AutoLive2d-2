import { templeLines, paintGuides } from './temple-curve-view.js'
import { newRig } from './rig.js'
import { createRenderer } from './renderer.js'
import { rootPose, rootCamera, rootLandmarks, checkpoints } from './root-study.js'

const $ = (id) => document.getElementById(id)
const pressed = (el, on) => el.setAttribute('aria-pressed', String(on))
function trace(c, guide, origin, base) {
  const { x, y, scale } = origin
  c.save()
  c.translate(x, y)
  c.scale(scale, scale)
  c.beginPath()
  for (const p of guide.arc) c.lineTo(...p)
  c.lineWidth = 3 / scale
  c.strokeStyle = base ? '#c85b24' : '#1551ce'
  if (base) c.setLineDash([8 / scale, 6 / scale])
  c.stroke()
  c.beginPath()
  c.moveTo(...guide.top)
  c.lineTo(...guide.part)
  c.stroke()
  for (const p of [guide.top, guide.part, guide.arc[0], guide.arc.at(-1)]) {
    c.fillStyle = c.strokeStyle
    c.beginPath()
    c.arc(...p, 5 / scale, 0, 2 * Math.PI)
    c.fill()
  }
  c.restore()
}
async function start() {
  const panels = [$('old'), $('next')]
  const buffers = panels.map((p) =>
    Object.assign(document.createElement('canvas'), { width: p.width, height: p.height }),
  )
  const painters = await Promise.all(buffers.map((c) => createRenderer(c)))
  const fair = () => $('baseline').value === 'C'
  let t = 1.28,
    shot = 'head',
    speed = 0.5,
    last,
    request = null
  const keys = checkpoints.map(([label, time]) => {
    const b = document.createElement('button')
    b.textContent = label
    b.onclick = () => seek(time)
    $('keys').append(b)
    return b
  })
  function draw() {
    const p = rootPose(t),
      base = newRig(),
      origin = rootCamera(p, shot, buffers[0].width, buffers[0].height)
    if ($('mask').checked) base.relight = 0
    base.hairGlints = $('glints').checked
    const arc = Number($('gain').value) / 100
    const templeWrap = Number($('temples').value) / 100
    const compare = $('baseline').value === 'B'
    const mode = fair() ? 'normal' : $('layers').value
    const solo = mode !== 'normal' && mode !== 'mark'
    const currentC = { ...base, rootArc: 1, templeWrap: 1, templeDetails: $('fine').checked }
    const gain = +$('bend').value / 100,
      fall = +$('fall').value / 100
    const settings = fair()
      ? [currentC, { ...currentC, templeCurve: gain, templeFall: fall }]
      : [
          { ...base, rootArc: compare ? arc : 0 },
          { ...base, rootArc: arc, templeWrap, templeDetails: $('fine').checked },
        ]
    $('bendPct').value = $('bend').value + '%'
    $('fallPct').value = $('fall').value + '%'
    $('leftTitle').textContent = fair() ? 'C · 弧面与鬓发' : compare ? 'B · 弧面发根' : 'A · V13 原版'
    $('rightTitle').textContent = fair()
      ? 'D · 顺弧与垂落'
      : solo
        ? $('layers').selectedOptions[0].textContent
        : templeWrap
          ? 'C · 弧面与鬓发'
          : arc
            ? 'B · 弧面发根'
            : 'A · V13 原版'
    $('depth').value = $('temples').value + '%'
    for (let i = 0; i < 2; i++) {
      painters[i].paint(p, settings[i], {
        origin,
        arcOnly: i && solo ? (mode === 'all' ? true : mode) : false,
        arcMark: i && mode === 'mark',
      })
      const c = panels[i].getContext('2d')
      c.clearRect(0, 0, c.canvas.width, c.canvas.height)
      c.drawImage(buffers[i], 0, 0)
      if (fair()) {
        if ($('focus').checked || $('tips').checked)
          paintGuides(c, templeLines(p, settings[i]), origin, i, $('focus').checked, $('tips').checked)
      } else if ($('focus').checked && (!i || !solo)) {
        trace(c, rootLandmarks(p, base), origin, true)
        if (i || compare) trace(c, rootLandmarks(p, settings[i]), origin, false)
      }
    }
    $('clock').value = t.toFixed(2) + ' / 8.00 s'
    $('time').value = Math.min(799, Math.round(t * 100))
    $('value').value = $('gain').value + '%'
    keys.forEach((key, i) => pressed(key, Math.abs(t - checkpoints[i][1]) < 0.006))
  }
  function pause() {
    if (request !== null) cancelAnimationFrame(request)
    request = null
    $('play').textContent = '播放'
  }
  function tick(now) {
    t = (t + Math.max(0, now - last) * 0.001 * speed) % 8
    last = now
    draw()
    request = requestAnimationFrame(tick)
  }
  function seek(time) {
    pause()
    t = time
    draw()
  }
  $('play').onclick = () => {
    if (request !== null) return pause()
    $('play').textContent = '暂停'
    last = performance.now()
    request = requestAnimationFrame(tick)
  }
  $('speed').onclick = () => {
    speed = speed === 1 ? 0.25 : speed * 2
    $('speed').textContent = speed + '×'
  }
  $('time').oninput = () => seek(+$('time').value / 100)
  function change() {
    for (const id of ['detail', 'head', 'body']) pressed($(id), id === shot)
    $('player').classList.toggle('faired', fair())
    $('notes').textContent = fair()
      ? '橙色与蓝色弧线沿两侧主发束取样。发尾落点标记两撮末梢，虚线标示脸颊。仅右侧使用新参数。'
      : $('layers').value === 'mark'
        ? '粉色为新层在这一帧露出的部分。原有鬓发会同步绕头转动。'
        : $('layers').value !== 'normal'
          ? '右图只显示所选素材在头部坐标下的投影，临时解除前发遮挡与角度渐隐。'
          : $('focus').checked
            ? '橙色虚线为原弧线，蓝色为调整后。圆点标记发旋、分缝和两侧额角。'
            : 'B 和 C 共用发根弧度，C 增加鬓发绕转。左图可切回 V13。预览不修改工作室与 OBS。'
    draw()
  }
  for (const id of ['detail', 'head', 'body'])
    $(id).onclick = () => {
      shot = id
      change()
    }
  for (const id of [
    'gain',
    'focus',
    'mask',
    'glints',
    'fine',
    'layers',
    'baseline',
    'temples',
    'bend',
    'fall',
    'tips',
  ])
    $(id).oninput = change
  $('save').onclick = () => {
    pause()
    const out = document.createElement('canvas')
    out.width = 2000
    out.height = 1004
    const c = out.getContext('2d')
    c.fillStyle = '#edf4ff'
    c.fillRect(0, 0, out.width, out.height)
    for (const [i, canvas] of panels.entries()) {
      c.fillStyle = i ? '#345fe3' : '#526887'
      c.fillRect(i * 1000, 0, 1000, 70)
      c.fillStyle = 'white'
      c.font = '600 27px "Microsoft YaHei",sans-serif'
      c.fillText(
        fair()
          ? i
            ? 'D   顺弧 ' + $('bend').value + '%   下垂 ' + $('fall').value + '%'
            : 'C   弧面与鬓发'
          : i
            ? $('rightTitle').textContent +
              '   发根 ' +
              $('gain').value +
              '%   鬓发 ' +
              $('temples').value +
              '%'
            : $('leftTitle').textContent,
        24 + 1000 * i,
        45,
      )
      c.fillText(t.toFixed(2) + ' s', 864 + 1000 * i, 45)
      c.drawImage(canvas, i * 1000, 70)
    }
    out.toBlob((blob) => {
      if (!blob) {
        $('notes').textContent = '保存对照图失败'
        return
      }
      const link = document.createElement('a')
      link.href = URL.createObjectURL(blob)
      link.download = 'LinF-root-' + t.toFixed(2) + 's.png'
      link.click()
      setTimeout(() => URL.revokeObjectURL(link.href), 3000)
    })
  }
  $('reset').onclick = () => {
    $('temples').value = $('gain').value = 100
    $('layers').value = 'normal'
    if (!fair()) $('baseline').value = 'B'
    $('fall').value = $('bend').value = 100
    $('tips').checked = false
    $('fine').checked = true
    $('glints').checked = true
    $('mask').checked = $('focus').checked = false
    shot = 'head'
    change()
  }
  function preset() {
    const key = location.hash.slice(1)
    $('baseline').value = ['cd', 'down', 'rightdown', 'side'].includes(key)
      ? 'C'
      : ['ab', 'ac'].includes(key)
        ? 'A'
        : 'B'
    $('layers').value = key === 'layers' ? 'all' : key === 'mask' ? 'mark' : 'normal'
    $('temples').value = key === 'ab' ? 0 : 100
    shot = key === 'ab' ? 'detail' : 'head'
    pause()
    t = key === 'rightdown' ? 6.96 : fair() && key !== 'side' ? 3.28 : 1.28
    change()
  }
  window.addEventListener('hashchange', preset)
  preset()
}
start().catch((e) => ($('notes').textContent = e.message))
