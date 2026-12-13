import { newRig as previousRig } from './v11/rig.js'
import { createRenderer as previousRenderer } from './v11/renderer.js'
import { newRig } from './v12/rig.js'
import { createRenderer } from './v12/renderer.js'
import { bakeLift, liftStops } from './v12/lift.js'

const $ = (id) => document.getElementById(id)
async function start() {
  const [old, current] = await Promise.all([previousRenderer($('old')), createRenderer($('next'))])
  const sample = bakeLift(),
    original = previousRig(),
    rig = newRig()
  let time = liftStops[0][1],
    speed = 0.5,
    last,
    request = null
  const keys = liftStops.map(([label, t]) => {
    const key = document.createElement('button')
    key.textContent = label
    key.onclick = () => seek(t)
    $('keys').append(key)
    return key
  })
  function render() {
    const p = sample(time),
      focus = $('focus').checked,
      scale = focus ? 2.87 : 1.73
    const origin = {
      scale,
      x: 500 - scale * p.x * (focus ? 15 : 47),
      y: 467 - scale * ((focus ? 726 : 604) + 65 * p.y),
    }
    old.paint(p, original, { origin })
    current.paint(p, rig, { origin, showNeckMask: $('mask').checked })
    $('clock').value = time.toFixed(2) + ' / 8.00 s'
    $('time').value = Math.min(799, Math.round(time * 100))
    keys.forEach((key, i) =>
      key.setAttribute('aria-pressed', String(Math.abs(time - liftStops[i][1]) < 0.006)),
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
    rig.frontSoftness = Number($('gain').value) / 100
    $('value').value = $('gain').value + '%'
    rig.v11Features = $('v11Features').checked
    rig.faceShadows = $('faceShadows').checked
    $('notes').textContent = $('mask').checked
      ? '粉色标出右图的柔化范围。正仰柔化只调节正面附近的过渡，左右转到最上方时沿用 B 方案。'
      : '下排设置只影响右图，不会修改工作室绑定。想保留透视、淡化明暗，可以单独关掉「脸部阴影」。'
    render()
  }
  for (const id of ['focus', 'mask', 'gain', 'v11Features', 'faceShadows']) $(id).oninput = adjust
  $('reset').onclick = () => {
    $('gain').value = 100
    $('v11Features').checked = $('faceShadows').checked = true
    $('mask').checked = $('focus').checked = false
    adjust()
  }
  adjust()
}
start().catch((e) => ($('notes').textContent = e.message))
