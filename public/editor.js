import { activeHair, currentHair, studioRig, startStudio } from './studio-rig.js'
import { bakeInertia } from './inertia-study.js'
import { archPose } from './arch-study.js'
import { bakeGravity } from './gravity-study.js'
import { bowPose } from './bow-study.js'
import { lockPose } from './sidelock-study.js'
import { whorlPose, hairPreset } from './whorl-study.js'
import { rootPose } from './root-study.js'
import { combPose } from './hair-study.js'
import { bakeLift } from './lift.js'
import { bakeDialogue, bakeProfile } from './dialogue.js'
import { bakeSideSpeech } from './studio-light.js'
import { halfShot } from './torso.js'
import { bakeTorso, bakeCorners } from './turns.js'
import { bakeHair } from './sway.js'
import { bakeSpeech } from './speech.js'
import { fileStem, storedRig, storageKey } from './version.js'
import { bakeSweep, bakeActing } from './motion.js'
import { groupNames } from './parts.js'
import { clamp, rest, newRig, parseRig, neutralKey, editableParts as parts, keys } from './rig.js'
import { tracker } from './tracking.js'
import { trackingPreview } from './tracking-preview.js'
import {
  trackingProfiles,
  trackingProfile,
  tuning,
  trackingStorageKey,
  headResponse,
} from './capture-settings.js'
import { createRenderer, sizeCanvas } from './renderer.js'
import { vowels, expressions, preset, demo, Motion } from './motion.js'
const $ = (s) => document.querySelector(s),
  all = (s) => [...document.querySelectorAll(s)]
const by = (id) => document.getElementById(id)
const on = (s, f) => all(s).forEach((el, i) => (el.onclick = () => f(el, i)))
const mark = (s, test) =>
  all(s).forEach((el, i) => {
    const yes = test(el, i)
    el.classList.toggle('on', yes)
    el.setAttribute('aria-pressed', yes)
  })
const canvas = $('#live'),
  overlay = $('#overlay'),
  ctx = overlay.getContext('2d')
let rig = studioRig(),
  edit = 4,
  part = parts.find((p) => p.id === 'cap'),
  tab = 'pose',
  mode = 'manual'
let renderer,
  scene,
  dpr = 1,
  drag = null,
  loc = [],
  toastTimer,
  ws,
  t0 = 0,
  expr = 0
const manual = rest(),
  motion = new Motion(),
  view = { zoom: 1, panX: 0, panY: 0 }
const history = [],
  future = [],
  sliders = {}
function toast(text) {
  const el = $('#toast')
  el.textContent = text
  el.hidden = false
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => (el.hidden = true), 2600)
}
try {
  const start = startStudio(storedRig())
  rig = start.rig
  if (start.previous) history.push(JSON.stringify(start.previous))
} catch {
  toast('绑定读取失败，已用内置模型')
}
const icon = (name) => '<i data-lucide="' + name + '"></i>'
function icons() {
  window.lucide?.createIcons()
}
function send(data) {
  if (ws?.readyState === 1 && ws.bufferedAmount < 256000) ws.send(JSON.stringify(data))
}
function stream() {
  ws = new WebSocket('ws://' + location.host + '/control')
  ws.onopen = () => send({ kind: 'config', rig })
  ws.onmessage = ({ data }) => {
    const { viewers } = JSON.parse(data)
    $('#status').textContent = viewers ? '已连接 ' + viewers + ' 个输出页面' : '正在等待输出页面连接'
  }
  ws.onclose = (e) => {
    $('#status').textContent =
      e.code === 4001 ? '其他编辑器已接管输出，刷新此页可重新连接' : '正在重连本地服务…'
    if (e.code !== 4001) setTimeout(stream, 1500)
    else toast('另一窗口已接管直播输出')
  }
}
function snapshot() {
  history.push(JSON.stringify(rig))
  if (history.length > 60) history.shift()
  future.length = 0
}
function save() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(rig))
  } catch {
    $('#saved').textContent = '保存失败，请导出文件'
  }
  send({ kind: 'config', rig })
  flagShapes()
  $('#undo').disabled = !history.length
  $('#redo').disabled = !future.length
}
function restore(from, to) {
  if (!from.length) return
  to.push(JSON.stringify(rig))
  rig = parseRig(JSON.parse(from.pop()))
  save()
  refresh()
}
function shape(create = false) {
  if (!create) return rig.groups[part.id]?.shapes?.[edit] || neutralKey()
  const group = (rig.groups[part.id] ??= { hidden: false, shapes: {} })
  return (group.shapes[edit] ??= neutralKey())
}
let preferences
try {
  preferences = JSON.parse(localStorage.getItem(trackingStorageKey))
} catch {
  // Local storage can be unavailable. The camera remains opt-in.
}
const cameraOptions = { ...tuning(preferences), mirror: true, withHand: false }
const preview = trackingPreview(by('trackingPreview'), by('showCamera'), by('captureRate'), cameraOptions)
const sourceVideo = Object.assign(document.createElement('video'), {
  muted: true,
  playsInline: true,
  disablePictureInPicture: true,
})
const tracking = tracker(
  sourceVideo,
  (state, message) => {
    if ($('#state').textContent === message) return
    by('cameraOff').hidden = state === 'ready'
    previewLabel()
    const active = state === 'loading' || state === 'ready'
    $('#state').textContent = message
    all('.cam').forEach((el) => {
      el.classList.toggle('active', active)
      el.querySelector('span').textContent = active ? '关闭面捕' : '开启面捕'
    })
    if (!active && mode === 'camera') setMode('manual')
    if (state === 'error') toast(message)
  },
  cameraOptions,
  preview,
)
function previewLabel() {
  by('previewType').textContent = by('showCamera').checked ? '原画可见' : '仅识别点'
}
by('showCamera').addEventListener('change', previewLabel)
let playback,
  playTime = 0,
  playSpeed = 1,
  playing = true,
  closeView = true,
  lastTick = 0,
  previousFlags = ''
