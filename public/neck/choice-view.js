import { createChoice, defaults, matched, compose, presets } from './choice.js'
import { tracks, cues } from './study.js'

const $ = (id) => document.getElementById(id)
const all = (selector) => [...document.querySelectorAll(selector)]
const mark = (node, on) => node.setAttribute('aria-pressed', String(on))
const percent = (x) => Math.round(x * 100) + '%'
async function start() {
  const renderer = await createChoice(),
    motion = tracks()
  all('figure').forEach((figure, i) => figure.append(renderer.images[i]))
  let key,
    t = 0,
    playing = false,
    at = 0,
    speed = 0.5,
    id,
    settings = { ...defaults }
  const active = () => ($('match').checked ? matched(settings) : settings)
  function render() {
    const p = motion[key](t)
    renderer.draw(p, active(), $('shot').value, { trace: $('trace').checked, latest: $('latest').checked })
    $('time').value = t.toFixed(2) + ' / 8.00 s'
    $('clock').value = Math.min(799, Math.round(t * 100))
    for (const [i, b] of Array.from($('keys').children).entries())
      mark(b, Math.abs(cues[key][i][1] - t) < 0.006)
    const message = $('trace').checked
      ? '橙色虚线为 A，蓝色实线为 B，标记实际网格边界。'
      : !p.x || p.y >= 0
        ? '当前角度不启用斜仰修正，A 与 B 应重合。'
        : $('match').checked
          ? '两侧使用完全相同的柔化参数，只比较轮廓位置。'
          : $('latest').checked
            ? '两侧都套用 V11 的五官与光影，下颌仍分别使用 A、B 的设置。'
            : 'A 沿用上轮默认值。两侧共用 V10 的五官、灯光和动作。'
    if ($('note').textContent !== message) $('note').textContent = message
  }
  function update() {
    const value = active()
    for (const [k, n] of Object.entries(value)) {
      $(k).value = Math.round(n * 100)
      $(k).parentElement.querySelector('output').value = percent(n)
      $(k).disabled =
        k !== 'chinReturn' && ($('match').checked || (['shade', 'span'].includes(k) && !value.color))
    }
    $('a').textContent = $('latest').checked ? 'A　原轮廓柔化' : 'A　V10 柔和过渡'
    $('b').textContent = 'B　混合 · 修形 ' + percent(value.chinReturn)
    for (const node of all('[data-variant]')) {
      mark(
        node,
        Object.entries(presets[node.dataset.variant]).every(([k, v]) => settings[k] === v),
      )
    }
    render()
  }
  function play(on) {
    playing = on
    cancelAnimationFrame(id)
    $('play').textContent = on ? '暂停' : '播放'
    if (on) {
      at = performance.now()
      id = requestAnimationFrame(tick)
    }
  }
  function tick(now) {
    t = (t + (Math.max(0, now - at) * speed) / 1000) % 8
    at = now
    render()
    id = requestAnimationFrame(tick)
  }
  function seek(time) {
    play(false)
    t = time
    render()
  }
  function select() {
    key = location.hash === '#talk' ? 'talk' : 'profile'
    for (const b of all('[data-track]')) mark(b, b.dataset.track === key)
    $('keys').replaceChildren(
      ...cues[key].map(([label, seconds]) => {
        const b = document.createElement('button')
        b.textContent = label
        b.onclick = () => seek(seconds)
        return b
      }),
    )
    seek(key === 'talk' ? 5.22 : 1.94)
  }
  for (const b of all('[data-track]'))
    b.onclick = () => {
      if (key !== b.dataset.track) location.hash = b.dataset.track
    }
  for (const b of all('[data-variant]'))
    b.onclick = () => {
      settings = { ...presets[b.dataset.variant] }
      update()
    }
  for (const k of Object.keys(defaults))
    $(k).oninput = (e) => {
      settings[k] = Number(e.target.value) / 100
      update()
    }
  $('clock').oninput = (e) => seek(Number(e.target.value) / 100)
  $('play').onclick = () => play(!playing)
  $('speed').onclick = () => {
    speed = speed === 1 ? 0.25 : 2 * speed
    $('speed').textContent = speed + '×'
  }
  $('reset').onclick = () => {
    settings = { ...defaults }
    $('trace').checked = $('match').checked = $('latest').checked = false
    update()
  }
  $('trace').onchange = render
  $('match').onchange = $('latest').onchange = update
  $('shot').onchange = () => {
    $('stage').dataset.shot = $('shot').value
    render()
  }
  $('save').onclick = () => {
    const caption =
      (key === 'profile' ? '侧转与仰头' : '说话与歪头') +
      ' · ' +
      t.toFixed(2) +
      ' s' +
      ($('match').checked ? ' · 相同柔化' : '') +
      ($('latest').checked ? ' · V11 五官光影' : '')
    const pic = compose(renderer.images, [$('a').textContent, $('b').textContent], caption)
    const name = 'LinF-jaw-' + key + '-' + t.toFixed(2) + '.png'
    pic.toBlob((blob) => {
      const a = document.createElement('a')
      a.href = URL.createObjectURL(blob)
      a.download = name
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 5000)
    })
  }
  window.onhashchange = select
  select()
  update()
}
start().catch((e) => ($('note').textContent = e.message))
