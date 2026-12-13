import { createRenderer } from './renderer.js'
import { whorlRig } from './whorl-study.js'
import { bowPose, bowStops, bowCamera } from './bow-study.js'
import { bakeGravity, templeReading, markTemple } from './gravity-study.js'

const el = (id) => document.getElementById(id)
const gravity = document.body.dataset.pair === 'gravity'
const controls = gravity ? ['templeFill', 'orbitSupport', 'sideGravity'] : ['bowGap', 'rootLay', 'farEye']
const defaultStop = gravity ? bowStops[6] : bowStops[2]
const shots = ['root', 'head', 'eye']
const press = (node, on) => node.setAttribute('aria-pressed', String(on))
async function start() {
  const outputs = [el('old'), el('next')]
  const source = document.createElement('canvas')
  source.width = source.height = 1080
  const renderer = await createRenderer(source)
  const rigs = (gravity ? ['G', 'H'] : ['F', 'G']).map(whorlRig)
  let motion
  let time = defaultStop[1],
    shot = 'head',
    speed = 0.5,
    id = null,
    last
  const buttons = bowStops.map(([name, t]) => {
    const b = document.createElement('button')
    b.textContent = name
    b.onclick = () => {
      if (gravity) el('motion').checked = false
      pause()
      time = t
      update()
    }
    el('keys').append(b)
    return b
  })
  function draw() {
    const dynamic = gravity && el('motion').checked
    const measured = gravity && el('measure').checked
    const pose = dynamic ? (motion ??= bakeGravity())(time) : bowPose(time)
    pose.l = pose.r = Number(el('lid').value)
    const origin = bowCamera(pose, shot, source.width, source.height)
    if (gravity && shot === 'root') {
      origin.x = source.width / 2 - origin.scale * 191 * pose.x
      origin.y = source.height / 2 - origin.scale * (317 + 105 * pose.y)
    }
    const gaps = []
    for (const [index, canvas] of outputs.entries()) {
      renderer.paint(pose, rigs[index], { origin, hideFront: el('bare').checked })
      const ctx = canvas.getContext('2d')
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      ctx.drawImage(source, 0, 0)
      if (measured && Math.abs(pose.x) > 0.12) {
        const reading = templeReading(pose, rigs[index])
        gaps.push(reading.gap.toFixed(2))
        markTemple(ctx, reading, origin, !index)
      }
    }
    if (measured)
      el('notes').textContent = gaps.length
        ? '远眼外缘到脸缘（模型单位）　G ' +
          gaps[0] +
          '　→　H ' +
          gaps[1] +
          '　按眼白网格固定点测量，标记会透过头发。'
        : '正中姿势不区分远近眼。选择左下或右下查看测量线。'
    el('clock').value = time.toFixed(2) + ' / 8.00 s'
    el('time').value = Math.min(799, Math.round(time * 100))
    buttons.forEach((b, i) => press(b, !dynamic && Math.abs(bowStops[i][1] - time) < 0.006))
  }
  function update() {
    for (const key of controls) {
      rigs[1][key] = Number(el(key).value) / 100
      el(key + 'Value').value = el(key).value + '%'
    }
    shots.forEach((key) => press(el(key), key === shot))
    el('notes').textContent = gravity
      ? el('motion').checked
        ? '重力回放 · 各栏共用同一段低头、转向和急停。点姿势按钮回到定格对照。'
        : '从右斜下播放到右下，观察太阳穴。勾选「重力回放」观看急停与回摆。三项归零还原 G。'
      : el('bare').checked
        ? '只隐藏前发和发饰，保持脸缘位置。切换眼睑，观察远眼轮廓和睫毛收笔。'
        : shot === 'root'
          ? '观察靠近镜头一侧的发根与后发上缘。发根后贴只在斜低头时生效。'
          : '左栏固定 F，右栏调节 G。三个滑杆归零可还原 F。此页不写入工作室绑定。'
    draw()
  }
  function pause() {
    if (id !== null) cancelAnimationFrame(id)
    el('play').textContent = '播放'
    id = null
  }
  function tick(now) {
    time = (time + Math.max(0, now - last) * 0.001 * speed) % 8
    last = now
    draw()
    id = requestAnimationFrame(tick)
  }
  function seek(t) {
    pause()
    time = t
    draw()
  }
  function select() {
    const key = location.hash.slice(1)
    const stop = bowStops.find(([, , name]) => name === key) ?? defaultStop
    if (gravity) el('motion').checked = key === 'motion'
    pause()
    time = gravity && key === 'motion' ? 0 : stop[1]
    update()
    if (gravity && key === 'motion') el('play').click()
  }
  el('play').onclick = () => {
    if (id !== null) return pause()
    el('play').textContent = '暂停'
    last = performance.now()
    id = requestAnimationFrame(tick)
  }
  el('speed').onclick = () => {
    speed = speed === 1 ? 0.25 : speed * 2
    el('speed').textContent = speed + '×'
  }
  el('time').oninput = () => seek(Number(el('time').value) / 100)
  shots.forEach(
    (key) =>
      (el(key).onclick = () => {
        shot = key
        update()
      }),
  )
  for (const k of [...controls, 'lid', 'bare']) el(k).oninput = update
  if (gravity) {
    el('motion').onchange = () => {
      pause()
      time = el('motion').checked ? 0 : defaultStop[1]
      update()
      if (el('motion').checked) el('play').click()
    }
    el('measure').onchange = update
  }
  el('reset').onclick = () => {
    if (gravity) el('measure').checked = false
    for (const k of controls) el(k).value = 100
    el('bare').checked = false
    el('lid').value = '1'
    update()
  }
  el('save').onclick = () => {
    pause()
    const out = document.createElement('canvas'),
      w = source.width,
      h = source.height
    out.width = w * 2
    out.height = h + 60
    const c = out.getContext('2d')
    c.fillStyle = '#edf4ff'
    c.fillRect(0, 0, out.width, out.height)
    outputs.forEach((canvas, i) => {
      c.drawImage(canvas, i * w, 60)
      c.fillStyle = i ? '#315ae9' : '#536984'
      c.fillRect(i * w, 0, w, 60)
      c.fillStyle = '#fff'
      c.font = '600 23px Microsoft YaHei, sans-serif'
      c.fillText(
        gravity
          ? i
            ? 'H    底发 ' +
              el('templeFill').value +
              '%    透视 ' +
              el('orbitSupport').value +
              '%    重力 ' +
              el('sideGravity').value +
              '%'
            : 'G  俯视修形'
          : i
            ? 'G    间隙 ' +
              el('bowGap').value +
              '%    后贴 ' +
              el('rootLay').value +
              '%    远眼 ' +
              el('farEye').value +
              '%'
            : 'F   立体鬓发',
        i * w + 20,
        39,
      )
      c.fillText(time.toFixed(2) + ' s', i * w + w - 120, 39)
    })
    out.toBlob((blob) => {
      if (!blob) return
      const a = document.createElement('a')
      a.href = URL.createObjectURL(blob)
      a.download = (gravity ? 'LinF-gravity-' : 'LinF-bow-') + time.toFixed(2) + 's.png'
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 3000)
    })
  }
  new ResizeObserver(([e]) => {
    const { width, height } = e.contentRect
    if (!width || !height) return
    const w = Math.round(1080 * Math.min(width / height, 2))
    if (w === source.width) return
    for (const c of [source, ...outputs]) c.width = w
    draw()
  }).observe(outputs[0])
  window.onhashchange = select
  select()
}
start().catch((e) => (el('notes').textContent = e.message))
