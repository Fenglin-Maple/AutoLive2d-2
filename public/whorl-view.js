import { createRenderer } from './renderer.js'
import { whorlStops, whorlPose, whorlCamera, whorlRig, partingPoints, drawParting } from './whorl-study.js'
const $ = (id) => document.getElementById(id),
  press = (el, on) => el.setAttribute('aria-pressed', String(on))
async function start() {
  const panels = [$('old'), $('next')]
  // Draw each pass into the same WebGL canvas, then snapshot it immediately.
  // Both panels share the full textures, shadow target and shader program.
  const { width, height } = panels[0]
  const buffer = Object.assign(document.createElement('canvas'), { width, height })
  const renderer = await createRenderer(buffer)
  let shot = 'close',
    speed = 0.5,
    request = null,
    last,
    t = 1.16
  const keys = whorlStops.map(([label, time]) => {
    const btn = document.createElement('button')
    btn.textContent = label
    btn.onclick = () => seek(time)
    $('keys').append(btn)
    return btn
  })
  const left = whorlRig('D'),
    right = whorlRig('E')
  function draw() {
    const p = whorlPose(t),
      o = whorlCamera(p, shot, width, height)
    for (const [i, rig] of [left, right].entries()) {
      renderer.paint(p, rig, { origin: o })
      const c = panels[i].getContext('2d')
      c.clearRect(0, 0, c.canvas.width, c.canvas.height)
      c.drawImage(buffer, 0, 0)
      if ($('trace').checked) drawParting(c, partingPoints(p, rig), o, !i)
    }
    $('time').value = Math.min(799, Math.round(t * 100))
    $('clock').value = t.toFixed(2) + ' / 8.00 s'
    keys.forEach((b, i) => press(b, Math.abs(t - whorlStops[i][1]) < 0.006))
  }
  function pause() {
    if (request !== null) cancelAnimationFrame(request)
    request = null
    $('play').textContent = '播放'
  }
  function tick(now) {
    t = (t + speed * Math.max(0, now - last) * 0.001) % 8
    last = now
    draw()
    request = requestAnimationFrame(tick)
  }
  function seek(time) {
    pause()
    t = time
    draw()
  }
  $('play').onclick = () => {
    if (request !== null) return pause()
    $('play').textContent = '暂停'
    last = performance.now()
    request = requestAnimationFrame(tick)
  }
  $('speed').onclick = () => {
    speed = speed === 1 ? 0.25 : speed * 2
    $('speed').textContent = speed + '×'
  }
  $('time').oninput = () => seek(Number($('time').value) / 100)
  function update() {
    $('player').classList.toggle('close', shot === 'close')
    for (const id of ['close', 'head', 'body']) press($(id), id === shot)
    right.partingDepth = Number($('gain').value) / 100
    $('value').value = $('gain').value + '%'
    right.partingLight = $('ridge').checked
    $('ridge').disabled = $('shade').checked || !right.partingDepth
    left.relight = right.relight = $('shade').checked ? 0 : 0.68
    $('notes').textContent = $('trace').checked
      ? '方点在头顶，圆点在额前。橙色为 D，蓝色为 E。留意转头时两点的前后错位。'
      : '左右共用同一头姿与光源。右侧纵深调到 0% 即可还原 D，不影响工作室和 OBS。'
    draw()
  }
  for (const id of ['close', 'head', 'body'])
    $(id).onclick = () => {
      shot = id
      update()
    }
  for (const id of ['trace', 'shade', 'gain', 'ridge']) $(id).oninput = update
  $('reset').onclick = () => {
    $('gain').value = 100
    $('ridge').checked = true
    $('trace').checked = $('shade').checked = false
    update()
  }
  $('save').onclick = () => {
    pause()
    const out = document.createElement('canvas'),
      w = panels[0].width,
      h = panels[0].height
    out.width = w * 2
    out.height = h + 68
    const c = out.getContext('2d')
    c.fillStyle = '#eaf3ff'
    c.fillRect(0, 0, out.width, out.height)
    panels.forEach((p, i) => {
      c.fillStyle = i ? '#365de3' : '#586e8c'
      c.fillRect(i * w, 0, w, 68)
      c.drawImage(p, i * w, 68)
      c.fillStyle = '#fff'
      c.font = '600 26px "Microsoft YaHei",sans-serif'
      c.fillText(i ? 'E  发旋纵深   ' + $('gain').value + '%' : 'D  原版', i * w + 24, 44)
      c.fillText(t.toFixed(2) + ' s', i * w + w - 130, 44)
    })
    out.toBlob((blob) => {
      if (!blob) return
      const link = document.createElement('a')
      link.href = URL.createObjectURL(blob)
      link.download = 'LinF-whorl-' + t.toFixed(2) + 's.png'
      link.click()
      setTimeout(() => URL.revokeObjectURL(link.href), 3000)
    })
  }
  function select() {
    const id = location.hash.slice(1)
    t = (whorlStops.find(([, , key]) => key === id) ?? whorlStops[1])[1]
    pause()
    update()
  }
  window.onhashchange = select
  select()
}
start().catch((e) => ($('notes').textContent = e.message))
