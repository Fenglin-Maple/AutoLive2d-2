import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { trackingPreview } from '../public/tracking-preview.js'
import {
  headResponse,
  SampleClock,
  tuning,
  trackingProfiles,
  trackingProfile,
} from '../public/capture-settings.js'
import { mapFace, tracker } from '../public/tracking.js'
import { Motion } from '../public/motion.js'
import { rest } from '../public/rig.js'

function monitor() {
  const calls = [],
    settings = { mirror: true, withHand: true, ...tuning() }
  const canvas = { width: 640, height: 480, getContext: () => ctx, getClientRects: () => [1] }
  const ctx = { canvas }
  for (const op of [
    'fillRect',
    'save',
    'restore',
    'translate',
    'scale',
    'drawImage',
    'moveTo',
    'lineTo',
    'arc',
    'beginPath',
    'fill',
    'stroke',
  ]) {
    ctx[op] = (...args) => calls.push([op, ...args])
  }
  const toggle = { checked: true },
    rate = {}
  const preview = trackingPreview(canvas, toggle, rate, settings)
  function consent(enabled) {
    toggle.checked = enabled
    toggle.onchange()
  }
  return { calls, canvas, toggle, settings, preview, rate, consent }
}
const topology = { face: [{ start: 0, end: 1 }], hand: [] }
const packet = {
  t: 123,
  width: 1280,
  height: 720,
  points: Float32Array.of(0.25, 0.5, 0.75, 0.375),
  fingers: Float32Array.of(0.25, 0.5),
  frame: {},
}
test('only explicit, live preview consent can draw camera pixels; a late frame cannot reveal them', () => {
  const { calls, toggle, preview, canvas, consent, settings } = monitor()
  assert.equal(toggle.checked, false)
  assert.equal(toggle.disabled, true)
  assert.equal(preview.mode, 'off')
  preview.reset(topology)
  assert.equal(preview.mode, 'points')
  toggle.checked = true // restored form state is not a new opt-in
  preview.update(packet, 130)
  assert.ok(!calls.some(([op]) => op === 'drawImage'))
  assert.ok(calls.some(([op]) => op === 'scale'))
  assert.equal(calls.filter(([op]) => op === 'arc').length, 3)
  consent(true)
  calls.length = 0
  assert.equal(preview.mode, 'image')
  preview.update(packet, 142)
  assert.deepEqual(
    calls.find((q) => q[0] === 'drawImage'),
    ['drawImage', packet.frame, 0, 0, 640, 360],
  )
  assert.deepEqual(
    calls.find((q) => q[0] === 'translate'),
    ['translate', 640, 60],
  )
  calls.length = 0
  consent(false)
  assert.deepEqual(calls[0], ['fillRect', 0, 0, 640, 480])
  preview.update(packet, 160)
  assert.equal(
    calls.some(([op]) => op === 'drawImage'),
    false,
  )
  settings.mirror = false
  settings.withHand = false
  calls.length = 0
  preview.redraw()
  assert.equal(calls.filter(([op]) => op === 'arc').length, 2)
  assert.equal(
    calls.some(([op]) => op === 'scale'),
    false,
  )
  calls.length = 0
  preview.update({ ...packet, points: null }, 210)
  assert.equal(
    calls.some(([op]) => op === 'arc'),
    false,
  )
  consent(true)
  canvas.getClientRects = () => []
  assert.equal(preview.mode, 'off')
  calls.length = 0
  preview.reset()
  assert.deepEqual(calls, [['fillRect', 0, 0, 640, 480]])
  assert.equal(toggle.checked, false)
  preview.reset(topology)
  preview.update(packet, 500)
  assert.equal(
    calls.some(([op]) => op === 'drawImage'),
    false,
  )
})
test('only four numeric tuning values survive reload, never the camera or its preview preference', () => {
  const html = readFileSync(new URL('../public/index.html', import.meta.url), 'utf8')
  assert.doesNotMatch(html, /<video\b/)
  assert.match(html, /id="showCamera"[^>]*autocomplete="off"[^>]*disabled/)
  for (const [id, profile] of Object.entries(trackingProfiles)) {
    assert.equal(trackingProfile(profile), id)
    assert.deepEqual(
      tuning({ ...profile, showCamera: true, mirror: false, withHand: true, raw: true }),
      profile,
    )
    assert.ok(html.includes('data-capture="' + id + '"'))
  }
  assert.deepEqual(tuning({ fps: 240, gain: -2, expression: NaN, smoothing: '1' }), trackingProfiles.balanced)
  assert.equal(trackingProfile(tuning({ fps: 24 })), 'custom')
})
test('the sampling clock respects camera throughput, fractional rates, live changes and pauses', () => {
  for (const source of [15, 24, 30, 60, 120])
    for (const fps of [15, 24, 30, 60]) {
      const clock = new SampleClock()
      let count = 0
      for (let i = 0; i < source * 4; i++) count += Number(clock.accept((i * 1000) / source, fps))
      assert.equal(count, 4 * Math.min(source, fps), [source, fps].join('/'))
    }
  const clock = new SampleClock()
  assert.ok(clock.accept(0, 15))
  assert.ok(!clock.accept(20, 15))
  assert.ok(clock.accept(22, 60))
  assert.ok(clock.accept(2156, 60))
  assert.ok(!clock.accept(2157, 60))
})
test('head and expression gain stay independent, preserving eye closure and gaze', () => {
  const p = {
    yaw: 0.14,
    pitch: 0.08,
    roll: 0.03,
    b: { eyeBlinkRight: 0.81, eyeLookUpRight: 0.35, mouthSmileLeft: 0.4, jawOpen: 0.22, browInnerUp: 0.2 },
  }
  const zero = { yaw: 0, pitch: 0, roll: 0 }
  const base = mapFace(p, zero),
    head = mapFace(p, zero, 1.4),
    emote = mapFace(p, zero, 1, true, 1.4)
  for (const k of ['x', 'y', 'z']) {
    assert.equal(base[k], emote[k])
    assert.ok(Math.abs(head[k]) > Math.abs(base[k]))
  }
  for (const k of ['brow', 'mouth', 'smile']) {
    assert.equal(base[k], head[k])
    assert.ok(emote[k] > base[k])
  }
  for (const k of ['gx', 'gy', 'l', 'r']) assert.equal(base[k], emote[k])
  assert.equal(mapFace({ ...p, b: {} }, zero, 1, true, 1.8).smile, 0.18)
})
test('angle smoothing has time-based response and does not slow the eyelids or mouth', () => {
  const pose = { ...rest(), x: 0.8, y: 0.6, z: -0.4, l: 0, mouth: 0.65 }
  const run = (fps, profile) => {
    const motion = new Motion()
    for (let j = 1; j <= fps / 10; j++)
      motion.advance(pose, (j * 1000) / fps, 20, false, false, headResponse(profile.smoothing))
    return motion.pose
  }
  const { balanced, responsive, steady } = trackingProfiles
  assert.equal(headResponse(balanced.smoothing), 20)
  const normal = run(60, balanced),
    fast = run(60, responsive),
    quiet = run(60, steady)
  assert.ok(fast.x > normal.x && normal.x > quiet.x)
  for (const k of ['l', 'mouth']) {
    assert.equal(normal[k], fast[k])
    assert.equal(normal[k], quiet[k])
  }
  for (const p of Object.values(trackingProfiles))
    for (const k of ['x', 'y', 'z']) {
      assert.ok(Math.abs(run(30, p)[k] - run(120, p)[k]) < 1e-6)
    }
})
test('stopping and disconnecting release the camera and a stale session cannot publish frames', async (t) => {
  const { preview, consent, settings, toggle } = monitor()
  const workers = []
  const old = globalThis.Worker
  globalThis.Worker = class {
    constructor() {
      workers.push(this)
    }
    postMessage() {}
    terminate() {}
  }
  const video = { play: async () => {}, readyState: 0 }
  let stopped = 0,
    closed = 0
  const device = () => {
    const track = {
      stop() {
        stopped++
      },
    }
    return { getTracks: () => [track], getVideoTracks: () => [track] }
  }
  const controller = tracker(video, () => {}, settings, preview)
  t.after(() => {
    controller.stop()
    if (old) globalThis.Worker = old
    else delete globalThis.Worker
  })
  const a = device(),
    b = device()
  await controller.start(async (opts) => {
    assert.equal(opts.audio, false)
    return a
  })
  workers[0].onmessage({ data: { type: 'ready', lines: topology } })
  consent(true)
  controller.stop()
  assert.equal(toggle.checked, false)
  assert.equal(stopped, 1)
  await controller.start(async () => b)
  workers[1].onmessage({ data: { type: 'ready', lines: topology } })
  a.getTracks()[0].onended()
  workers[0].onmessage({
    data: {
      type: 'pose',
      frame: {
        close() {
          closed++
        },
      },
    },
  })
  assert.equal(closed, 1)
  assert.equal(controller.active, true)
  assert.equal(preview.mode, 'points')
  consent(true)
  const frame = {
    close() {
      closed++
    },
  }
  workers[1].onmessage({
    data: { ...packet, frame, info: { yaw: 0, roll: 0, pitch: 0, b: { jawOpen: 0.03 } } },
  })
  const pose = controller.read(performance.now())
  for (const key of ['frame', 'fingers', 'points', 'info', 'preview', 'showCamera']) assert.ok(!(key in pose))
  assert.equal(closed, 2)
  b.getTracks()[0].onended()
  assert.equal(controller.active, false)
  assert.equal(video.srcObject, null)
  assert.equal(toggle.checked, false)
  assert.equal(stopped, 2)
})
