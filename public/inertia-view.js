import { createRenderer } from './renderer.js'
import { whorlRig } from './whorl-study.js'
import { bakeInertia, inertiaStops, inertiaCamera, drawInertia } from './inertia-study.js'

const el = (id) => document.getElementById(id)
const press = (node, v) => node.setAttribute('aria-pressed', String(v))
const shots = ['head', 'close', 'L', 'R', 'body']
const sliders = ['bangSwing', 'fineSwing', 'earSwing']
async function start() {
  const panels = [el('old'), el('next')]
  const source = Object.assign(document.createElement('canvas'), { width: 1080, height: 1080 })
  const renderer = await createRenderer(source)
  const rigs = ['J', 'K'].map(whorlRig)
  const track = bakeInertia()
  let shot = 'head',
    time = 0,
    id = null,
    speed = 1,
    last
  const keys = inertiaStops.map(([label, t]) => {
    const b = document.createElement('button')
    b.textContent = label
    b.onclick = () => seek(t)
    el('keys').append(b)
    return b
  })
  function draw() {
    const p = track(time)
    const origin = inertiaCamera(p, shot, source.width, source.height)
    panels.forEach((canvas, n) => {
      renderer.paint(p, rigs[n], { origin })
      const ctx = canvas.getContext('2d')
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      ctx.drawImage(source, 0, 0)
      if (el('points').checked) drawInertia(ctx, p, rigs[n], origin)
    })
    el('time').value = Math.min(799, Math.round(time * 100))
    el('clock').value = time.toFixed(2) + ' / 8.00 s'
    keys.forEach((b, i) => press(b, Math.abs(inertiaStops[i][1] - time) < 0.006))
  }
  function pause() {
    if (id !== null) cancelAnimationFrame(id)
    id = null
    el('play').textContent = '播放'
  }
  function seek(t) {
    pause()
    time = t
    draw()
  }
  function play() {
    function tick(now) {
      time = (time + Math.max(0, now - last) * speed * 0.001) % 8
      last = now
      draw()
      id = requestAnimationFrame(tick)
    }
    last = performance.now()
    el('play').textContent = '暂停'
    id = requestAnimationFrame(tick)
  }
  function update() {
    for (const key of sliders) {
      rigs[1][key] = Number(el(key).value) / 100
      el(key + 'Value').value = el(key).value + '%'
    }
    shots.forEach((k) => press(el(k), shot === k))
    el('notes').textContent = el('points').checked
      ? '橙点是 J 在同一帧的位置，蓝点是 K 的位置。连线越长，发梢相对 J 移得越远。'
      : '左栏固定 J，滑杆只调右栏。切到「刘海」，依次点「急转」「急停」「回弹」，观察主束和细丝谁先收住。'
    draw()
  }
  el('play').onclick = () => (id === null ? play() : pause())
  el('time').oninput = () => seek(Number(el('time').value) / 100)
  el('speed').onclick = () => {
    speed = speed === 0.25 ? 1 : speed / 2
    el('speed').textContent = speed + '×'
  }
  for (const k of shots)
    el(k).onclick = () => {
      shot = k
      update()
    }
  for (const k of [...sliders, 'points']) el(k).oninput = update
  el('reset').onclick = () => {
    sliders.forEach((k) => (el(k).value = 100))
    el('points').checked = false
    update()
  }
  el('save').onclick = () => {
    pause()
    const { width: w, height: h } = source,
      out = Object.assign(document.createElement('canvas'), { width: w * 2, height: h + 62 })
    const ctx = out.getContext('2d')
    ctx.fillStyle = '#eaf3ff'
    ctx.fillRect(0, 0, out.width, out.height)
    panels.forEach((panel, i) => {
      ctx.drawImage(panel, i * w, 62)
      ctx.fillStyle = i ? '#325fe8' : '#536986'
      ctx.fillRect(i * w, 0, w, 62)
      ctx.fillStyle = '#fff'
      ctx.font = '600 23px Microsoft YaHei, sans-serif'
      const label = i
        ? 'K   ' + sliders.map((k) => el(k).labels[0].textContent + ' ' + el(k).value + '%').join('    ')
        : 'J   呆毛与鬓发'
      ctx.fillText(label, i * w + 22, 41, Math.max(1, w - 170))
      ctx.fillText(time.toFixed(2) + ' s', i * w + w - 131, 41)
    })
    out.toBlob((blob) => {
      if (!blob) return
      const a = document.createElement('a')
      a.href = URL.createObjectURL(blob)
      a.download = 'LinF-inertia-' + time.toFixed(2) + 's.png'
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 3000)
    })
  }
  new ResizeObserver(([entry]) => {
    const { width, height } = entry.contentRect
    if (!width || !height) return
    const w = Math.round(source.height * Math.min(2, width / height))
    if (w === source.width) return
    for (const c of [source, ...panels]) c.width = w
    draw()
  }).observe(panels[0])

  function select() {
    const key = location.hash.slice(1)
    const stop = inertiaStops.find((q) => q[2] === key)
    pause()
    time = stop?.[1] ?? 0
    shot = stop ? 'close' : 'head'
    update()
    if (!stop) play()
  }
  window.onhashchange = select
  select()
}
start().catch((e) => (el('notes').textContent = e.message))
