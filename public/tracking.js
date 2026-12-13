import { clamp, rest } from './rig.js'
export function mapFace(info, zero, gain = 1, mirror = true) {
  const { yaw, pitch, roll, b } = info
  const dir = mirror ? -1 : 1
  const avg = (a, c) => ((b[a] || 0) + (b[c] || 0)) / 2
  const open = (q) => clamp(1 - 1.5 * Math.max(0, q - 0.067))
  const l = open(b.eyeBlinkLeft || 0),
    r = open(b.eyeBlinkRight || 0)
  const smile = avg('mouthSmileLeft', 'mouthSmileRight')
  const frown = avg('mouthFrownLeft', 'mouthFrownRight')
  // Preserve left/right coupling, including the mirror switch.
  const pair = (name) => [b[name + 'Left'] || 0, b[name + 'Right'] || 0]
  const diff = (name) => {
    const [L, R] = pair(name)
    return (mirror ? 1 : -1) * (R - L)
  }
  const tension = (i) => clamp((pair('eyeSquint')[i] - 0.06) * 1.42 + 0.52 * pair('cheekSquint')[i])
  return {
    cheek: clamp(avg('cheekSquintLeft', 'cheekSquintRight') * 1.5 + 0.36 * smile),
    squintL: tension(mirror ? 0 : 1),
    squintR: tension(mirror ? 1 : 0),
    arch: clamp((diff('browOuterUp') - diff('browDown')) * 1.74, -1, 1),
    corner: clamp((diff('mouthSmile') - diff('mouthFrown')) * 1.85, -1, 1),
    x: clamp(dir * (yaw - zero.yaw) * 2.26 * gain, -1, 1),
    y: clamp((pitch - zero.pitch) * 2.75 * gain, -1, 1),
    z: clamp(-dir * (roll - zero.roll) * 2.5 * gain, -1, 1),
    l: mirror ? l : r,
    r: mirror ? r : l,
    press: clamp(
      Math.max(
        ((b.mouthClose || 0) - 0.025) * 2.45,
        (avg('mouthPressLeft', 'mouthPressRight') - 0.08) * 2.15,
      ),
    ),
    spread: clamp(avg('mouthStretchLeft', 'mouthStretchRight') * 2.18),
    slide: clamp((mirror ? 1 : -1) * ((b.jawRight || 0) - (b.jawLeft || 0)) * 2.7, -1, 1),
    mouth: clamp(((b.jawOpen || 0) - (zero.jaw || 0) - 0.012) * 2.45),
    round: clamp((b.mouthPucker || 0) * 1.65 + (b.mouthFunnel || 0) * 1.4),
    smile: clamp(0.18 + smile * 1.28 - frown * 1.8, -0.8, 1),
    brow: clamp(
      (b.browInnerUp || 0) * 1.2 +
        0.41 * avg('browOuterUpLeft', 'browOuterUpRight') -
        avg('browDownLeft', 'browDownRight') * 1.4,
      -1,
      1,
    ),
    gx:
      dir *
      clamp((avg('eyeLookInLeft', 'eyeLookOutRight') - avg('eyeLookInRight', 'eyeLookOutLeft')) * 2.8, -1, 1),
    gy: clamp(
      (avg('eyeLookDownLeft', 'eyeLookDownRight') - avg('eyeLookUpLeft', 'eyeLookUpRight')) * 3,
      -1,
      1,
    ),
  }
}
export function mapHand(h, mirror) {
  const d = (i) => Math.hypot(h[i].x - h[0].x, h[i].y - h[0].y)
  const extended = (i) => d(i) > d(i - 2) * 1.13
  const vx = (mirror ? -1 : 1) * (h[0].x - 0.5)
  const side = vx > 0 ? 1 : -1
  const v = extended(8) && extended(12) && !extended(16) && !extended(20)
  return {
    side,
    hand: v ? 2 : 1,
    hx: side * clamp(Math.abs(vx) * 1210, 210, 458),
    hy: clamp(333 + h[0].y * 847, 542, 1180),
    rot: clamp(Math.atan2((mirror ? -1 : 1) * (h[9].x - h[0].x), h[0].y - h[9].y), -0.68, 0.68),
  }
}
export function tracker(video, status) {
  let worker,
    stream,
    last,
    zero,
    result,
    lastFace = 0,
    lastHand = 0,
    gesture = null,
    busy = false,
    callback = 0,
    started = false,
    session = 0,
    timer = 0,
    prevTime = -1
  const settings = { mirror: true, withHand: false, gain: 1 }
  const release = () => {
    started = false
    session++
    prevTime = -1
    clearInterval(timer)
    if (callback) video.cancelVideoFrameCallback(callback)
    worker?.terminate()
    worker = null
    stream?.getTracks().forEach((t) => t.stop())
    stream = null
    video.srcObject = null
    result = last = zero = gesture = null
    busy = false
    lastFace = lastHand = 0
  }
  function fail(message) {
    release()
    status('error', message)
  }
  function stop() {
    release()
    status('off', '摄像头已关闭')
  }
  function tick() {
    if (!started || busy || !worker || video.readyState < 2 || prevTime === video.currentTime) return
    prevTime = video.currentTime
    const now = performance.now()
    busy = true
    const w = worker
    createImageBitmap(video)
      .then((image) => {
        if (w !== worker) {
          image.close()
          return
        }
        w.postMessage({ type: 'frame', image, t: now, withHand: settings.withHand }, [image])
      })
      .catch((e) => {
        if (worker === w) fail(e.message)
      })
  }
  function calibrate() {
    if (!last || performance.now() - lastFace > 500) return false
    zero = { yaw: last.yaw, pitch: last.pitch, roll: last.roll, jaw: last.b.jawOpen }
    return true
  }
  async function start() {
    if (started) return
    started = true
    const current = ++session
    status('loading', '正在请求摄像头…')
    try {
      const media = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 } },
      })
      if (current !== session) {
        media.getTracks().forEach((t) => t.stop())
        return
      }
      stream = media
      stream.getVideoTracks()[0].onended = () => fail('摄像头已断开')
      video.srcObject = stream
      await video.play()
      if (current !== session) return
      status('loading', '正在载入本地模型…')
      worker = new Worker('/vision-worker.js')
      worker.onerror = (e) => fail(e.message || '本地追踪器启动失败')
      worker.onmessage = ({ data }) => {
        if (data.type === 'error') return fail(data.message)
        if (data.type === 'ready') {
          status('ready', '请正视镜头')
          if (video.requestVideoFrameCallback) {
            const next = () => {
              if (current === session) {
                tick()
                callback = video.requestVideoFrameCallback(next)
              }
            }
            next()
          }
          // An invisible preview can stop receiving compositor callbacks.
          timer = setInterval(tick, 40)
          return
        }
        busy = false
        const now = performance.now()
        if (data.info) {
          last = data.info
          lastFace = now
          if (!zero) calibrate()
          result = mapFace(last, zero, settings.gain, settings.mirror)
        }
        if (data.hand) {
          lastHand = now
          gesture = mapHand(data.hand, settings.mirror)
        }
        status(
          'ready',
          now - lastFace < 500 && last
            ? '面部追踪中' + (settings.withHand && gesture && now - lastHand < 200 ? ' · 已检测到手' : '')
            : '等待面部入镜',
        )
      }
      worker.postMessage({ type: 'init' })
    } catch (e) {
      if (current === session)
        fail(
          e.name === 'NotAllowedError'
            ? '无法访问摄像头，请在浏览器中允许使用摄像头。'
            : e.name === 'NotFoundError'
              ? '没有检测到摄像头'
              : e.message,
        )
    }
  }
  function read(now) {
    const out = rest()
    if (result && now - lastFace < 480) Object.assign(out, result)
    if (settings.withHand && gesture && now - lastHand < 220) Object.assign(out, gesture)
    return out
  }
  return {
    start,
    stop,
    read,
    calibrate,
    settings,
    get active() {
      return started
    },
  }
}
