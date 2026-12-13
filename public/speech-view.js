import * as old from './v6/rig.js'
import * as next from './v7/rig.js'
import { createRenderer as createOld } from './v6/renderer.js'
import { createRenderer } from './v7/renderer.js'
import { vowels } from './v7/motion.js'
import { bakeSpeech, stops } from './v7/speech.js'
import { speechStudies, speechFit } from './v7/speechfit.js'

const $ = (id) => document.getElementById(id)
const press = (node, on) => node.setAttribute('aria-pressed', String(on))
const status = (text) => ($('notes').textContent = text)
let tab = 'acting',
  selected = 2,
  token = 0
const tabs = ['acting', 'static', 'study']
async function guide() {
  const id = ++token
  const pair = speechStudies[selected]
  for (const [i, b] of Array.from($('choices').children).entries()) press(b, i === selected)
  const image = new Image()
  image.src = '/guides/speech/' + pair.id + '.webp'
  await image.decode()
  if (id !== token || tab !== 'study') return
  const ctx = $('clay').getContext('2d')
  ctx.drawImage(image, 0, 0)
  ctx.lineWidth = 3
  ctx.shadowBlur = 5
  ctx.shadowColor = '#18275465'
  const circle = (point, color) => {
    ctx.beginPath()
    ctx.arc(...point, 7, 0, 2 * Math.PI)
    ctx.strokeStyle = color
    ctx.stroke()
  }
  if ($('overlay').checked) {
    for (const {
      nose,
      chin,
      box: [l, t, r, b],
    } of [pair.left, pair.right]) {
      circle(nose, '#f23d89')
      ctx.strokeStyle = '#ff863a'
      ctx.strokeRect(l, t, r - l, b - t)
      ctx.strokeStyle = '#1699fe'
      ctx.beginPath()
      ctx.moveTo(chin[0] - 28, chin[1])
      ctx.lineTo(chin[0] + 28, chin[1])
      ctx.stroke()
      circle(chin, '#1699fe')
    }
  }
  const round = pair.kind === 'round'
  const data = pair.values
  const ratio = (n) => (n * 100).toFixed(1) + '%'
  const model = round ? speechFit.roundWidth : pair.kind === 'grin' ? speechFit.grinDrop : speechFit.drop
  $('stat').innerHTML = round
    ? '圆唇宽度 / 展唇宽度<strong>' +
      ratio(data.ratio) +
      '</strong>圆唇高宽比<strong>' +
      ratio(data.aspect) +
      '</strong>参考宽度比 ' +
      ratio(model)
    : '开口高度<strong>' +
      data.gap +
      ' px</strong>下巴下移<strong>' +
      data.drop +
      ' px</strong>比例 ' +
      ratio(data.drop / data.gap) +
      ' · 估算 ' +
      (model * data.gap).toFixed(1) +
      ' px'
  $('stat').innerHTML +=
    '<p>' +
    (pair.holdout ? '独立复核，未参与拟合。' : '用于估计动作幅度。') +
    (round ? '左图展唇，右图圆唇。' : '左右两图按鼻尖对齐后测量下巴的纵向位移。') +
    '</p>'
  status('Flow 生成的双联白模。数值来自 1600 × 900 图像上的手工标注，实际头姿和缩放存在偏差。')
}
for (const [i, p] of speechStudies.entries()) {
  const b = document.createElement('button')
  b.textContent = p.label
  b.onclick = () => {
    selected = i
    guide().catch((e) => status(e.message))
  }
  $('choices').append(b)
}
$('overlay').onchange = () => guide().catch((e) => status(e.message))
async function start() {
  const sources = [document.createElement('canvas'), document.createElement('canvas')]
  const targets = [$('old'), $('next')]
  const engines = await Promise.all([createOld(sources[0]), createRenderer(sources[1])])
  const rigs = [old.newRig(), next.newRig()]
  const faces = [old, next].map((m) => m.parts.find((p) => p.id === 'face'))
  const nose = old.parts.find((p) => p.id === 'nose')
  const run = bakeSpeech()
  const play = $('play'),
    time = $('time'),
    speeds = [0.5, 0.25, 1]
  let t = 1.1,
    vowel = 1,
    speed = 0,
    raf = 0,
    last = 0,
    playing = false
  function paint() {
    if (tab === 'study') return
    const manual = tab === 'static'
    const pose = manual
      ? {
          ...next.rest(),
          ...vowels[vowel][1],
          x: $('yaw').value / 100,
          y: $('pitch').value / 100,
          press: $('seal').value / 100,
        }
      : run(t)
    const width = targets[0].width
    const [x, y] = old.frame(pose, rigs[0])(nose)(0.5, 0.5)
    const tight = $('focus').checked
    const scale = tight ? Math.min(3.7, width / 296) : Math.min(1.42, width / 658)
    const origin = tight
      ? { x: width * 0.5 - scale * 0.88 * x, y: 467 - scale * (y + 67), scale }
      : { x: width * 0.5 - scale * 0.43 * x, y: 467 - scale * (y - 107), scale }
    for (const [i, engine] of engines.entries()) {
      const scene = engine.paint(pose, rigs[i], { origin })
      const c = targets[i].getContext('2d')
      c.clearRect(0, 0, width, 934)
      c.drawImage(sources[i], 0, 0)
      if ($('trace').checked) {
        const [px, py] = scene.point(faces[i], 0.5, 1)
        c.beginPath()
        c.moveTo(px - 48, py)
        c.lineTo(px + 48, py)
        c.strokeStyle = '#1b77e3'
        c.lineWidth = 3
        c.stroke()
        c.beginPath()
        c.arc(px, py, 8, 0, Math.PI * 2)
        c.fillStyle = 'white'
        c.fill()
        c.stroke()
      }
    }
    for (const [i, key] of Array.from($('keys').children).entries())
      press(key, manual ? vowel === i : Math.abs(stops[i][1] - t) < 0.02)
    time.value = Math.round(t * 100)
    $('clock').textContent = t.toFixed(2) + ' / 8.00 s'
  }
  function pause() {
    playing = false
    cancelAnimationFrame(raf)
    play.textContent = '播放'
  }
  function advance(now) {
    if (!playing) return
    t = (t + Math.max(0, Math.min(0.1, (now - last) / 1000)) * speeds[speed]) % 8
    last = now
    paint()
    raf = requestAnimationFrame(advance)
  }
  function choose(mode) {
    pause()
    tab = mode
    for (const id of tabs) press($(id), tab === id)
    $('guide').hidden = tab !== 'study'
    $('player').hidden = tab === 'study'
    if (tab === 'study') {
      guide().catch((e) => status(e.message))
      return
    }
    const manual = tab === 'static'
    $('manual').hidden = !manual
    $('transport').hidden = manual
    $('keys').replaceChildren()
    for (const [i, [name, value]] of (manual ? vowels : stops).entries()) {
      const b = document.createElement('button')
      b.textContent = name
      b.onclick = () => {
        pause()
        if (manual) {
          vowel = i
          $('seal').value = 0
        } else t = value
        paint()
      }
      $('keys').append(b)
    }
    status(
      manual
        ? '选择元音后拖动角度或闭唇力度。V6 没有独立的闭唇控制，下颌开度在两边保持相同输入。'
        : '两版共享同一组头姿和发音参数。连续发音为无声演示，蓝点标记下颌轮廓上的中点。',
    )
    paint()
  }
  for (const id of tabs) $(id).onclick = () => choose(id)
  play.onclick = () => {
    if (playing) return pause()
    playing = true
    play.textContent = '暂停'
    last = performance.now()
    raf = requestAnimationFrame(advance)
  }
  $('speed').onclick = () => {
    speed = (speed + 1) % 3
    $('speed').textContent = speeds[speed] + '×'
  }
  for (const id of ['yaw', 'pitch', 'seal', 'focus', 'trace']) $(id).oninput = paint
  time.oninput = () => {
    pause()
    t = time.value / 100
    paint()
  }
  document.onkeydown = (e) => {
    if (e.code === 'Space' && tab === 'acting' && !['BUTTON', 'INPUT'].includes(e.target.tagName)) {
      e.preventDefault()
      play.click()
    }
  }
  const resize = () => {
    if (!targets[0].clientHeight) return
    const w = Math.round((934 * targets[0].clientWidth) / targets[0].clientHeight)
    for (const c of [...targets, ...sources]) {
      c.width = w
      c.height = 934
    }
    paint()
  }
  new ResizeObserver(resize).observe(targets[0])
  resize()
  choose(location.hash === '#study' ? 'study' : location.hash === '#static' ? 'static' : 'acting')
}
start().catch((e) => status(e.message))