function clockUI() {
  const label = playing ? '暂停回放' : '继续回放'
  $('#samplePlay').title = label
  $('#samplePlay').setAttribute('aria-label', label)
  $('#samplePlay').innerHTML = icon(playing ? 'pause' : 'play')
  $('#rate').textContent = playSpeed + '×'
  $('#tight').classList.toggle('on', closeView)
  icons()
}
const beats = {
  turn: {
    ticks: ['入场', '低头横扫', '仰头换向'],
    bake: () => bakeSweep(Motion, 120, $('#blink').checked, $('#breath').checked),
  },
  inertia: { label: '发束', ticks: ['急转急停', '点头歪头', '斜低头回正'], bake: bakeInertia },
  arch: { label: '俯仰', ticks: ['低头左转', '左右歪头', '右转抬头'], bake: () => archPose },
  crest: { label: '呆毛', ticks: ['侧转低头', '换向', '急停回弹'], bake: bakeGravity },
  gravity: { label: '重力', ticks: ['斜低头', '左右急停', '回正'], bake: bakeGravity },
  bow: { label: '俯视', ticks: ['左侧低头', '正中换向', '右侧抬起'], bake: () => bowPose },
  sidelock: { label: '鬓发', ticks: ['左侧俯仰', '换向', '右侧俯仰'], bake: () => lockPose },
  whorl: { label: '发旋', ticks: ['左右平转', '低头横扫', '抬头回正'], bake: () => whorlPose },
  roots: { label: '发顶', ticks: ['截图方向', '正面', '反向俯仰'], bake: () => rootPose },
  comb: { label: '刘海', ticks: ['转向左侧', '过正中', '右侧俯仰'], bake: () => combPose },
  sideSpeech: {
    label: '侧脸',
    ticks: ['左转开口', '换向', '右上笑眼'],
    bake: () => bakeSideSpeech($('#breath').checked),
  },
  lift: {
    label: '抬头',
    ticks: ['正抬头', '左右斜仰', '张口回正'],
    bake: () => bakeLift($('#breath').checked),
  },
  profile: { label: '侧转', ticks: ['左转抬头', '右转抬头', '斜低头'], bake: bakeProfile },
  dialogue: {
    label: '说笑',
    ticks: ['开口', '侧笑', '笑眼回落'],
    bake: () => bakeDialogue($('#breath').checked),
  },
  torso: { label: '衣服', ticks: ['呼吸', '转肩', '侧倾急停'], bake: () => bakeTorso($('#breath').checked) },
  corners: { label: '四角', ticks: ['左右抬头', '正低头', '左下回正'], bake: bakeCorners },
  hair: { label: '长发', ticks: ['转头换向', '俯身', '歪头急停'], bake: bakeHair },
  talk: { label: '口型', ticks: ['张口', '圆唇与闭唇', '侧转笑口'], bake: bakeSpeech },
  act: { label: '表情', ticks: ['转眸', '眨眼换向', '笑眼回正'], bake: bakeActing },
}
function scrub(time) {
  playTime = time
  $('#seek').value = Math.round(playTime * 100)
  $('#seek').style.setProperty('--at', (playTime / 8) * 100 + '%')
  const label = beats[$('#beat').value].label || (time < 1 ? '转入' : time >= 7 ? '回正' : '')
  $('#clockRead').textContent = label
    ? label + ' · ' + time.toFixed(2) + ' s'
    : '参考 ' + (time + 15).toFixed(2) + ' s'
}
$('#seek').oninput = (e) => {
  playing = false
  scrub(Number(e.target.value) / 100)
  clockUI()
}
on('#samplePlay', () => {
  lastTick = performance.now()
  playing = !playing
  clockUI()
})
on('#rate', () => {
  playSpeed = playSpeed === 1 ? 0.5 : playSpeed === 0.5 ? 0.25 : 1
  clockUI()
})
on('#tight', () => {
  closeView = !closeView
  clockUI()
})
function setMode(next) {
  if (next !== 'camera' && tracking.active) tracking.stop()
  if (next === 'manual' && mode === 'follow') manual.gx = manual.gy = 0
  if (mode === 'sweep' && next !== 'sweep') {
    motion.resume(pose, performance.now())
    if (next === 'manual') Object.assign(manual, pose)
  }
  mode = next
  $('#sampleTrack').hidden = next !== 'sweep'
  if (next === 'sweep') {
    playing = true
    lastTick = performance.now()
    scrub(0)
    clockUI()
  }
  t0 = performance.now()
  mark('[data-mode]', (el) => el.dataset.mode === mode)
}
function show(next) {
  tab = next
  mark('[data-tab]', (el) => el.dataset.tab === tab)
  for (const id of ['pose', 'rig', 'light', 'track']) by(id).hidden = tab !== id
  $('.scroll').scrollTop = 0
  $('#stage').classList.toggle('binding', tab === 'rig')
  if (tab !== 'light') diagnostic(0)
  else lightUI()
  if (tab === 'rig') {
    const p = mode === 'sweep' ? pose : motion.pose
    edit = Math.round(p.x + 1) + Math.round(p.y + 1) * 3
    setMode('manual')
    refresh()
  }
  if (tab !== 'rig') {
    ctx.clearRect(0, 0, overlay.width, overlay.height)
    loc = []
  }
}
function chooseMode(next) {
  if (tab === 'rig' || next === 'sweep') show('pose')
  setMode(next)
}
on('[data-tab]', (el) => show(el.dataset.tab))
on('[data-mode]', (el) => chooseMode(el.dataset.mode))
$('#beat').onchange = () => {
  const choice = $('#beat').value
  const wide = ['hair', 'torso'].includes(choice)
  closeView = !wide
  $('#tight').title = wide ? '切换肩部特写' : '切换头部特写'
  clockUI()
  $('.ticks').innerHTML = beats[choice].ticks.map((name) => '<span>' + name + '</span>').join('')
  scrub(0)
}
on('.cam', () => {
  if (tracking.active) {
    tracking.stop()
    return
  }
  show('track')
  setMode('camera')
  tracking.start()
})
on('#center', () => toast(tracking.calibrate() ? '已校准正面姿态' : '请先让面部入镜'))
for (const [id, key] of [
  ['mirror', 'mirror'],
  ['useHand', 'withHand'],
]) {
  by(id).checked = cameraOptions[key]
  by(id).onchange = () => {
    cameraOptions[key] = by(id).checked
    tracking.updateSettings()
    preview.redraw()
  }
}
const profileHints = {
  light: '减少识别次数，给游戏和直播留出更多算力。',
  balanced: '日常直播，兼顾转头速度和稳定性。',
  responsive: '小幅转动也能带动角色，适合快速动作。',
  steady: '减轻细小抖动，适合长时间说话或慢动作。',
  custom: '已单独调整参数。点击预设可恢复整组设置。',
}
function cameraUI() {
  const id = trackingProfile(cameraOptions)
  mark('[data-capture]', (b) => b.dataset.capture === id)
  by('captureMode').textContent = id === 'custom' ? '自定义' : ''
  by('captureHint').textContent = profileHints[id]
  by('captureFps').value = cameraOptions.fps
  for (const k of ['gain', 'expression', 'smoothing']) sliders[k](cameraOptions[k])
}
function saveTuning() {
  try {
    localStorage.setItem(trackingStorageKey, JSON.stringify(tuning(cameraOptions)))
  } catch {
    toast('本次调整已生效，无法保存追踪设置')
  }
}
function applyTuning(next) {
  const previous = cameraOptions.fps
  Object.assign(cameraOptions, next)
  if (previous !== cameraOptions.fps) tracking.updateRate()
  tracking.updateSettings()
  cameraUI()
  saveTuning()
}
on('[data-capture]', (b) => applyTuning(trackingProfiles[b.dataset.capture]))
by('captureFps').onchange = (e) => applyTuning({ fps: Number(e.target.value) })

