import { createRenderer } from './renderer.js'
import { whorlStops, whorlPose, whorlCamera, whorlRig, partingPoints, drawParting } from './whorl-study.js'
import { lockStops, lockPose, lockCamera, lockBanks, drawLocks } from './sidelock-study.js'
import { bakeHair } from './sway.js'
const side = document.body.dataset.pair === 'sidelock'
const stops = side ? lockStops : whorlStops
const $ = (id) => document.getElementById(id),
  press = (el, on) => el.setAttribute('aria-pressed', String(on))
async function start() {
  const panels = [$('old'), $('next')]
  // Draw each pass into the same WebGL canvas, then snapshot it immediately.
  // Both panels share the full textures, shadow target and shader program.
  let { width, height } = panels[0]
  const buffer = Object.assign(document.createElement('canvas'), { width, height })
  const renderer = await createRenderer(buffer)
  let shot = side ? 'head' : 'close',
    inertia,
    speed = 0.5,
    request = null,
    last,
    t = stops[1][1]
  const keys = stops.map(([label, time]) => {
    const btn = document.createElement('button')
    btn.textContent = label
    btn.onclick = () => selectPose(time)
    $('keys').append(btn)
    return btn
  })
  const left = whorlRig(side ? 'E' : 'D'),
    right = whorlRig(side ? 'F' : 'E')
  function draw() {
    const dynamic = side && $('lag').checked
    const p = dynamic ? (inertia ??= bakeHair())(t) : side ? lockPose(t) : whorlPose(t)
    const o = (side ? lockCamera : whorlCamera)(p, shot, width, height)
    const reading = []
    for (const [i, rig] of [left, right].entries()) {
      renderer.paint(p, rig, { origin: o })
      const c = panels[i].getContext('2d')
      c.clearRect(0, 0, c.canvas.width, c.canvas.height)
      c.drawImage(buffer, 0, 0)
      if ($('trace').checked) {
        if (side) {
          const banks = lockBanks(p, rig)
          drawLocks(c, banks, o, !i)
          reading.push(banks.map((b) => Math.round(b.widths[10])))
        } else drawParting(c, partingPoints(p, rig), o, !i)
      }
    }
    if (reading.length)
      $('notes').textContent =
        '中段水平宽度（模型单位）　画面左侧 ' +
        reading[0][0] +
        ' → ' +
        reading[1][0] +
        '　画面右侧 ' +
        reading[0][1] +
        ' → ' +
        reading[1][1] +
        '　橙色 E，蓝色 F'
    $('time').value = Math.min(799, Math.round(t * 100))
    $('clock').value = t.toFixed(2) + ' / 8.00 s'
    keys.forEach((b, i) => press(b, !dynamic && Math.abs(t - stops[i][1]) < 0.006))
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
    if (side) {
      right.templeWidth = Number($('gain').value) / 100
      right.templeDepth = Number($('depth').value) / 100
      $('depthValue').value = $('depth').value + '%'
    } else {
      right.partingDepth = Number($('gain').value) / 100
      right.partingLight = $('ridge').checked
      $('ridge').disabled = $('shade').checked || !right.partingDepth
    }
    $('value').value = $('gain').value + '%'
    left.relight = right.relight = $('shade').checked ? 0 : 0.68
    $('notes').textContent = side
      ? '两栏使用同一动作。勾选「惯性换向」后播放，观察耳前发尖的回摆。两个滑杆都归零即为 E。'
      : $('trace').checked
        ? '方点在头顶，圆点在额前。橙色为 D，蓝色为 E。留意转头时两点的前后错位。'
        : '左右共用同一头姿与光源。右侧纵深调到 0% 即可还原 D，不影响工作室和 OBS。'
    draw()
  }
  for (const id of ['close', 'head', 'body'])
    $(id).onclick = () => {
      shot = id
      update()
    }
  for (const id of ['trace', 'shade', 'gain', side ? 'depth' : 'ridge']) $(id).oninput = update
  if (side) {
    $('lag').onchange = () => {
      t = $('lag').checked ? 2 : stops[1][1]
      update()
    }
    $('onlyWidth').onclick = () => {
      $('gain').value = 100
      $('depth').value = 0
      update()
    }
  }
  $('reset').onclick = () => {
    $('gain').value = 100
    if (side) $('depth').value = 100
    else $('ridge').checked = true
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
      const title = side
        ? i
          ? 'F   展宽 ' + $('gain').value + '%   厚度 ' + $('depth').value + '%'
          : 'E  发旋纵深'
        : i
          ? 'E  发旋纵深   ' + $('gain').value + '%'
          : 'D  原版'
      c.fillText(title, i * w + 24, 44)
      c.fillText(t.toFixed(2) + ' s', i * w + w - 130, 44)
    })
    out.toBlob((blob) => {
      if (!blob) return
      const link = document.createElement('a')
      link.href = URL.createObjectURL(blob)
      link.download = (side ? 'LinF-sidelock-' : 'LinF-whorl-') + t.toFixed(2) + 's.png'
      link.click()
      setTimeout(() => URL.revokeObjectURL(link.href), 3000)
    })
  }
  function selectPose(time) {
    if (side) $('lag').checked = false
    t = time
    pause()
    update()
  }
  function select() {
    const id = location.hash.slice(1)
    selectPose((stops.find(([, , key]) => key === id) ?? stops[1])[1])
  }
  // The close-up can fill a wide panel. Match its aspect so the distant
  // cheek never ends at an artificial vertical border inside the stage.
  if (side) {
    const fit = ([entry]) => {
      const { width: w, height: h } = entry.contentRect
      if (!w || !h) return
      const next = Math.round(height * Math.min(2, w / h))
      if (next === width) return
      width = next
      for (const c of [...panels, buffer]) c.width = width
      draw()
    }
    new ResizeObserver(fit).observe(panels[0])
  }
  window.onhashchange = select
  select()
}
start().catch((e) => ($('notes').textContent = e.message))
