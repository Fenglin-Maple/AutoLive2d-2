import * as v8 from './v8/rig.js'
import * as v9 from './v9/rig.js'
import { createRenderer as previous } from './v8/renderer.js'
import { createRenderer } from './v9/renderer.js'
import { bakeCorners, bakeTorso, keyTimes } from './v9/turns.js'
import { bakeSweep } from './v9/motion.js'
const $ = (id) => document.getElementById(id)
const on = (button, yes) => button.setAttribute('aria-pressed', String(yes))
const versions = [v8, v9]
const params = versions.map((v) => v.newRig())
const tracks = { corners: bakeCorners(), torso: bakeTorso(), sweep: bakeSweep() }
const stops = { corners: 1.12, torso: 3.72, sweep: 2.61 }
const colors = ['#c65622', '#1262db']
function outline(api, j, pose, body) {
  const model = api.frame(pose, params[j])
  if (!body) {
    const face = model(api.parts.find((p) => p.id === 'face'))
    const bank = (u) => Array.from({ length: 42 }, (_, i) => face(u, (i + 39) / 80))
    return [bank(0).concat(bank(1).reverse())]
  }
  // The V8 landmarks use the unsplit texture. In V9 each point follows
  // the independent piece that actually carries that brush stroke.
  function mark(x, y, id = 'body') {
    const part = api.parts.find((p) => p.id === (j ? id : 'body'))
    const [l, t, r, b] = part.uv
    return model(part)((x - l) / (r - l), (y - t) / (b - t))
  }
  const pin = mark(724, 424, 'jewel')
  return [
    [mark(376, 232), pin, mark(1072, 232)],
    [mark(659, 764, 'tieL'), pin, mark(789, 764, 'tieR')],
    [pin, mark(891, 706, 'tieRed')],
  ]
}
function overlay(c, lines, color, dashes, body) {
  c.strokeStyle = color
  c.fillStyle = color
  c.lineWidth = dashes ? 3 : 3.5
  c.setLineDash(dashes ? [9, 8] : [])
  c.lineJoin = 'round'
  for (const path of lines) {
    c.beginPath()
    for (const xy of path) c.lineTo(...xy)
    c.stroke()
    if (body)
      for (const xy of path) {
        c.beginPath()
        c.arc(...xy, 6.5, 0, 2 * Math.PI)
        c.fill()
      }
  }
}
async function start() {
  const targets = [$('old'), $('next')]
  const buffers = targets.map(() =>
    Object.assign(document.createElement('canvas'), { width: 1000, height: 934 }),
  )
  const painters = await Promise.all([previous(buffers[0]), createRenderer(buffers[1])])
  let mode,
    time,
    playing = false,
    speed = 0.5,
    last = 0,
    request = 0
  function show() {
    const body = mode === 'torso'
    const p = tracks[mode](time)
    const close = $('focus').checked
    const scale = close ? (body ? 1 : 1.58) : 0.595
    const origin = {
      scale,
      x: 500 - (!body && close ? 39 * p.x : 0),
      y: 467 - scale * (close ? (body ? 1095 : 579 + 68 * p.y) : 743),
    }
    const trace = $('trace').checked
    const paths = trace ? versions.map((v, j) => outline(v, j, p, body)) : null
    for (const [j, target] of targets.entries()) {
      painters[j].paint(p, params[j], { origin })
      const c = target.getContext('2d')
      c.clearRect(0, 0, 1000, 934)
      c.drawImage(buffers[j], 0, 0)
      if (trace) {
        c.save()
        c.translate(origin.x, origin.y)
        c.scale(scale, scale)
        overlay(c, paths[j], colors[j], !j, body)
        if (j) overlay(c, paths[0], colors[0], true, body)
        c.restore()
      }
    }
    $('clock').value = time.toFixed(2) + ' / 8.00 s'
    $('time').value = Math.min(799, Math.round(time * 100))
    for (const [i, b] of Array.from($('keys').children).entries())
      on(b, Math.abs(time - keyTimes[mode][i][1]) < 0.006)
    $('notes').textContent = trace
      ? '橙色虚线为 V8，蓝色实线为 V9。右侧叠放两版' +
        (body ? '肩缝、胸针和三条飘带的连接线。' : '面部轮廓，包含被头发遮住的部分。')
      : body
        ? '前两秒看呼吸。换向后看胸针怎样带动领结，以及三条飘带何时回摆。'
        : '选左上或右上观察耳前轮廓，再切换两侧低头和正低头，比较腮部与下巴的弧线。'
  }
  function setPlay(next) {
    if (playing === next) return
    playing = next
    $('play').textContent = next ? '暂停' : '播放'
    if (next) {
      last = performance.now()
      request = requestAnimationFrame(tick)
    } else cancelAnimationFrame(request)
  }
  function tick(now) {
    if (!playing) return
    time = (time + (Math.max(0, now - last) * speed) / 1000) % 8
    last = now
    show()
    request = requestAnimationFrame(tick)
  }
  function seek(t) {
    setPlay(false)
    time = t
    show()
  }
  function select() {
    const key = location.hash.slice(1)
    mode = Object.hasOwn(tracks, key) ? key : 'corners'
    $('focus').checked = mode !== 'sweep'
    for (const k of Object.keys(tracks)) on($(k), mode === k)
    $('keys').replaceChildren(
      ...keyTimes[mode].map(([label, t]) => {
        const b = document.createElement('button')
        b.textContent = label
        b.onclick = () => seek(t)
        return b
      }),
    )
    $('hint').textContent = mode === 'torso' ? '肩线与飘带' : '脸缘对照线'
    seek(stops[mode])
  }
  $('play').onclick = () => setPlay(!playing)
  $('time').oninput = () => seek(+$('time').value / 100)
  $('speed').onclick = () => {
    speed = speed === 1 ? 0.25 : speed * 2
    $('speed').textContent = speed + '×'
  }
  $('focus').onchange = $('trace').onchange = show
  for (const k of Object.keys(tracks))
    $(k).onclick = () => {
      if (k !== mode) location.hash = k
    }
  window.onhashchange = select
  select()
}
start().catch((error) => ($('notes').textContent = error.message))