function slider(parent, id, name, min, max, unit = '%', type = 'pose', factor = 100) {
  const root = document.createElement('label')
  root.className = 'range'
  root.innerHTML =
    '<span>' +
    name +
    '</span><input type="range" aria-label="' +
    name +
    '" min="' +
    min +
    '" max="' +
    max +
    '" step="1"><output></output>'
  const input = root.querySelector('input'),
    output = root.querySelector('output')
  const update = (v) => {
    const n = Math.round((v ?? 0) * factor)
    if (output.textContent === n + unit) return
    input.value = n
    input.style.setProperty('--at', (100 * (n - min)) / (max - min) + '%')
    output.value = n + unit
  }
  sliders[id] = update
  sliders[id].input = input
  let modifying = false
  input.oninput = () => {
    const value = Number(input.value) / factor
    if (type === 'pose') {
      if (mode !== 'manual') setMode('manual')
      manual[id] = value
      if (id !== 'z') {
        expr = -1
        mark('.expressions button', () => false)
      }
    } else if (type === 'camera') {
      cameraOptions[id] = value
      tracking.updateSettings()
      cameraUI()
    } else {
      if (!modifying) {
        snapshot()
        modifying = true
      }
      if (type === 'shape') shape(true)[id] = value
      else {
        rig[id] = value
        if (type === 'rig') refreshSidePreset()
      }
      save()
    }
    update(value)
  }
  input.onchange = () => {
    modifying = false
    if (type === 'camera') saveTuning()
  }
  by(parent).append(root)
}
slider('roll', 'z', '歪头 Z', -22, 22, '°', 'pose', 22)
for (const [id, name] of [
  ['l', '左眼'],
  ['r', '右眼'],
  ['mouth', '张嘴'],
  ['smile', '微笑'],
])
  slider('faceSliders', id, name, id === 'smile' ? -100 : 0, 100)
for (const [id, name] of [
  ['arch', '左右挑眉'],
  ['corner', '嘴角偏向'],
  ['cheek', '提腮'],
  ['squintL', '左眼微眯'],
  ['squintR', '右眼微眯'],
  ['press', '闭唇力度'],
  ['spread', '横向展唇'],
  ['slide', '下颌侧移'],
  ['gx', '视线 X'],
  ['gy', '视线 Y'],
  ['brow', '抬眉'],
  ['round', '圆唇'],
  ['tongue', '舌位'],
])
  slider(
    'eyes',
    id,
    name,
    ['press', 'spread', 'round', 'cheek', 'squintL', 'squintR'].includes(id) ? 0 : -100,
    100,
  )
