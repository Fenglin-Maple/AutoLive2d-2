import * as previous from './v9/rig.js'
import * as current from './v10/rig.js'
import { createRenderer as older } from './v9/renderer.js'
import { createRenderer } from './v10/renderer.js'
import { bakeDialogue, bakeProfile, checks } from './v10/dialogue.js'
import { expressionState } from './v10/expression.js'
import { bakeSweep } from './v10/motion.js'

const $ = (id) => document.getElementById(id)
const pressed = (element, on) => element.setAttribute('aria-pressed', String(on))
const versions = [previous, current],
  rig = versions.map((v) => v.newRig())
const samples = { profile: bakeProfile(), dialogue: bakeDialogue(), sweep: bakeSweep() }
const startAt = { profile: 1.94, dialogue: 3.53, sweep: 5.88 }

function contours(v, j, pose) {
  const model = v.frame(pose, rig[j])
  const face = model(v.parts.find((q) => q.id === 'face'))
  const bank = (u) => Array.from({ length: 43 }, (_, k) => face(u, (38 + k) / 80))
  return bank(0).concat(bank(1).reverse())
}
function line(c, p, old) {
  c.lineWidth = 2.8
  c.strokeStyle = old ? '#ca6425' : '#144bd6'
  c.setLineDash(old ? [7, 7] : [])
  c.beginPath()
  for (const point of p) c.lineTo(...point)
  c.stroke()
}

// Plot normalized drive signals, not screen coordinates. A moving cursor
// can scrub the baked motion without advancing the dynamics a second time.
function curveBackground() {
  const layer = document.createElement('canvas')
  layer.width = 1800
  layer.height = 120
  const c = layer.getContext('2d')
  c.fillStyle = '#dce5f5'
  c.lineWidth = 2
  for (let x = 225; x < 1800; x += 225) c.fillRect(x, 0, 1, 120)
  const values = Array.from({ length: 481 }, (_, k) => {
    const p = samples.dialogue(k / 60)
    const a = expressionState(p, rig[1])
    return [p.mouth * (1 - p.press), a.accent, a.lift, a.warmth]
  })
  c.lineWidth = 3.6
  const palette = ['#294fca', '#d18416', '#067f80', '#cc4082']
  for (const [i, color] of palette.entries()) {
    c.strokeStyle = color
    c.beginPath()
    for (const [k, row] of values.entries()) c.lineTo((k * 1800) / 480, 111 - 101 * row[i])
    c.stroke()
  }
  return layer
}
async function start() {
  const panels = [$('old'), $('next')]
  const buffers = panels.map(() =>
    Object.assign(document.createElement('canvas'), { width: 1000, height: 934 }),
  )
  const painters = await Promise.all([older(buffers[0]), createRenderer(buffers[1])])
  const graph = $('lines'),
    curves = curveBackground(),
    plot = graph.getContext('2d')
  let mode,
    time = 0,
    speed = 0.5,
    active = false,
    request,
    last
  function render() {
    const p = samples[mode](time)
    const speaking = mode === 'dialogue',
      trace = $('trace').checked
    const scale = $('focus').checked ? (speaking ? 1.76 : 1.32) : 0.84
    const center = $('focus').checked ? (speaking ? 545 : 502) : 492
    const origin = { x: 500 - 50 * p.x * scale, y: 467 - scale * (center + 70 * p.y), scale }
    const paths = trace && !speaking ? versions.map((v, j) => contours(v, j, p)) : null
    for (const [j, canvas] of panels.entries()) {
      painters[j].paint(p, rig[j], { origin })
      const c = canvas.getContext('2d')
      c.clearRect(0, 0, 1000, 934)
      c.drawImage(buffers[j], 0, 0)
      if (paths) {
        c.save()
        c.translate(origin.x, origin.y)
        c.scale(scale, scale)
        line(c, paths[j], !j)
        if (j) line(c, paths[0], true)
        c.restore()
      }
    }
    if (speaking && trace) {
      plot.clearRect(0, 0, 1800, 120)
      plot.drawImage(curves, 0, 0)
      plot.fillStyle = '#102f63'
      plot.fillRect(time * 225 - 2, 0, 4, 120)
    }
    $('clock').value = time.toFixed(2) + ' / 8.00 s'
    $('time').value = Math.min(799, Math.round(time * 100))
    for (const [i, b] of Array.from($('keys').children).entries())
      pressed(b, Math.abs(time - checks[mode][i][1]) < 0.006)
  }
  function play(next) {
    active = next
    cancelAnimationFrame(request)
    $('play').textContent = next ? '暂停' : '播放'
    if (active) {
      last = performance.now()
      request = requestAnimationFrame(tick)
    }
  }
  function tick(now) {
    if (!active) return
    time = (time + Math.max(0, now - last) * speed * 0.001) % 8
    last = now
    render()
    request = requestAnimationFrame(tick)
  }
  function seek(t) {
    play(false)
    time = t
    render()
  }
  function describe() {
    const speaking = mode === 'dialogue',
      trace = $('trace').checked
    $('chart').hidden = !(trace && speaking)
    $('hint').textContent = speaking ? '表情曲线' : '下颌对照线'
    $('notes').textContent = speaking
      ? trace
        ? '曲线表示 V10 的相对驱动强度。拖动曲线可逐帧查看开口、提腮与红晕的时差。'
        : '两版共用口型、眼睛开合与视线。选「侧笑」看嘴角与同侧下眼睑，选「收笑」看余韵。'
      : trace
        ? '右图叠放两版下颌轮廓。橙色虚线为 V9，蓝色实线为 V10，包含被鬓发遮挡的部分。'
        : '选「左上」或「右上」看下巴与颈部的转折。关闭局部特写，比较耳后发层的弧度。'
  }
  function select() {
    const key = location.hash.slice(1)
    mode = Object.hasOwn(samples, key) ? key : 'profile'
    for (const k in samples) pressed($(k), k === mode)
    $('focus').checked = mode !== 'sweep'
    $('trace').checked = mode === 'dialogue'
    $('keys').replaceChildren(
      ...checks[mode].map(([name, t]) => {
        const b = document.createElement('button')
        b.textContent = name
        b.onclick = () => seek(t)
        return b
      }),
    )
    describe()
    seek(startAt[mode])
  }
  const scrub = (e) => {
    const box = graph.getBoundingClientRect()
    seek(Math.max(0, Math.min(7.99, ((e.clientX - box.left) / box.width) * 8)))
  }
  graph.onpointerdown = (e) => {
    graph.setPointerCapture(e.pointerId)
    scrub(e)
  }
  graph.onpointermove = (e) => {
    if (graph.hasPointerCapture(e.pointerId)) scrub(e)
  }
  $('play').onclick = () => play(!active)
  $('time').oninput = () => seek(Number($('time').value) / 100)
  $('speed').onclick = () => {
    speed = speed === 1 ? 0.25 : speed * 2
    $('speed').textContent = speed + '×'
  }
  $('focus').onchange = render
  $('trace').onchange = () => {
    describe()
    render()
  }
  for (const k in samples)
    $(k).onclick = () => {
      if (mode !== k) location.hash = k
    }
  window.onhashchange = select
  select()
}
start().catch((e) => ($('notes').textContent = e.message))
