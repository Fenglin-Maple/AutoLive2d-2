import { createRenderer } from './renderer.js'
import { whorlRig } from './whorl-study.js'
import { bowPose, bowStops } from './bow-study.js'
import { bakeGravity } from './gravity-study.js'
import { crestCamera, crestGuide, paintCrestGuide } from './crest-study.js'
const el = (id) => document.getElementById(id)
const press = (e, on) => e.setAttribute('aria-pressed', String(on))
const keys = ['crestLift', 'crestCurl', 'crestSpring']
const shots = ['crest', 'head', 'solo']
async function start() {
  const panels = [el('old'), el('next')]
  const buffer = Object.assign(document.createElement('canvas'), { width: 1500, height: 1080 })
  for (const c of panels) c.width = buffer.width
  const renderer = await createRenderer(buffer)
  const baseline = whorlRig('H'),
    rig = whorlRig('I'),
    dynamic = bakeGravity()
  let time = 0,
    shot = 'crest',
    speed = 0.5,
    request = null,
    last
  const buttons = bowStops.map(([name, t]) => {
    const b = document.createElement('button')
    b.textContent = name
    b.onclick = () => {
      pause()
      el('motion').checked = false
      time = t
      update()
    }
    el('keys').append(b)
    return b
  })
  const pose = () => (el('motion').checked ? dynamic(time) : bowPose(time))
  function draw() {
    const p = pose(),
      o = crestCamera(p, shot, buffer.width, buffer.height)
    for (const [i, canvas] of panels.entries()) {
      const solo = i && shot === 'solo'
      renderer.paint(p, i ? rig : baseline, { origin: o, only: solo ? 'crest' : null })
      const c = canvas.getContext('2d')
      c.clearRect(0, 0, canvas.width, canvas.height)
      c.drawImage(buffer, 0, 0)
      if (i && el('showArc').checked && !el('hide').checked) paintCrestGuide(c, crestGuide(p, rig), o)
    }
    el('time').value = Math.min(799, Math.round(time * 100))
    el('clock').value = time.toFixed(2) + ' / 8.00 s'
    buttons.forEach((b, i) => press(b, !el('motion').checked && Math.abs(time - bowStops[i][1]) < 0.006))
  }
  function pause() {
    if (request !== null) cancelAnimationFrame(request)
    request = null
    el('play').textContent = '播放'
  }
  function tick(t) {
    time = (time + Math.max(0, t - last) * 0.001 * speed) % 8
    last = t
    draw()
    request = requestAnimationFrame(tick)
  }
  function play() {
    el('play').textContent = '暂停'
    last = performance.now()
    request = requestAnimationFrame(tick)
  }
  function update() {
    keys.forEach((k) => {
      rig[k] = Number(el(k).value) / 100
      el(k + 'Value').value = el(k).value + '%'
    })
    shots.forEach((k) => press(el(k), k === shot))
    el('player').classList.toggle('solo', shot === 'solo')
    const hidden = el('hide').checked
    rig.groups = hidden ? { crest: { hidden: true, shapes: {} } } : {}
    el('save').disabled = el('showArc').disabled = hidden
    el('notes').textContent = hidden
      ? '右栏已移开呆毛，可检查发旋底图。'
      : el('showArc').checked
        ? '橙点为固定发根，蓝点随弧顶和发梢移动。标记不会写入透明图。'
        : shot === 'solo'
          ? '右栏只显示独立发束，棋盘格表示透明区域。'
          : el('motion').checked
            ? '点击播放，观察转头急停时发梢比弧顶更晚回落。姿势按钮可切换到定格。'
            : '当前为定格对照。勾选「动态回摆」查看惯性。'
    el('next').nextElementSibling.firstElementChild.textContent = hidden
      ? 'I · 隐藏呆毛'
      : shot === 'solo'
        ? 'I · 透明单层'
        : 'I · 独立呆毛'
    draw()
  }
  el('play').onclick = () => (request === null ? play() : pause())
  el('speed').onclick = () => {
    speed = speed === 1 ? 0.25 : 2 * speed
    el('speed').textContent = speed + '×'
  }
  el('time').oninput = () => {
    pause()
    time = Number(el('time').value) / 100
    draw()
  }
  for (const name of shots)
    el(name).onclick = () => {
      shot = name
      if (name === 'solo') el('hide').checked = false
      update()
    }
  for (const name of [...keys, 'showArc', 'hide'])
    el(name).oninput = () => {
      if (el('hide').checked && shot === 'solo') shot = 'crest'
      update()
    }
  el('motion').onchange = () => {
    pause()
    time = 0
    update()
    if (el('motion').checked) play()
  }
  el('reset').onclick = () => {
    keys.forEach((k) => (el(k).value = el(k).defaultValue))
    el('showArc').checked = el('hide').checked = false
    update()
  }
  el('save').onclick = () => {
    pause()
    const p = pose(),
      out = Object.assign(document.createElement('canvas'), { width: buffer.width, height: buffer.height })
    renderer.paint(p, rig, { origin: crestCamera(p, 'crest', out.width, out.height), only: 'crest' })
    out.getContext('2d').drawImage(buffer, 0, 0)
    out.toBlob((blob) => {
      if (!blob) return
      const link = document.createElement('a')
      link.href = URL.createObjectURL(blob)
      link.download = 'LinF-crest-' + time.toFixed(2) + 's.png'
      link.click()
      setTimeout(() => URL.revokeObjectURL(link.href), 3000)
    })
  }
  new ResizeObserver(([e]) => {
    const { width, height } = e.contentRect
    if (!width || !height) return
    const w = Math.round(buffer.height * Math.min(2, width / height))
    if (w === buffer.width && panels[0].width === w) return
    for (const c of [buffer, ...panels]) c.width = w
    draw()
  }).observe(panels[0])
  function select() {
    const id = location.hash.slice(1),
      stop = bowStops.find(([, , name]) => name === id)
    pause()
    el('motion').checked = !stop
    time = stop?.[1] ?? 0
    shot = id === 'solo' ? 'solo' : id === 'head' ? 'head' : 'crest'
    el('hide').checked = false
    update()
    if (id === 'motion') play()
  }
  window.onhashchange = select
  select()
}
start().catch((e) => (el('notes').textContent = e.message))