slider('amplitude', 'jawDrive', '下颌联动', 0, 125, '%', 'rig')
slider('amplitude', 'lipDepth', '口腔纵深', 0, 125, '%', 'rig')
slider('amplitude', 'depthCue', '眼鼻层次', 0, 125, '%', 'rig')
slider('physics', 'emote', '表情联动', 0, 125, '%', 'rig')
slider('physics', 'smileFollow', '笑肌联动', 0, 125, '%', 'rig')
slider('physics', 'talkFollow', '说话神态', 0, 125, '%', 'rig')
slider('amplitude', 'plane', '刘海层距', 0, 125, '%', 'rig')
slider('amplitude', 'contour', '脸型修正', 0, 125, '%', 'rig')
slider('neckControls', 'chinReturn', '回收倍率', 0, 125, '%', 'rig')
slider('neckControls', 'neckSoftness', '交界柔化', 0, 100, '%', 'rig')
slider('neckControls', 'frontSoftness', '正仰柔化', 0, 100, '%', 'rig')
slider('amplitude', 'faceDepth', '侧脸透视', 0, 125, '%', 'rig')
slider('headDynamics', 'bangSwing', '刘海弯摆', 0, 100, '%', 'rig')
slider('headDynamics', 'fineSwing', '细丝回弹', 0, 100, '%', 'rig')
slider('headDynamics', 'earSwing', '耳侧浮发', 0, 100, '%', 'rig')
slider('crestControls', 'crestStand', '低头起翘', 0, 100, '%', 'rig')
slider('inkControls', 'templeGuard', '鬓发遮挡修正', 0, 100, '%', 'rig')
slider('crestControls', 'crestLift', '呆毛弧高', 0, 100, '%', 'rig')
slider('crestControls', 'crestCurl', '发梢卷曲', -100, 100, '%', 'rig')
slider('crestControls', 'crestSpring', '呆毛回弹', 0, 100, '%', 'rig')
slider('sideBend', 'templeFill', '额角底发', 0, 100, '%', 'rig')
slider('sideBend', 'orbitSupport', '远眼透视', 0, 100, '%', 'rig')
slider('sideBend', 'sideGravity', '鬓发重力', 0, 100, '%', 'rig')
slider('sideBend', 'templeCurve', '主弧顺滑', 0, 100, '%', 'rig')
slider('sideBend', 'templeFall', '发尾下垂', 0, 100, '%', 'rig')
slider('sideBend', 'partingDepth', '发缝纵深', 0, 100, '%', 'rig')
slider('sideBend', 'templeWidth', '鬓发展宽', 0, 100, '%', 'rig')
slider('sideBend', 'templeDepth', '鬓发厚度', 0, 100, '%', 'rig')
slider('sideBend', 'bowGap', '鬓发间隙', 0, 100, '%', 'rig')
slider('sideBend', 'rootLay', '发根后贴', 0, 100, '%', 'rig')
slider('sideBend', 'farEye', '远眼弧度', 0, 100, '%', 'rig')
slider('hairControls', 'templeWrap', '鬓发绕转', 0, 100, '%', 'rig')
slider('hairControls', 'rootArc', '发根弧度', 0, 100, '%', 'rig')
slider('hairControls', 'lockVolume', '发束厚度', 0, 100, '%', 'rig')
slider('hairControls', 'lockOverlap', '交叠遮挡', 0, 100, '%', 'rig')
slider('hairControls', 'pinContact', '绕领让位', 0, 100, '%', 'rig')
slider('lightPower', 'faceLight', '面部受光', 0, 125, '%', 'rig')
slider('amplitude', 'jawCurve', '仰头颌线', 0, 125, '%', 'rig')
slider('amplitude', 'rearVolume', '耳后弧度', 0, 125, '%', 'rig')
slider('amplitude', 'earTrim', '耳前收束', 0, 125, '%', 'rig')
slider('amplitude', 'cheekVolume', '近侧腮线', 0, 125, '%', 'rig')
slider('amplitude', 'trim', '后脑收束', 0, 100, '%', 'rig')
slider('lightPower', 'relight', '光照强度', 0, 100, '%', 'rig')
slider('physics', 'bodyTurn', '肩颈扭转', 0, 125, '%', 'rig')
slider('physics', 'breathe', '胸廓起伏', 0, 125, '%', 'rig')
slider('physics', 'fabric', '衣饰惯性', 0, 125, '%', 'rig')
slider('physics', 'longSwing', '长发摆幅', 0, 150, '%', 'rig')
slider('physics', 'shoulder', '绕肩幅度', 0, 125, '%', 'rig')
slider('lightPower', 'shadeLocks', '长发投影', 0, 100, '%', 'rig')
slider('physics', 'physics', '发丝惯性', 0, 200, '%', 'rig')
slider('amplitude', 'turn', '水平', 0, 110, '%', 'rig')
slider('amplitude', 'tilt', '俯仰', 0, 110, '%', 'rig')
slider('sensitivity', 'gain', '头部幅度', 40, 200, '%', 'camera')
slider('sensitivity', 'expression', '表情幅度', 50, 180, '%', 'camera')
slider('sensitivity', 'smoothing', '头部平滑', 0, 100, '%', 'camera')
for (const [id, name] of [
  ['dx', '水平位移'],
  ['dy', '垂直位移'],
])
  slider('adjust', id, name, -200, 200, ' px', 'shape', 1)
for (const [id, name] of [
  ['w', '宽度'],
  ['h', '高度'],
])
  slider('adjust', id, name, 50, 150, '%', 'shape')
