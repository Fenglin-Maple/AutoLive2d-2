import { jawGuide } from './jaw-guide.js'
import * as previous from './v10/rig.js'
import * as current from './v11/rig.js'
import { createRenderer as older } from './v10/renderer.js'
import { createRenderer } from './v11/renderer.js'
import { bakeProfile } from './v11/dialogue.js'
import { bakeSideSpeech, lightPose, lampAt, portraitStops as checks } from './v11/studio-light.js'

const $ = (id) => document.getElementById(id)
const pressed = (element, on) => element.setAttribute('aria-pressed', String(on))
const versions = [previous, current],
  rig = versions.map((v) => v.newRig())
const samples = { profile: bakeProfile(), speech: bakeSideSpeech(), light: lightPose }
const startAt = { profile: 1.94, speech: 0.89, light: 3 }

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

async function start() {
  const panels = [$('old'), $('next')]
  const buffers = panels.map(() =>
    Object.assign(document.createElement('canvas'), { width: 1000, height: 934 }),
  )
  const painters = await Promise.all([older(buffers[0]), createRenderer(buffers[1])])
  const controls = {
    profile: ['颏底回收', 'chinReturn'],
    speech: ['侧脸透视', 'faceDepth'],
    light: ['面部受光', 'faceLight'],
  }
  let mode,
    time = 0,
    speed = 0.5,
    active = false,
    request,
    last
  function render() {
    const p = samples[mode](time),
      trace = $('trace').checked
    const profile = mode === 'profile',
      focus = $('focus').checked
    const scale = focus ? (profile ? 1.73 : 1.64) : 0.95
    const origin = {
      scale,
      x: 500 - p.x * scale * 51,
      y: 467 - scale * ((focus ? (profile ? 601 : 554) : 474) + p.y * 78),
    }
    const guide = trace && profile && Math.abs(p.x) === 1 && p.y === -1 ? jawGuide(p.x) : null
    const guideHead = guide ? previous.frame(p, rig[0]).head : null
    const paths = trace ? versions.map((v, j) => contours(v, j, p)) : null
    const light = mode === 'light' ? lampAt(time) : {}
    const hide = $('hide').checked
    for (const [j, canvas] of panels.entries()) {
      const settings = { ...rig[j], ...light }
      if (hide) settings.groups = { chin: { hidden: true }, shadow: { hidden: true } }
      painters[j].paint(p, settings, { origin, debugPass: j && $('normal').checked ? 3 : 0 })
      const c = canvas.getContext('2d')
      c.clearRect(0, 0, 1000, 934)
      c.drawImage(buffers[j], 0, 0)
      if (paths) {
        c.save()
        c.translate(origin.x, origin.y)
        c.scale(scale, scale)
        line(c, paths[j], !j)
        if (j) line(c, paths[0], true)
        if (guide) {
          const h = guideHead
          c.fillStyle = '#fa3f47'
          for (let i = 0; i < guide.length; i += 3) {
            c.beginPath()
            c.arc(...h.world(...guide[i]), 2.1, 0, Math.PI * 2)
            c.fill()
          }
        }
        c.restore()
      }
    }
    $('clock').value = time.toFixed(2) + ' / 8.00 s'
    $('time').value = Math.min(799, Math.round(time * 100))
    for (const [i, b] of Array.from($('keys').children).entries())
      pressed(b, Math.abs(time - checks[mode][i][1]) < 0.006)
    $('value').value = $('gain').value + '%'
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
  function select() {
    const key = location.hash.slice(1)
    mode = Object.hasOwn(samples, key) ? key : 'profile'
    for (const k in samples) pressed($(k), mode === k)
    $('focus').checked = true
    $('hide').checked = $('normal').checked = $('trace').checked = false
    $('keys').replaceChildren(
      ...checks[mode].map(([label, t]) => {
        const b = document.createElement('button')
        b.textContent = label
        b.onclick = () => seek(t)
        return b
      }),
    )
    const [label, param] = controls[mode]
    $('label').textContent = label
    $('gain').value = Math.round(100 * rig[1][param])
    $('gain').setAttribute('aria-label', label)
    $('notes').textContent =
      mode === 'profile'
        ? '勾选「下颌对照线」后，橙色虚线为 V10，蓝色实线为 V11。左上和右上的红点为手绘参考，右上为镜像。'
        : mode === 'speech'
          ? '观察远侧内眼角、鼻梁和两边嘴角。调节侧脸透视只影响右图。'
          : '同一侧脸依次接受左右来光。可切换右图的面部法线，查看眼窝、鼻梁和脸颊的曲面。'
    seek(startAt[mode])
  }
  $('play').onclick = () => play(!active)
  $('time').oninput = () => seek(Number($('time').value) / 100)
  $('speed').onclick = () => {
    speed = speed === 1 ? 0.25 : 2 * speed
    $('speed').textContent = speed + '×'
  }
  for (const id of ['focus', 'trace', 'hide', 'normal']) $(id).onchange = render
  $('gain').oninput = () => {
    rig[1][controls[mode][1]] = Number($('gain').value) / 100
    render()
  }
  $('reset').onclick = () => {
    rig[1] = current.newRig()
    $('gain').value = 100
    $('trace').checked = $('hide').checked = $('normal').checked = false
    render()
  }
  for (const k of Object.keys(samples))
    $(k).onclick = () => {
      if (mode !== k) location.hash = k
    }
  window.onhashchange = select
  select()
}
start().catch((e) => ($('notes').textContent = e.message))
