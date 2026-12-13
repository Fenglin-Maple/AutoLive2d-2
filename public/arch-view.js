import { createRenderer } from './renderer.js'
import { whorlRig } from './whorl-study.js'
import { archPose, archCamera, archStops } from './arch-study.js'
import { bakeGravity } from './gravity-study.js'
const el = (id) => document.getElementById(id)
const press = (node, v) => node.setAttribute('aria-pressed', String(v))
const sliders = ['crestStand', 'templeGuard'],
  shots = ['crest', 'head', 'L', 'R']
async function start() {
  const panels = [el('old'), el('next')],
    source = Object.assign(document.createElement('canvas'), { width: 1080, height: 1080 })
  const renderer = await createRenderer(source),
    rigs = ['I', 'J'].map(whorlRig)
  const motion = bakeGravity()
  let time = 0.94,
    shot = 'crest',
    id = null,
    speed = 0.5,
    last
  const keys = archStops.map(([name, t]) => {
    const btn = document.createElement('button')
    btn.textContent = name
    btn.onclick = () => {
      pause()
      el('motion').checked = false
      time = t
      update()
    }
    el('keys').append(btn)
    return btn
  })
  function draw() {
    const active = el('motion').checked,
      p = (active ? motion : archPose)(time)
    const solo = el('solo').checked
    const origin = archCamera(p, shot, source.width, source.height, solo)
    for (const [i, c] of panels.entries()) {
      renderer.paint(p, rigs[i], {
        origin,
        only: solo ? 'wing' + shot : null,
        frontOnly: solo,
        showOverlap: el('mask').checked,
      })
      const ctx = c.getContext('2d')
      ctx.clearRect(0, 0, c.width, c.height)
      ctx.drawImage(source, 0, 0)
    }
    el('time').value = Math.min(799, Math.round(time * 100))
    el('clock').value = time.toFixed(2) + ' / 8.00 s'
    keys.forEach((b, i) => press(b, !active && Math.abs(archStops[i][1] - time) < 0.006))
  }
  function pause() {
    if (id !== null) cancelAnimationFrame(id)
    id = null
    el('play').textContent = '播放'
  }
  function tick(now) {
    time = (time + Math.max(0, now - last) * speed * 0.001) % 8
    last = now
    draw()
    id = requestAnimationFrame(tick)
  }
  function play() {
    last = performance.now()
    el('play').textContent = '暂停'
    id = requestAnimationFrame(tick)
  }
  function update() {
    const side = shot === 'L' || shot === 'R'
    el('solo').disabled = !side
    if (!side) el('solo').checked = false
    el('player').classList.toggle('solo', el('solo').checked)
    for (const key of sliders) {
      rigs[1][key] = Number(el(key).value) / 100
      el(key + 'Value').value = el(key).value + '%'
    }
    shots.forEach((k) => press(el(k), k === shot))
    el('notes').textContent = el('mask').checked
      ? '粉色标出被底束遮挡的区域。其他刘海和发梢仍会交叠。'
      : el('solo').checked
        ? '两栏都只显示外侧发束。棋盘格表示透明区域，注意内侧描线。'
        : side
          ? '选择左转和右转，比较眼尾上方的线条。可勾选「只看外束」检查透明度。'
          : '左栏固定 I，右栏调节 J。切换低头和左右斜低头检查发根，切到两鬓检查线条。'
    draw()
  }
  el('play').onclick = () => (id === null ? play() : pause())
  el('speed').onclick = () => {
    speed = speed === 1 ? 0.25 : speed * 2
    el('speed').textContent = speed + '×'
  }
  el('time').oninput = () => {
    pause()
    time = Number(el('time').value) / 100
    draw()
  }
  for (const key of shots)
    el(key).onclick = () => {
      shot = key
      update()
    }
  for (const key of [...sliders, 'solo', 'mask']) el(key).oninput = update
  el('motion').onchange = () => {
    pause()
    time = el('motion').checked ? 0 : 0.94
    update()
    if (el('motion').checked) play()
  }
  el('reset').onclick = () => {
    sliders.forEach((k) => (el(k).value = 100))
    el('mask').checked = el('solo').checked = false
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
        ? 'J   低头起翘 ' + el('crestStand').value + '%    鬓发遮挡修正 ' + el('templeGuard').value + '%'
        : 'I   独立呆毛'
      ctx.fillText(label, i * w + 22, 41)
      ctx.fillText(time.toFixed(2) + ' s', i * w + w - 131, 41)
    })
    out.toBlob((blob) => {
      if (!blob) return
      const a = document.createElement('a')
      a.href = URL.createObjectURL(blob)
      a.download = 'LinF-arch-' + time.toFixed(2) + 's.png'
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
    pause()
    const key = location.hash.slice(1)
    const stop = archStops.find((q) => q[2] === key) ?? archStops[1]
    shot =
      key === 'left'
        ? 'L'
        : key === 'right'
          ? 'R'
          : key === 'motion' || key === 'rollLeft' || key === 'rollRight'
            ? 'head'
            : 'crest'
    el('motion').checked = key === 'motion'
    time = key === 'motion' ? 0 : stop[1]
    update()
    if (el('motion').checked) play()
  }
  window.onhashchange = select
  select()
}
start().catch((e) => (el('notes').textContent = e.message))
