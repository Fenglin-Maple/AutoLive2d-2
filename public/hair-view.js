import { newRig as previousRig } from './v12/rig.js'
import { createRenderer as previousRenderer } from './v12/renderer.js'
import { newRig } from './rig.js'
import { createRenderer } from './renderer.js'
import { hairCues, hairTracks, hairCamera, lightSweep } from './hair-study.js'

const $ = (id) => document.getElementById(id)
async function start() {
  const [old, current] = await Promise.all([previousRenderer($('old')), createRenderer($('next'))])
  const tracks = hairTracks(),
    original = previousRig(),
    rig = newRig()
  let mode,
    keys,
    time,
    speed = 0.5,
    last,
    request = null
  function render() {
    const p = tracks[mode](time),
      origin = hairCamera(mode, p, $('focus').checked, 1000, 934)
    const light = mode === 'glow' ? lightSweep(time) : {}
    old.paint(p, { ...original, ...light }, { origin })
    current.paint(p, { ...rig, ...light }, { origin, showOverlap: $('mask').checked })
    $('clock').value = time.toFixed(2) + ' / 8.00 s'
    $('time').value = Math.min(799, Math.round(time * 100))
    keys.forEach((key, i) =>
      key.setAttribute('aria-pressed', String(Math.abs(time - hairCues[mode][i][1]) < 0.006)),
    )
  }
  function tick(now) {
    time = (time + Math.max(0, now - last) * 0.001 * speed) % 8
    last = now
    render()
    request = requestAnimationFrame(tick)
  }
  function pause() {
    if (request !== null) cancelAnimationFrame(request)
    request = null
    $('play').textContent = '播放'
  }
  function seek(t) {
    pause()
    time = t
    render()
  }
  $('play').onclick = () => {
    if (request !== null) return pause()
    $('play').textContent = '暂停'
    last = performance.now()
    request = requestAnimationFrame(tick)
  }
  $('time').oninput = () => seek(Number($('time').value) / 100)
  $('speed').onclick = () => {
    speed = speed === 1 ? 0.25 : speed * 2
    $('speed').textContent = speed + '×'
  }
  function adjust() {
    rig[mode === 'motion' ? 'pinContact' : 'lockVolume'] = Number($('gain').value) / 100
    rig.hairGlints = $('glints').checked
    rig.lockOverlap = Number($('weave').checked)
    $('value').value = $('gain').value + '%'
    $('mask').disabled = !rig.lockOverlap || mode === 'motion'
    if ($('mask').disabled) $('mask').checked = false
    $('notes').textContent = $('mask').checked
      ? '粉色标出后层转到前面的区域。转到左侧或右侧，观察额角与中央交叉点。'
      : {
          turn: '光源固定，暂停发丝摆动。观察两束交叉发尖和额角的前后关系。下排只调整右图。',
          glow: '头姿固定，光源由左向右移动。关闭动态发丝高光，可以看清原画保留的亮色笔触。',
          motion: '急停时观察发尾与水手领之间的滑动。勾选局部特写，查看领结两侧和衣服上的投影。',
        }[mode]
    render()
  }
  function select() {
    const key = location.hash.slice(1)
    mode = Object.hasOwn(tracks, key) ? key : 'turn'
    for (const k in tracks) $(k).setAttribute('aria-pressed', String(mode === k))
    keys = hairCues[mode].map(([label, t]) => {
      const key = document.createElement('button')
      key.textContent = label
      key.onclick = () => seek(t)
      return key
    })
    $('keys').replaceChildren(...keys)
    $('field').textContent = mode === 'motion' ? '绕领让位' : '发束厚度'
    $('gain').value = Math.round(100 * (mode === 'motion' ? rig.pinContact : rig.lockVolume))
    $('focus').checked = mode !== 'motion'
    $('mask').checked = false
    pause()
    time = mode === 'motion' ? 2.35 : mode === 'glow' ? 1 : 1.25
    adjust()
  }
  for (const id of ['focus', 'mask', 'gain', 'weave', 'glints']) $(id).oninput = adjust
  $('reset').onclick = () => {
    Object.assign(rig, newRig())
    $('gain').value = 100
    $('weave').checked = $('glints').checked = true
    $('mask').checked = false
    adjust()
  }
  for (const k in tracks)
    $(k).onclick = () => {
      location.hash = k
    }
  window.onhashchange = select
  select()
}
start().catch((e) => ($('notes').textContent = e.message))
