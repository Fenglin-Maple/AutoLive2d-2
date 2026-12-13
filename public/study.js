import { createRenderer } from './v5/renderer.js'
import { createRenderer as previous } from './v4/renderer.js'
import { newRig, parts, rest } from './v5/rig.js'
import { parts as oldParts, newRig as oldRig } from './v4/rig.js'
import { bakeSweep } from './v5/motion.js'
import { clusters, thumbnail } from './v5/clusters.js'
const one = (q) => document.querySelector(q)
const msg = one('#msg'),
  buttons = one('nav'),
  pick = one('.pick'),
  clock = one('#clock')
const play = one('#play'),
  seek = one('#seek'),
  rate = one('#rate'),
  only = one('#hair')
const [left, right] = document.querySelectorAll('figure canvas')
const presets = [
  ['左转', -1, 0],
  ['左下', -1, 1],
  ['正面', 0, 0],
  ['右下', 1, 1],
  ['右转', 1, 0],
  ['抬头', 0, -1],
]
async function begin() {
  const [v4, v5] = await Promise.all([previous(left), createRenderer(right)])
  const trace = bakeSweep(),
    speeds = [0.5, 0.25, 1]
  const hidden = new Set()
  let speed = 0,
    t = 2.6,
    playing = false,
    tick = 0,
    last = 0,
    fixed = -1
  let a, b
  function rigs() {
    a = oldRig()
    b = newRig()
    for (const [params, model] of [
      [a, oldParts],
      [b, parts],
    ]) {
      for (const p of model)
        if ((only.checked && p.group !== '前发') || (params === b && hidden.has(p.id)))
          params.groups[p.id] = { hidden: true, shapes: {} }
    }
    for (const [i, btn] of Array.from(buttons.children).entries())
      btn.setAttribute('aria-pressed', !hidden.has(clusters[i][1][0]))
    msg.textContent = 'V5 已显示 ' + (16 - hidden.size) + ' / 16 层前发　·　使用内置绑定，操作仅影响本页'
  }
  function draw() {
    const pose = fixed < 0 ? trace(t) : { ...rest(), x: presets[fixed][1], y: presets[fixed][2] }
    const origin = only.checked ? { x: 490, y: 74, scale: 1.03 } : { x: 490, y: 32, scale: 0.982 }
    v4.paint(pose, a, { origin })
    v5.paint(pose, b, { origin })
    clock.textContent = fixed < 0 ? t.toFixed(2) + ' s' : presets[fixed][0]
    seek.value = Math.round(100 * t)
    for (const [i, btn] of Array.from(pick.children).entries()) btn.setAttribute('aria-pressed', fixed === i)
  }
  function advance(now) {
    if (!playing) return
    t = (t + Math.max(0, Math.min(0.1, (now - last) / 1000)) * speeds[speed]) % 8
    last = now
    draw()
    tick = requestAnimationFrame(advance)
  }
  function pause() {
    cancelAnimationFrame(tick)
    playing = false
    play.textContent = '播放转头'
  }
  play.onclick = () => {
    if (playing) {
      pause()
      return
    }
    fixed = -1
    playing = true
    play.textContent = '暂停'
    last = performance.now()
    tick = requestAnimationFrame(advance)
  }
  seek.oninput = () => {
    pause()
    fixed = -1
    t = Number(seek.value) * 0.01
    draw()
  }
  rate.onclick = () => {
    speed = (speed + 1) % speeds.length
    rate.textContent = speeds[speed] + '×'
  }
  only.onchange = () => {
    rigs()
    draw()
  }
  one('#reset').onclick = () => {
    hidden.clear()
    only.checked = false
    rigs()
    draw()
  }
  for (const [i, [label]] of presets.entries()) {
    const button = document.createElement('button')
    button.textContent = label
    button.onclick = () => {
      pause()
      fixed = i
      draw()
    }
    pick.append(button)
  }
  const w = right.width,
    h = right.height
  right.width = 320
  right.height = 195
  for (const [i, [label, ids]] of clusters.entries()) {
    const button = document.createElement('button'),
      icon = document.createElement('canvas')
    icon.width = right.width
    icon.height = right.height
    thumbnail(right, v5, icon, i)
    button.append(icon, label)
    button.title = parts
      .filter((p) => ids.includes(p.id))
      .map((p) => p.name)
      .join('、')
    button.onclick = () => {
      const show = hidden.has(ids[0])
      for (const id of ids)
        if (show) hidden.delete(id)
        else hidden.add(id)
      rigs()
      draw()
    }
    buttons.append(button)
  }
  right.width = w
  right.height = h
  document.addEventListener('keydown', (e) => {
    if (e.code === 'Space' && !['BUTTON', 'INPUT'].includes(e.target.tagName)) {
      e.preventDefault()
      play.click()
    }
  })
  rigs()
  draw()
}
begin().catch((e) => (msg.textContent = e.message))
