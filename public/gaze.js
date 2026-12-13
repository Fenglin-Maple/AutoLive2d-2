import { createRenderer } from './v6/renderer.js'
import { createRenderer as previous } from './v5/renderer.js'
import { parts, newRig } from './v6/rig.js'
import { newRig as previousRig, parts as oldParts } from './v5/rig.js'
import { bakeActing, bakeSweep } from './v6/motion.js'
import { studies, orbitFit } from './v6/orbitfit.js'
const $ = (id) => document.getElementById(id)
const press = (e, on) => e.setAttribute('aria-pressed', String(on))
const setStatus = (s) => ($('notes').textContent = s)
const pages = ['acting', 'sweep', 'study']
let tab = 'acting',
  row = 4,
  request = 0
const note = [
  '首批侧转幅度偏小。这组用于轻转时的眼宽关系。',
  '实际仰角较小，只取眼裂和虹膜宽度。生成的左右顺序与提示词相反。',
  '右边的头饰与原画不一致，只取左图的眼部比例。',
  '右图露出额头及眉弓，可分辨发丝遮挡与眼窝自身的形状。',
  '取右图没有刘海遮挡的两眼。将左图与右图比较，可以看到远眼与内眼角的遮挡。',
  '左图用于测量。右图可观察低头时发束遮住眼睑的位置。',
  '未参与拟合。测量左图，右图的远眼遮挡较多，仅作视觉参考。',
  '两侧都接近正面。右图用于估计笑眼弧度和开口高宽比。',
  '两图侧转幅度稍有差异，只取右图笑眼与嘴部的局部比例。',
]
const pct = (x) => (100 * x).toFixed(1) + '%'
async function study() {
  const mark = ++request,
    s = studies[row]
  for (const [i, b] of Array.from($('choices').children).entries()) press(b, i === row)
  const img = new Image()
  img.src = '/guides/orbits/' + s.id + '.webp'
  await img.decode()
  if (request !== mark || tab !== 'study') return
  const c = $('clay').getContext('2d')
  c.drawImage(img, 0, 0)
  c.lineWidth = 4.5
  c.lineCap = 'round'
  c.shadowColor = '#10163877'
  c.shadowBlur = 4
  function stroke(col, x, y, r, b) {
    c.beginPath()
    c.strokeStyle = col
    c.moveTo(x, y)
    c.lineTo(r, b)
    c.stroke()
  }
  if ($('overlay').checked) {
    if (s.far) {
      for (const [l, r, y, i, j] of [s.far, s.near]) {
        stroke('#ff8139', l, y - 8, r, y - 8)
        stroke('#0084e2', i, y + 8, j, y + 8)
        for (const x of [l, r]) stroke('#ff8139', x, y - 14, x, y - 3)
      }
      c.beginPath()
      c.strokeStyle = '#d52a8a'
      c.arc(...s.nose, 7, 0, Math.PI * 2)
      c.stroke()
    } else {
      for (const [x, y, a, b, r, t] of s.lids) {
        c.beginPath()
        c.strokeStyle = '#ff8139'
        c.moveTo(x, y)
        c.quadraticCurveTo(a, 2 * b - 0.5 * (y + t), r, t)
        c.stroke()
      }
      const [x, r, y, b] = s.mouth
      c.strokeStyle = '#0084e2'
      c.strokeRect(x, y, r - x, b - y)
    }
  }
  const text = s.far
    ? '远侧 / 近侧眼裂宽度<strong>' +
      pct(s.opening) +
      '</strong>远侧 / 近侧虹膜宽度<strong>' +
      pct(s.iris) +
      '</strong>按曲线估算 ' +
      pct(s.opening ** orbitFit.exponent)
    : '闭眼弧高 / 眼宽<strong>' +
      pct(s.arch) +
      '</strong>笑口高度 / 宽度<strong>' +
      pct(s.aspect) +
      '</strong>'
  $('stat').innerHTML = text + '<p>' + note[row] + '</p>'
  setStatus('Flow 生成的近似视角。橙、蓝横线为便于辨认分别上下错开 8 像素。数值按原图标注计算。')
}
for (const [i, s] of studies.entries()) {
  const b = document.createElement('button')
  b.textContent = s.label
  b.onclick = () => {
    row = i
    study()
  }
  $('choices').append(b)
}
$('overlay').onchange = study
async function start() {
  const [v5, v6] = await Promise.all([previous($('old')), createRenderer($('next'))])
  const traces = { acting: bakeActing(), sweep: bakeSweep() }
  const moments = {
    acting: [
      ['转眸', 0.67],
      ['挑眉', 1.43],
      ['眨眼', 2.88],
      ['仰视', 4.16],
      ['笑眼', 6.24],
    ],
    sweep: [
      ['左上', 1.81],
      ['左下', 2.61],
      ['右下', 3.74],
      ['低头', 4.81],
      ['抬头', 5.88],
    ],
  }
  const rates = [0.5, 0.25, 1]
  const config = [previousRig(), newRig()]
  const timeline = $('time'),
    play = $('play')
  let speed = 0,
    t = 4.16,
    running = false,
    raf,
    last
  let width = 1000
  function paint() {
    if (tab === 'study') return
    const pose = traces[tab](t)
    const zoom = $('focus').checked
    const scale = zoom ? Math.min(2.26, width / 491) : Math.min(1.028, width / 956)
    const origin = zoom
      ? { x: width * 0.5 - scale * pose.x * (117 - 14 * pose.y), y: 467 - scale * (547 + 93 * pose.y), scale }
      : { x: width * 0.5, y: 34, scale }
    v5.paint(pose, config[0], { origin })
    v6.paint(pose, config[1], { origin })
    $('clock').textContent = t.toFixed(2) + ' / 8.00 s'
    timeline.value = Math.round(t * 100)
    for (const [i, b] of Array.from($('keys').children).entries())
      press(b, Math.abs(t - moments[tab][i][1]) < 0.02)
  }
  const pause = () => {
    running = false
    cancelAnimationFrame(raf)
    play.textContent = '播放'
  }
  function tick(now) {
    if (!running) return
    t = (t + rates[speed] * Math.min(0.09, Math.max(0, now - last) * 0.001)) % 8
    last = now
    paint()
    raf = requestAnimationFrame(tick)
  }
  play.onclick = () => {
    if (running) return pause()
    running = true
    last = performance.now()
    play.textContent = '暂停'
    raf = requestAnimationFrame(tick)
  }
  function change(key) {
    pause()
    tab = key
    for (const p of pages) press($(p), p === key)
    $('player').hidden = key === 'study'
    $('guide').hidden = key !== 'study'
    if (key === 'study') {
      study().catch((e) => setStatus(e.message))
      return
    }
    $('keys').replaceChildren()
    for (const [label, time] of moments[tab]) {
      const button = document.createElement('button')
      button.textContent = label
      button.onclick = () => {
        pause()
        t = time
        paint()
      }
      $('keys').append(button)
    }
    t = key === 'acting' ? 4.16 : 2.61
    setStatus('两版使用同一帧的输入与镜头。拖动进度条或按空格暂停，操作不影响工作室与 OBS。')
    paint()
  }
  for (const key of pages) $(key).onclick = () => change(key)
  $('focus').onchange = paint
  $('hide').onchange = () => {
    for (const [i, model] of [oldParts, parts].entries()) {
      const groups = (config[i].groups = {})
      if ($('hide').checked)
        for (const p of model) if (p.group === '前发') groups[p.id] = { hidden: true, shapes: {} }
    }
    paint()
  }
  $('speed').onclick = () => {
    speed = (speed + 1) % rates.length
    $('speed').textContent = rates[speed] + '×'
  }
  timeline.oninput = () => {
    pause()
    t = Number(timeline.value) / 100
    paint()
  }
  document.onkeydown = (e) => {
    if (e.code === 'Space' && tab !== 'study' && !['INPUT', 'BUTTON'].includes(e.target.tagName)) {
      e.preventDefault()
      play.click()
    }
  }
  const resize = new ResizeObserver(() => {
    const canvas = $('old')
    if (!canvas.clientHeight) return
    const w = Math.round((canvas.clientWidth / canvas.clientHeight) * 934)
    if (w === width) return
    width = w
    canvas.width = $('next').width = width
    paint()
  })
  resize.observe($('old'))
  change(location.hash === '#study' ? 'study' : 'acting')
}
start().catch((e) => setStatus(e.message))
