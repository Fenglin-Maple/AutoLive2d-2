import { createStudy, tracks, titles, cues, plate } from './study.js'
import { standard } from './contact.js'
const $ = (id) => document.getElementById(id)
const all = (selector) => [...document.querySelectorAll(selector)]
const press = (el, value) => el.setAttribute('aria-pressed', String(value))
const variants = {
  line: { ...standard, color: 0 },
  soft: standard,
  shade: { ...standard, span: 1.14, shade: 0.74 },
}
async function start() {
  const renderer = await createStudy()
  const figures = all('figure')
  for (const [i, el] of figures.entries()) {
    el.querySelector('figcaption').textContent = titles[i]
    renderer.images[i].setAttribute('aria-label', titles[i])
    el.append(renderer.images[i])
  }
  if (matchMedia('(max-width:760px)').matches) $('ref').checked = false
  $('refLabel').textContent = '显示 ' + titles[2].split(' ')[0]
  const poses = tracks()
  let key = 'profile',
    t = 1.94,
    rate = 0.5,
    playing = false,
    last = 0,
    request = 0,
    style = { ...standard }
  function show() {
    const pose = poses[key](t)
    const amount = renderer.draw(pose, style, $('shot').value, $('mask').checked, $('ref').checked)
    $('clock').value = Math.min(799, Math.round(t * 100))
    $('time').value = t.toFixed(2) + ' / 8.00 s'
    for (const [i, b] of Array.from($('keys').children).entries())
      press(b, Math.abs(cues[key][i][1] - t) < 0.006)
    const status =
      amount === 0
        ? '当前头姿未启用柔化。'
        : $('mask').checked
          ? '粉色标出柔化区域。'
          : style.color === 0
            ? '当前仅调节描线，开启肤色过渡后可调宽度与颈影。'
            : '斜仰时只融合脸与脖子的交界。'
    if ($('status').textContent !== status) $('status').textContent = status
  }
  function play(next) {
    playing = next
    cancelAnimationFrame(request)
    $('play').textContent = next ? '暂停' : '播放'
    if (next) {
      last = performance.now()
      request = requestAnimationFrame(tick)
    }
  }
  function tick(now) {
    t = (t + Math.max(0, now - last) * 0.001 * rate) % 8
    last = now
    show()
    request = requestAnimationFrame(tick)
  }
  function seek(time) {
    play(false)
    t = time
    show()
  }
  function select() {
    key = location.hash === '#talk' ? 'talk' : 'profile'
    for (const b of all('[data-track]')) press(b, b.dataset.track === key)
    $('keys').replaceChildren(
      ...cues[key].map(([label, time]) => {
        const b = document.createElement('button')
        b.textContent = label
        b.onclick = () => seek(time)
        return b
      }),
    )
    seek(key === 'talk' ? 5.22 : 1.94)
  }
  function tune() {
    for (const [id, value] of Object.entries(style)) {
      const input = $(id)
      input.value = Math.round(value * 100)
      input.parentElement.querySelector('output').value = input.value + '%'
    }
    $('shade').disabled = style.color === 0
    $('span').disabled = style.color === 0
    for (const b of all('[data-look]'))
      press(
        b,
        Object.entries(variants[b.dataset.look]).every(([id, v]) => style[id] === v),
      )
    show()
  }
  function view() {
    figures[2].hidden = !$('ref').checked
    $('stage').classList.toggle('two', figures[2].hidden)
    show()
  }
  for (const b of all('[data-look]'))
    b.onclick = () => {
      style = { ...variants[b.dataset.look] }
      tune()
    }
  for (const b of all('[data-track]'))
    b.onclick = () => {
      if (key !== b.dataset.track) location.hash = b.dataset.track
    }
  for (const id of Object.keys(standard))
    $(id).oninput = (e) => {
      style[id] = Number(e.target.value) / 100
      tune()
    }
  $('reset').onclick = () => {
    style = { ...standard }
    $('mask').checked = false
    tune()
  }
  $('play').onclick = () => play(!playing)
  $('clock').oninput = (e) => seek(Number(e.target.value) / 100)
  $('speed').onclick = () => {
    rate = rate === 1 ? 0.25 : rate * 2
    $('speed').textContent = rate + '×'
  }
  $('ref').onchange = view
  $('mask').onchange = show
  $('shot').onchange = () => {
    $('stage').dataset.shot = $('shot').value
    show()
  }
  $('save').onclick = () => {
    const caption =
      (key === 'talk' ? '说话与歪头' : '侧转与仰头') +
      '  ' +
      t.toFixed(2) +
      ' s' +
      ($('mask').checked ? ' · 作用区' : '')
    const pic = plate(renderer.images.slice(0, $('ref').checked ? 3 : 2), caption, 824)
    const name = 'LinF-neck-' + key + '-' + t.toFixed(2) + '.png'
    pic.toBlob((blob) => {
      const a = document.createElement('a')
      a.href = URL.createObjectURL(blob)
      a.download = name
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 5000)
    })
  }
  window.onhashchange = select
  $('stage').dataset.shot = $('shot').value
  select()
  view()
  tune()
}
start().catch((err) => ($('status').textContent = err.message))
