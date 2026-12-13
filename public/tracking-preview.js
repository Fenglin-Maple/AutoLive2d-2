// A single opaque surface. The live <video> is detached from the page.
// Camera pixels can enter this canvas only while the current session
// requests them. Remember points for an immediate repaint on opt-out.
export function paintTracking(ctx, sample, lines, mirror, frame = null) {
  const { width: w, height: h } = ctx.canvas
  ctx.fillStyle = '#000'
  ctx.fillRect(0, 0, w, h)
  if (!sample) return
  const { face, hand, width, height } = sample
  const scale = Math.min(w / width, h / height)
  const sw = width * scale,
    sh = height * scale
  ctx.save()
  try {
    ctx.translate((w + (mirror ? sw : -sw)) / 2, (h - sh) / 2)
    if (mirror) ctx.scale(-1, 1)
    if (frame) ctx.drawImage(frame, 0, 0, sw, sh)

    function scatter(points, connections, color, radius) {
      if (!points?.length) return
      const x = (i) => points[2 * i] * sw,
        y = (i) => points[2 * i + 1] * sh
      ctx.beginPath()
      for (const { start, end } of connections ?? []) {
        if (Math.max(start, end) * 2 >= points.length) continue
        ctx.moveTo(x(start), y(start))
        ctx.lineTo(x(end), y(end))
      }
      ctx.strokeStyle = color
      ctx.lineWidth = radius * 0.86
      ctx.stroke()
      ctx.beginPath()
      for (let i = 0; i < points.length / 2; i++) {
        ctx.moveTo(x(i) + radius, y(i))
        ctx.arc(x(i), y(i), radius, 0, 2 * Math.PI)
      }
      ctx.fillStyle = color
      ctx.fill()
    }
    scatter(face, lines?.face, frame ? '#72ffec' : '#70ecff', 1.85)
    scatter(hand, lines?.hand, '#ffca71', 4.1)
  } finally {
    ctx.restore()
  }
}

export function trackingPreview(canvas, toggle, rate, settings) {
  const ctx = canvas.getContext('2d', { alpha: false })
  let sample,
    lines,
    active = false,
    count = 0,
    since,
    lag = 0,
    consent = false
  const draw = (frame) =>
    paintTracking(ctx, sample, lines, settings.mirror, active && consent && toggle.checked ? frame : null)
  function reset(topology = null) {
    active = !!topology
    lines = topology
    sample = null
    consent = false
    toggle.checked = false
    toggle.disabled = !active
    count = lag = 0
    since = performance.now()
    rate.textContent = '— 帧/秒'
    draw()
  }
  toggle.onchange = () => {
    consent = active && toggle.checked
    draw()
  }
  reset()
  return {
    reset,
    get mode() {
      if (!active || !canvas.getClientRects().length) return 'off'
      return consent && toggle.checked ? 'image' : 'points'
    },
    update(data, now) {
      count++
      lag += Math.max(0, now - data.t)
      if (now - since >= 700) {
        rate.textContent =
          Math.round((count * 1000) / (now - since)) + ' 帧/秒 · ' + Math.round(lag / count) + ' ms'
        since = now
        count = lag = 0
      }
      if (!active) return
      sample = {
        face: data.points,
        hand: settings.withHand ? data.fingers : null,
        width: data.width,
        height: data.height,
      }
      draw(data.frame)
    },
    redraw() {
      if (sample && !settings.withHand) sample.hand = null
      draw()
    },
  }
}