const lamp = $('#lightPad')
let debugPass = 0
function diagnostic(n) {
  debugPass = n
  mark('[data-pass]', (el) => +el.dataset.pass === n)
}
function lightUI() {
  const x = rig.lightX,
    y = rig.lightY
  lamp.style.setProperty('--lx', x)
  lamp.style.setProperty('--ly', y)
  mark('[data-lamp]', (el) => el.dataset.lamp === x + ',' + y)
}
function steer(x, y) {
  rig.lightX = Math.round(100 * clamp(x, -1, 1)) / 100
  rig.lightY = Math.round(100 * clamp(y, -1, 1)) / 100
  diagnostic(0)
  lightUI()
  send({ kind: 'config', rig })
}
function dragLight(e) {
  const rect = lamp.getBoundingClientRect()
  steer(
    (e.clientX - rect.left - rect.width * 0.5) / (rect.height * 0.37),
    -(e.clientY - rect.top - rect.height * 0.5) / (rect.height * 0.37),
  )
}
lamp.onpointerdown = (e) => {
  snapshot()
  lamp.setPointerCapture(e.pointerId)
  dragLight(e)
}
lamp.onpointermove = (e) => {
  if (lamp.hasPointerCapture(e.pointerId)) dragLight(e)
}
lamp.onlostpointercapture = save
lamp.onkeydown = (e) => {
  const delta = { ArrowLeft: [-0.05, 0], ArrowRight: [0.05, 0], ArrowUp: [0, 0.05], ArrowDown: [0, -0.05] }[
    e.key
  ]
  if (delta) {
    e.preventDefault()
    if (!e.repeat) snapshot()
    steer(rig.lightX + delta[0], rig.lightY + delta[1])
    save()
  }
}
on('[data-lamp]', (el) => {
  snapshot()
  steer(...el.dataset.lamp.split(',').map(Number))
  save()
})
on('[data-pass]', (el) => diagnostic(+el.dataset.pass))
on('#lightReset', () => {
  const base = newRig()
  snapshot()
  rig.relight = base.relight
  rig.shadeLocks = base.shadeLocks
  rig.faceLight = base.faceLight
  steer(base.lightX, base.lightY)
  save()
  refresh()
})
on('[data-view]', (el) => {
  setMode('manual')
  Object.assign(manual, rest())
  ;[manual.x, manual.y] = el.dataset.view.split(',').map(Number)
  $('#swap').checked = false
  expr = 0
  diagnostic(0)
  refresh()
})
function faceUI(p) {
  if (!by('pose').hidden && $('#vowels').parentNode.open)
    mark('#vowels button', (_, i) =>
      Object.entries(vowels[i][1]).every(([key, value]) => Math.abs(value - p[key]) < 0.001),
    )
  for (const k of [
    'l',
    'r',
    'z',
    'mouth',
    'smile',
    'round',
    'tongue',
    'press',
    'spread',
    'slide',
    'brow',
    'gx',
    'gy',
    'arch',
    'corner',
    'cheek',
    'squintL',
    'squintR',
  ])
    sliders[k](p[k])
}
function flagShapes() {
  all('.poses button').forEach((el, i) => el.classList.toggle('adjusted', !!rig.groups[part.id]?.shapes[i]))
}
function changeLook(changes) {
  snapshot()
  Object.assign(rig, changes)
  diagnostic(0)
  save()
  refresh()
}
on('#activeHair', () => {
  show('light')
  const group = $('#hairPresets')
  group.scrollIntoView({ block: 'center' })
  const target = group.querySelector('.on') || byHair(currentHair)
  target.focus({ preventScroll: true })
})
on('[data-sidelock]', (el) => {
  changeLook(hairPreset(el.dataset.sidelock))
})
on('[data-jaw]', (el) => {
  if (el.dataset.jaw !== rig.jawMode) changeLook({ jawMode: el.dataset.jaw })
})
const lookFlags = ['v11Features', 'faceShadows', 'hairGlints', 'templeDetails', 'partingLight', 'crestFree']
for (const key of lookFlags) {
  by(key).onchange = () => changeLook({ [key]: by(key).checked })
}
const byHair = (id) => document.querySelector('[data-sidelock="' + id + '"]')
function refreshSidePreset() {
  const key = activeHair(rig)
  mark('[data-sidelock]', (el) => el.dataset.sidelock === key)
  const code = key === 'custom' ? '自定义' : key
  const label = key === 'V13' ? '基础' : byHair(key)?.textContent.trim().slice(1).trim() || ''
  $('#hairId').textContent = code
  $('#hairName').textContent = label
  $('#hairName').hidden = !label
  const fullName = (code + ' ' + label).trim()
  document.title = 'Lin Studio · LinF V13 · 发型 ' + fullName
  $('#activeHair').title = '当前发型 ' + fullName + '，点击查看预设'
  $('#hairHint').textContent =
    key === currentHair
      ? '当前为最新预设 ' + currentHair + '。低头时远侧鬓发自然垂开，近侧保持顺弧。'
      : '当前为 ' + fullName + '。刷新工作室后会自动使用「' + byHair(currentHair).textContent.trim() + '」。'

  by('partingLight').disabled = rig.partingDepth === 0
}
function refreshLook() {
  refreshSidePreset()
  mark('[data-jaw]', (el) => el.dataset.jaw === rig.jawMode)
  for (const key of lookFlags) by(key).checked = rig[key]
  const disabled = {
    crestStand: !rig.crestFree,
    crestLift: !rig.crestFree,
    crestCurl: !rig.crestFree,
    crestSpring: !rig.crestFree,
    chinReturn: rig.jawMode === 'A',
    neckSoftness: rig.jawMode === 'V11',
    frontSoftness: rig.jawMode === 'V11',
    faceDepth: !rig.v11Features,
    faceLight: !rig.v11Features || !rig.faceShadows,
  }
  for (const [k, v] of Object.entries(disabled)) sliders[k].input.disabled = v
  $('#jawHint').textContent = {
    A: 'A 使用 V10 的下颌轮廓。交界柔化控制整体过渡，正仰柔化只调节正抬头附近的强度。',
    B: 'B 默认使用一半的 V11 斜仰修形。回收倍率 100% 对应 50% 修形。正仰柔化不改变下巴位置。',
    V11: 'V11 使用原版下颌轮廓，不做脸颈融合。回收倍率 100% 对应完整修形。',
  }[rig.jawMode]
}
function refresh() {
  refreshLook()
  flagShapes()
  if (part.id === 'crest' && !rig.crestFree) {
    part = parts.find((p) => p.id === 'cap')
    by('layer').value = part.id
    flagShapes()
  }
  const tip =
    part.id === 'crest'
      ? '橙色为固定发根。拖动中间的蓝点可带动整排，边上的点可微调发束宽度。'
      : part.source
        ? '此投影跟随源部件移动。单独修形会在跟随结果上叠加偏移。'
        : part.role === 'ornament'
          ? '跟随水手服的手调形状。胸针固定在领口，拖动单层会额外偏移。'
          : part.id === 'chin'
            ? '下颌底面随抬头显露。选上排方向检查。'
            : part.role === 'mouth'
              ? part.id === 'seal'
                ? '闭口状态下调整唇线。'
                : '绑定时自动张嘴，显示牙齿和舌面。'
              : part.lock
                ? '可用「仅看本层」检查发束。选择左右低头，调整层距可观察前后遮挡。'
                : part.ocular
                  ? '单层查看会显示未裁切的眼部素材。'
                  : ''
  $('#layerNote').textContent = tip
  $('#layerNote').hidden = !tip
  lightUI()
  for (const k of [
    'physics',
    'turn',
    'tilt',
    'trim',
    'chinReturn',
    'neckSoftness',
    'frontSoftness',
    'faceDepth',
    'faceLight',
    'jawCurve',
    'rearVolume',
    'earTrim',
    'cheekVolume',
    'bodyTurn',
    'breathe',
    'fabric',
    'longSwing',
    'shoulder',
    'shadeLocks',
    'rootArc',
    'templeWrap',
    'templeCurve',
    'templeFall',
    'partingDepth',
    'templeWidth',
    'templeDepth',
    'bowGap',
    'rootLay',
    'farEye',
    'templeFill',
    'orbitSupport',
    'sideGravity',
    'crestStand',
    'templeGuard',
    'bangSwing',
    'fineSwing',
    'earSwing',
    'crestLift',
    'crestCurl',
    'crestSpring',
    'lockVolume',
    'lockOverlap',
    'pinContact',
    'jawDrive',
    'lipDepth',
    'depthCue',
    'emote',
    'smileFollow',
    'talkFollow',
    'plane',
    'contour',
    'relight',
  ])
    sliders[k](rig[k])
  cameraUI()
  const s = shape()
  for (const k of ['dx', 'dy', 'w', 'h']) sliders[k](s[k])
  mark('.poses button', (_, i) => i === edit)
  mark('.expressions button', (_, i) => i === expr)
  mark('[data-hand]', (_, i) => i === manual.hand)
  $('#visible').innerHTML = icon(rig.groups[part.id]?.hidden ? 'eye-off' : 'eye')
  $('#undo').disabled = !history.length
  $('#redo').disabled = !future.length
  faceUI(manual)
  icons()
}
for (const [name, data] of vowels) {
  const b = document.createElement('button')
  b.textContent = name
  b.setAttribute('aria-label', name === '闭' ? '闭嘴' : '口型 ' + name)
  b.onclick = () => {
    setMode('manual')
    Object.assign(manual, data)
    expr = -1
    mark('.expressions button', () => false)
    faceUI(manual)
  }
  $('#vowels').append(b)
}
function setExpression(i) {
  expr = i
  setMode('manual')
  Object.assign(manual, preset(i))
  mark('.expressions button', (_, j) => i === j)
  faceUI(manual)
}
for (const [label] of expressions) {
  const b = document.createElement('button')
  b.innerHTML = '<canvas width="164" height="164"></canvas>' + label
  $('.expressions').append(b)
}
on('.expressions button', (_, i) => setExpression(i))
on('[data-hand]', (_, i) => {
  setMode('manual')
  manual.hand = i
  mark('[data-hand]', (_, j) => j === i)
})
$('#swap').onchange = (e) => {
  manual.side = e.target.checked ? 1 : -1
  manual.hx = manual.side * 360
}
on('#reset', () => {
  setMode('manual')
  Object.assign(manual, rest())
  expr = 0
  $('#swap').checked = false
  refresh()
})
function dragPad(e, snap) {
  const r = $('.padin').getBoundingClientRect()
  let x = clamp(((e.clientX - r.left) / r.width) * 2 - 1, -1, 1),
    y = clamp(((e.clientY - r.top) / r.height) * 2 - 1, -1, 1)
  if (snap && Math.hypot(((x - Math.round(x)) * r.width) / 2, ((y - Math.round(y)) * r.height) / 2) < 13) {
    x = Math.round(x)
    y = Math.round(y)
  }
  Object.assign(manual, { x, y })
}
const pad = $('#pad')
pad.onpointerdown = (e) => {
  setMode('manual')
  pad.setPointerCapture(e.pointerId)
  dragPad(e, true)
}
pad.onpointermove = (e) => {
  if (pad.hasPointerCapture(e.pointerId)) dragPad(e, false)
}
pad.onpointerup = (e) => dragPad(e, true)
for (const [i, label] of keys.entries()) {
  const b = document.createElement('button')
  b.title = label
  b.style.left = (i % 3) * 50 + '%'
  b.style.top = Math.floor(i / 3) * 50 + '%'
  b.onclick = (e) => {
    if (e.detail === 0) {
      setMode('manual')
      manual.x = (i % 3) - 1
      manual.y = Math.floor(i / 3) - 1
    }
  }
  $('.padin').append(b)
  const key = document.createElement('button')
  key.textContent = label
  key.onclick = () => {
    edit = i
    refresh()
  }
  $('.poses').append(key)
}
for (const group of groupNames) {
  const parent = document.createElement('optgroup')
  parent.label = group
  for (const p of parts.filter((p) => p.group === group))
    parent.append(new Option(p.name, p.id, false, p === part))
  $('#layer').append(parent)
}
$('#layer').onchange = (e) => {
  part = parts.find((p) => p.id === e.target.value)
  if (part.id === 'crest' && !rig.crestFree) changeLook({ crestFree: true })
  if (part.id === 'chin' && edit > 2) edit = edit % 3
  if (part.role === 'ear' && part.side * ((edit % 3) - 1) > 0) edit = edit + 1 - (edit % 3)
  refresh()
}
on('#visible', () => {
  snapshot()
  const g = (rig.groups[part.id] ??= { shapes: {} })
  g.hidden = !g.hidden
  save()
  refresh()
})
on('#clearKey', () => {
  if (!rig.groups[part.id]?.shapes[edit]) return
  snapshot()
  delete rig.groups[part.id].shapes[edit]
  save()
  refresh()
})
on('#undo', () => restore(history, future))
on('#redo', () => restore(future, history))
function download(href, name) {
  const a = document.createElement('a')
  a.href = href
  a.download = name
  a.click()
}
on('#save', () => {
  const url = URL.createObjectURL(new Blob([JSON.stringify(rig, null, 2)], { type: 'application/json' }))
  download(url, fileStem + '.rig.json')
  setTimeout(() => URL.revokeObjectURL(url), 5000)
})
on('#load', () => $('#file').click())
$('#file').onchange = async (e) => {
  const file = e.target.files[0]
  if (!file) return
  try {
    if (file.size > 1300000) throw Error()
    const imported = parseRig(JSON.parse(await file.text()))
    snapshot()
    rig = imported
    save()
    refresh()
    toast('已载入绑定')
  } catch {
    toast('文件格式或数值有误')
  }
  e.target.value = ''
}
function zoom(z) {
  view.zoom = clamp(z, 0.7, 3.2)
  $('#zoom').textContent = Math.round(view.zoom * 100) + '%'
}
function resetView() {
  view.panX = view.panY = 0
  zoom(1)
}
on('#less', () => zoom(view.zoom - 0.1))
on('#more', () => zoom(view.zoom + 0.1))
on('#fit,#zoom', resetView)
on('#full', async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen()
    else await $('#stage').requestFullscreen()
  } catch {
    toast('请用浏览器全屏功能')
  }
})
on('.swatches button', (b) => {
  $('#stage').dataset.bg = b.dataset.bg
  mark('.swatches button', (el) => el === b)
})
overlay.onwheel = (e) => {
  e.preventDefault()
  if (!scene) return
  const r = overlay.getBoundingClientRect(),
    old = view.zoom
  zoom(old * Math.exp(-e.deltaY * 0.001))
  const ratio = ((old / view.zoom - 1) * dpr) / scene.scale
  view.panX += (e.clientX - r.left - r.width / 2) * ratio
  view.panY += (e.clientY - r.top - r.height / 2) * ratio
}
function aim(e) {
  const r = overlay.getBoundingClientRect()
  manual.x = clamp(((e.clientX - r.left) / r.width) * 2.5 - 1.25, -1, 1)
  manual.y = clamp(((e.clientY - r.top) / r.height) * 2.5 - 1.25, -1, 1)
  manual.gx = manual.x * 0.6
  manual.gy = manual.y * 0.45
}
overlay.onpointerdown = (e) => {
  if (!scene || e.button === 2) return
  overlay.setPointerCapture(e.pointerId)
  const data = { x: e.clientX, y: e.clientY, ...view, X: manual.x, Y: manual.y, scale: scene.scale / dpr }
  if (e.shiftKey || e.button === 1) {
    drag = { ...data, type: 'pan' }
    return
  }
  if (tab === 'rig') {
    if (!$('#mesh').checked) return
    const r = overlay.getBoundingClientRect()
    let i = -1,
      nearest = 12
    for (const [j, [x, y]] of loc.entries()) {
      if (part.id === 'crest' && j < 5) continue
      const d = Math.hypot(x / dpr + r.left - e.clientX, y / dpr + r.top - e.clientY)
      if (d < nearest) {
        i = j
        nearest = d
      }
    }
    if (i < 0) return
    snapshot()
    drag = { ...data, type: 'point', i: i * 2, before: shape().offset.slice() }
    return
  }
  if (mode === 'camera') return
  setMode('manual')
  drag = { ...data, type: 'turn' }
}
overlay.onpointermove = (e) => {
  if (!drag) {
    if (mode === 'follow') aim(e)
    return
  }
  const dx = (e.clientX - drag.x) / drag.scale,
    dy = (e.clientY - drag.y) / drag.scale
  if (drag.type === 'pan') {
    view.panX = drag.panX + dx
    view.panY = drag.panY + dy
  }
  if (drag.type === 'turn') {
    manual.x = clamp(drag.X + dx / 365, -1, 1)
    manual.y = clamp(drag.Y + dy / 310, -1, 1)
  }
  if (drag.type === 'point') {
    const i = drag.i,
      off = shape(true).offset
    const radius = part.id === 'crest' && i % 10 === 4 ? 4 : 0
    for (let j = i - radius; j <= i + radius; j += 2) {
      off[j] = clamp(drag.before[j] + dx, -150, 150)
      off[j + 1] = clamp(drag.before[j + 1] + dy, -150, 150)
    }
  }
}
overlay.onlostpointercapture = () => {
  if (drag?.type === 'point') save()
  drag = null
}
overlay.ondblclick = () => {
  if (tab !== 'rig' && mode === 'manual') manual.x = manual.y = manual.z = 0
}
function drawGrid() {
  ctx.clearRect(0, 0, overlay.width, overlay.height)
  loc = []
  if (!$('#mesh').checked) return
  const at = (i, j) => scene.point(part, i / 4, j / 4)
  ctx.lineWidth = 1.15 * dpr
  ctx.strokeStyle = '#3465f5b8'
  ctx.beginPath()
  for (let i = 0; i < 5; i++)
    for (let j = 0; j < 5; j++) {
      const a = at(j, i)
      loc.push(a)
      if (i) {
        ctx.moveTo(...a)
        ctx.lineTo(...at(j, i - 1))
      }
      if (j) {
        ctx.moveTo(...a)
        ctx.lineTo(...at(j - 1, i))
      }
    }
  ctx.stroke()
  ctx.fillStyle = '#356bff'
  ctx.lineWidth = 1.75 * dpr
  ctx.strokeStyle = '#fff'
  for (const [i, [x, y]] of loc.entries()) {
    ctx.fillStyle = part.id === 'crest' && i < 5 ? '#d67025' : '#356bff'
    ctx.beginPath()
    ctx.arc(x, y, (part.id === 'crest' && i >= 5 && i % 5 === 2 ? 5.6 : 4.5) * dpr, 0, 2 * Math.PI)
    ctx.fill()
    ctx.stroke()
  }
}
function address(b) {
  const url = new URL('/output' + b.dataset.out, location.origin)
  if ($('#showTails').checked) url.searchParams.set('shot', 'torso')
  $('#url').value = $('#open').href = url.href
  mark('[data-out]', (el) => el === b)
}
on('[data-out]', address)
$('#showTails').onchange = () => address($('[data-out].on'))
address($('[data-out]'))
on('#obs', () => $('#output').showModal())
on('#copy', async (b) => {
  try {
    await navigator.clipboard.writeText($('#url').value)
    b.textContent = '已复制'
    setTimeout(() => {
      b.innerHTML = icon('copy') + '复制地址'
      icons()
    }, 1800)
  } catch {
    $('#url').select()
    document.execCommand('copy')
  }
})
document.onkeydown = (e) => {
  if ($('#output').open || /INPUT|SELECT/.test(e.target.tagName)) return
  if (e.code === 'Space' && mode === 'sweep' && e.target.tagName !== 'BUTTON') {
    e.preventDefault()
    $('#samplePlay').click()
    return
  }
  if (e.ctrlKey && e.key === 'z') {
    e.preventDefault()
    restore(history, future)
  }
  if (e.ctrlKey && e.key === 'y') {
    e.preventDefault()
    restore(future, history)
  }
  if (tab !== 'rig' && /^[1-8]$/.test(e.key)) setExpression(+e.key - 1)
}
let count = 0,
  fpsStart = 0,
  pose = rest(),
  sent = 0
