import * as v7 from './v7/rig.js'
import * as v8 from './v8/rig.js'
import { createRenderer as previous } from './v7/renderer.js'
import { createRenderer } from './v8/renderer.js'
import { bakeHair, stops } from './v8/sway.js'
import { bakeSweep } from './v8/motion.js'
import { drapeStudies } from './v8/drapefit.js'
const $ = (id) => document.getElementById(id)
const select = (el, value) => el.setAttribute('aria-pressed', String(value))
const note = (text) => ($('notes').textContent = text)
let tab = 'acting',
  idx = 1,
  request = 0
async function study() {
  const n = ++request,
    r = drapeStudies[idx]
  for (const [i, b] of Array.from($('choices').children).entries()) select(b, i === idx)
  const img = new Image()
  img.src = '/guides/drape/' + r.id + '.webp'
  await img.decode()
  if (request !== n || tab !== 'study') return
  const c = $('clay').getContext('2d')
  c.setTransform(2, 0, 0, 2, 0, 0)
  c.drawImage(img, 0, 0, 800, 450)
  if ($('overlay').checked) {
    c.lineWidth = 1.9
    c.lineCap = 'round'
    for (const {
      locks: [l, right],
      ends: [yl, yr],
      pin: [x, y],
      eyes,
    } of r.frames) {
      const line = (color, a, b, d, e) => {
        c.strokeStyle = color
        c.beginPath()
        c.moveTo(a, b)
        c.lineTo(d, e)
        c.stroke()
      }
      line('#cf2a8a', ...eyes)
      line('#ef7627', l, y, right, y)
      line('#ef7627', x, y - 6, x, y + 6)
      for (const a of [l, right]) line('#ef7627', a, y - 4, a, y + 4)
      line('#1577e2', l - 16, yl, l + 16, yl)
      line('#1577e2', right - 16, yr, right + 16, yr)
    }
  }
  const value = (k, unit) =>
    r.measured.map((v) => (v[k] * (k === 'tilt' ? 180 / Math.PI : 100)).toFixed(1) + unit).join(' / ')
  $('stat').innerHTML =
    '眼线角度<strong>' +
    value('tilt', '°') +
    '</strong>主发束间距<strong>' +
    value('width', '%') +
    '</strong>右发尾与左发尾高度差<strong>' +
    value('delta', '%') +
    '</strong><p>数值依次对应左图和右图。分母为头顶至胸针的距离。高度差为正表示右侧更低。</p>'
  note(
    (r.holdout ? '复核组，未用于估计参数。' : '用于估计静态下垂位置。') +
      '白模提供投影参考，摆动速度和阻尼通过动态测试调整。',
  )
}
for (const [i, row] of drapeStudies.entries()) {
  const b = document.createElement('button')
  b.textContent = row.label
  b.onclick = () => {
    idx = i
    study().catch((e) => note(e.message))
  }
  $('choices').append(b)
}
$('overlay').onchange = () => study().catch((e) => note(e.message))
const markerSets = [
  ['#2579d9', 'left', 'right', 0.5, 0.89],
  ['#ae51ba', 'trailingL', 'trailingR', 0.34, 0.85],
  ['#008976', 'backL', 'backR', 0.47, 0.747],
]
async function start() {
  const screens = [$('old'), $('next')]
  const buffers = screens.map(() => document.createElement('canvas'))
  const engines = await Promise.all([previous(buffers[0]), createRenderer(buffers[1])])
  const params = [v7.newRig(), v8.newRig()]
  const motion = { acting: bakeHair(), sweep: bakeSweep() }
  const marks = {
    acting: stops,
    sweep: [
      ['左上', 1.81],
      ['左下', 2.61],
      ['右下', 3.74],
      ['低头', 4.81],
      ['抬头', 5.88],
    ],
  }
  const keys = [v7, v8].map((v) =>
    markerSets.flatMap(([color, l, r, u, y]) =>
      [l, r].map((id, i) => [color, v.parts.find((part) => part.id === id), i ? 1 - u : u, y]),
    ),
  )
  const frames = new Map()
  function traces(time) {
    const i = ((time % 240) + 240) % 240
    const key = tab + i
    if (!frames.has(key)) {
      const pose = motion[tab](i / 30)
      frames.set(
        key,
        [v7, v8].map((v, j) => {
          const f = v.frame(pose, params[j])
          return keys[j].map(([, part, u, y]) => f(part)(u, y))
        }),
      )
    }
    return frames.get(key)
  }
  function trace(c, origin, j) {
    const { x, y, scale } = origin
    const frame = Math.floor(t * 30),
      path = Array.from({ length: 11 }, (_, k) => traces(frame - 10 + k)[j])
    c.save()
    c.translate(x, y)
    c.scale(scale, scale)
    c.lineCap = 'round'
    for (const [i, [color]] of keys[j].entries()) {
      for (let k = 1; k <= 10; k++) {
        c.globalAlpha = k * 0.088
        c.strokeStyle = color
        c.lineWidth = 4 / scale
        c.beginPath()
        c.moveTo(...path[k - 1][i])
        c.lineTo(...path[k][i])
        c.stroke()
      }
      c.globalAlpha = 1
      c.fillStyle = color
      c.strokeStyle = 'white'
      c.lineWidth = 2.7 / scale
      c.beginPath()
      c.arc(...path[10][i], 7.7 / scale, 0, Math.PI * 2)
      c.fill()
      c.stroke()
    }
    c.restore()
  }
  const play = $('play'),
    time = $('time'),
    speeds = [0.5, 0.25, 1]
  let speed = 0,
    t = 1.99,
    running = false,
    raf = 0,
    last = 0
  function draw() {
    if (tab === 'study') return
    const pose = motion[tab](t),
      tight = $('focus').checked
    const width = screens[0].width,
      scale = tight ? Math.min(1.16, width / 1060) : Math.min(0.639, width / 1110)
    const origin = { x: width / 2, y: 467 - (tight ? 998 : 685) * scale, scale }
    for (const [i, r] of engines.entries()) {
      r.paint(pose, params[i], { origin })
      const c = screens[i].getContext('2d')
      c.clearRect(0, 0, width, 934)
      c.drawImage(buffers[i], 0, 0)
      if ($('trace').checked) trace(c, origin, i)
    }
    $('series').hidden = !$('trace').checked
    $('clock').textContent = t.toFixed(2) + ' / 8.00 s'
    time.value = Math.round(t * 100)
    for (const [i, key] of Array.from($('keys').children).entries())
      select(key, Math.abs(t - marks[tab][i][1]) < 0.02)
  }
  function pause() {
    running = false
    cancelAnimationFrame(raf)
    play.textContent = '播放'
  }
  function advance(now) {
    if (!running) return
    t = (t + speeds[speed] * Math.min(0.09, Math.max(0, now - last) * 0.001)) % 8
    last = now
    draw()
    raf = requestAnimationFrame(advance)
  }
  function choose(mode) {
    pause()
    tab = mode
    for (const key of ['acting', 'sweep', 'study']) select($(key), key === mode)
    $('player').hidden = mode === 'study'
    $('guide').hidden = mode !== 'study'
    if (mode === 'study') {
      study().catch((e) => note(e.message))
      return
    }
    $('keys').replaceChildren()
    for (const [name, at] of marks[mode]) {
      const b = document.createElement('button')
      b.textContent = name
      b.onclick = () => {
        pause()
        t = at
        draw()
      }
      $('keys').append(b)
    }
    t = mode === 'acting' ? 1.99 : 2.61
    note('左侧 V7，右侧 V8。两版使用相同的头身动作。可拖动进度条，或按空格暂停。')
    draw()
  }
  for (const id of ['acting', 'sweep', 'study']) $(id).onclick = () => choose(id)
  play.onclick = () => {
    if (running) return pause()
    running = true
    last = performance.now()
    play.textContent = '暂停'
    raf = requestAnimationFrame(advance)
  }
  $('speed').onclick = () => {
    speed = (speed + 1) % speeds.length
    $('speed').textContent = speeds[speed] + '×'
  }
  time.oninput = () => {
    pause()
    t = time.value / 100
    draw()
  }
  $('trace').onchange = $('focus').onchange = draw
  document.onkeydown = (e) => {
    if (e.code === 'Space' && tab !== 'study' && !['INPUT', 'BUTTON'].includes(e.target.tagName)) {
      e.preventDefault()
      play.click()
    }
  }
  const resize = () => {
    if (!screens[0].clientHeight) return
    const width = Math.round((934 * screens[0].clientWidth) / screens[0].clientHeight)
    for (const c of [...screens, ...buffers]) {
      c.width = width
      c.height = 934
    }
    draw()
  }
  new ResizeObserver(resize).observe(screens[0])
  resize()
  choose(location.hash === '#study' ? 'study' : 'acting')
}
start().catch((e) => note(e.message))