function update(now) {
  if (tab === 'rig') {
    pose = { ...rest(), x: (edit % 3) - 1, y: Math.floor(edit / 3) - 1 }
    if (part.role === 'mouth') {
      pose.mouth = part.id === 'seal' ? 0 : 0.7
      pose.smile = 0.52
    }
    if (part.id === 'hand') {
      pose.hand = 1
      pose.raise = 1
    }
  } else if (mode === 'sweep') {
    const flags = $('#beat').value + ':' + +$('#blink').checked + ':' + +$('#breath').checked
    if (flags !== previousFlags) {
      playback = beats[$('#beat').value].bake()
      previousFlags = flags
    }
    if (playing) scrub((playTime + (Math.max(0, now - lastTick) * playSpeed) / 1000) % 8)
    lastTick = now
    pose = playback(playTime)
  } else {
    const target =
      mode === 'camera'
        ? tracking.read(now)
        : mode === 'demo'
          ? demo(Math.max(0, (now - t0) / 1000))
          : { ...manual }
    if (target.hand === 1 && mode !== 'camera') target.rot = 0.32 * Math.sin(now * 0.007)
    pose = motion.advance(
      target,
      now,
      mode === 'camera' ? 20 : 16,
      $('#breath').checked,
      $('#blink').checked && mode !== 'camera',
      mode === 'camera' ? headResponse(cameraOptions.smoothing) : undefined,
    )
  }
  if (now - sent >= 15) {
    send({ kind: 'pose', p: pose })
    sent = now
  }
}
function framing() {
  if (
    (tab === 'rig' && part.id === 'crest') ||
    (mode === 'sweep' && by('beat').value === 'crest' && closeView)
  )
    return {
      ...view,
      zoom: view.zoom * (tab === 'rig' ? 2.17 : 1.93),
      panX: view.panX + (tab === 'rig' ? 143 : 98),
      panY: view.panY + 475,
    }
  // Keep the bottom row of the ribbon cage above the floating toolbar.
  // A local framing change preserves the user's camera for every other part.
  if (tab === 'rig' && ['ornament', 'clothShadow'].includes(part.role)) {
    const solo = $('#solo').checked
    return { ...view, zoom: view.zoom * (solo ? 1.82 : 1.38), panY: view.panY - (solo ? 571 : 520) }
  }
  if (mode !== 'sweep') return view
  if (['sidelock', 'bow', 'gravity', 'arch', 'inertia'].includes($('#beat').value) && closeView)
    return { ...view, zoom: view.zoom * 1.53, panY: view.panY + 207 }
  if ($('#beat').value === 'whorl' && closeView)
    return { ...view, zoom: view.zoom * 1.98, panY: view.panY + 365 }
  if (['dialogue', 'sideSpeech'].includes($('#beat').value) && closeView)
    return { ...view, zoom: view.zoom * 1.56, panY: view.panY + 119 }
  if ($('#beat').value === 'torso')
    return closeView
      ? { ...view, zoom: view.zoom * 1.42, panY: view.panY - 427 }
      : { ...view, zoom: view.zoom * halfShot.zoom, panY: view.panY + halfShot.panY }
  if ($('#beat').value === 'hair')
    return closeView
      ? { ...view, zoom: view.zoom * 1.34, panY: view.panY - 270 }
      : { ...view, zoom: view.zoom * 0.99, panY: view.panY - 62 }
  if (!closeView) return view
  return { ...view, zoom: view.zoom * 1.27, panY: view.panY + 146 }
}
function tick(now) {
  update(now)
  dpr = sizeCanvas(canvas)
  sizeCanvas(overlay)
  const layer = tab === 'rig' && $('#solo').checked
  const inspection = framing()
  scene = renderer.paint(
    pose,
    rig,
    layer
      ? { ...inspection, only: part.id, ignoreClips: part.ocular || part.role === 'mouth' }
      : debugPass
        ? { ...inspection, debugPass }
        : inspection,
  )
  if (tab === 'rig') drawGrid()
  if (tab === 'pose') {
    const p = mode === 'manual' ? manual : pose
    $('.marker').style.left = (p.x + 1) * 50 + '%'
    $('.marker').style.top = (p.y + 1) * 50 + '%'
    $('#yaw').textContent = Math.round(p.x * rig.turn * 35) + '°'
    $('#pitch').textContent = Math.round(-p.y * rig.tilt * 25) + '°'
    faceUI(p)
  }
  count++
  if (now - fpsStart > 750) {
    $('#fps').textContent = Math.round((count * 1000) / (now - fpsStart)) + ' FPS'
    count = 0
    fpsStart = now
  }
  requestAnimationFrame(tick)
}
function previews() {
  const prev = [canvas.width, canvas.height]
  canvas.width = canvas.height = 256
  all('.expressions canvas').forEach((c, i) => {
    renderer.paint({ ...rest(), ...preset(i) }, rig, { zoom: 1.56, panY: 163 })
    c.getContext('2d').drawImage(canvas, 0, 0, c.width, c.height)
  })
  ;[canvas.width, canvas.height] = prev
}
on('#getPart', () => {
  if (!renderer) return
  if (rig.groups[part.id]?.hidden || (part.source && rig.groups[part.source]?.hidden)) {
    toast('请先显示本层及其源部件')
    return
  }
  if (part.id === 'chin' && edit > 2) {
    toast('请先选择上排的抬头方向')
    return
  }
  const size = [canvas.width, canvas.height]
  canvas.width = 1800
  canvas.height = 2400
  renderer.paint(pose, rig, {
    origin: { x: 900, y: 74, scale: 1.51 },
    only: part.id,
    ignoreClips: part.ocular || part.role === 'mouth',
  })
  canvas.toBlob((blob) => {
    const url = URL.createObjectURL(blob)
    download(url, 'LinF-' + part.id + '-' + edit + '.png')
    setTimeout(() => URL.revokeObjectURL(url), 5000)
  })
  ;[canvas.width, canvas.height] = size
})
on('#photo', () => {
  if (!renderer) return
  renderer.paint(pose, rig, framing())
  download(canvas.toDataURL('image/png'), 'LinF.png')
})
for (const [x, y, r] of [
  [14, 69, 27],
  [87, 64, 30],
  [11, 36, 13],
  [22, 22, 14],
  [79, 80, 11],
  [83, 18, 20],
  [8, 77, 10],
  [73, 20, 10],
]) {
  const star = document.createElement('i')
  star.style.cssText = 'left:' + x + '%;top:' + y + '%;height:' + r + 'px;width:' + r + 'px'
  $('.stars').append(star)
}
refresh()
// Mirror the actual launch state for the sheet and review tabs. A single
// undo restores the previous binding, including a custom in-between preset.
if (history.length) save()
window.addEventListener('load', icons)
try {
  renderer = await createRenderer(canvas)
  previews()
  $('#loading').hidden = true
  stream()
  requestAnimationFrame(tick)
  // Background tabs may suspend RAF. Keep the live output fed where timers are available.
  setInterval(() => {
    if (document.hidden) update(performance.now())
  }, 32)
} catch (e) {
  $('#loading').textContent = e.message
}
window.addEventListener('pagehide', () => {
  if (tracking.active) tracking.stop()
  ws?.close()
})
