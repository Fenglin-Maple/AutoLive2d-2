import { clamp } from './rig.js'
// Paint expression paths into disjoint UV cells. Teeth and tongue are clipped by
// the mouth in the renderer, so they retain their form when the jaw moves.
export function ink(ctx, p) {
  ctx.clearRect(0, 0, 792, 866)
  ctx.save()
  ctx.translate(48, 48)
  ctx.shadowColor = '#ff997d'
  ctx.shadowBlur = 16
  ctx.fillStyle = 'rgba(255,255,255,.94)'
  ctx.beginPath()
  ctx.ellipse(0, -6, 10, 12, 0.68, 0, Math.PI * 2)
  ctx.fill()
  ctx.shadowBlur = 0
  ctx.fillStyle = '#cd766c'
  ctx.beginPath()
  ctx.ellipse(0, 17, 1.6, 4, -0.35, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
  ctx.fillStyle = '#6a4960'
  ctx.beginPath()
  ctx.moveTo(101, 74)
  ctx.bezierCurveTo(200, 34, 290, 23, 394, 48)
  ctx.bezierCurveTo(354, 53, 296, 36, 256, 41)
  ctx.quadraticCurveTo(181, 45, 101, 74)
  ctx.fill()

  // Catchlights sit on the cornea, moving less than the iris.
  ctx.save()
  ctx.translate(415, 0)
  for (const [x, y, r, t] of [
    [144, 36, 10, 9],
    [157, 42, 8, 8],
    [133, 47, 6, 5],
    [24, 123, 9, 6],
    [180, 122, 5, 5],
    [78, 27, 4, 4],
  ]) {
    ctx.fillStyle = '#ffffff'
    ctx.shadowBlur = 7
    ctx.shadowColor = '#d5edff'
    ctx.beginPath()
    ctx.ellipse(x, y, r, t, -0.33, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.restore()
  ctx.save()
  ctx.translate(424, 182)
  const eyelid = ctx.createLinearGradient(20, 0, 274, 0)
  eyelid.addColorStop(0, '#b5655722')
  eyelid.addColorStop(0.47, '#a54748d4')
  eyelid.addColorStop(1, '#c9786842')
  ctx.fillStyle = eyelid
  ctx.beginPath()
  ctx.moveTo(13, 77)
  ctx.bezierCurveTo(63, 16, 193, -14, 285, 58)
  ctx.bezierCurveTo(190, -6, 67, 27, 13, 77)
  ctx.fill()
  ctx.restore()
  const o = clamp(p.mouth),
    smile = clamp(p.smile, -0.57, 1),
    round = clamp(p.round)
  const w = (51 + 54 * smile + 19 * o) * (1 - 0.56 * round)
  const height = 116 * o ** 0.84,
    corner = 24 * smile + 1.8
  function outside() {
    ctx.beginPath()
    ctx.moveTo(-w, -corner)
    ctx.bezierCurveTo(
      -w * 0.65,
      corner * 0.44 - height * 0.16,
      w * 0.65,
      corner * 0.44 - height * 0.16,
      w,
      -corner,
    )
  }
  function inside() {
    ctx.bezierCurveTo(
      0.7 * w,
      corner * 0.44 + height * 1.1,
      -0.7 * w,
      corner * 0.44 + height * 1.1,
      -w,
      -corner,
    )
  }
  for (const [i, x, y] of [
    [0, 0, 120],
    [1, 0, 370],
    [2, 0, 620],
    [3, 398, 370],
  ]) {
    ctx.save()
    ctx.translate(x + 192, y + 94)
    ctx.beginPath()
    ctx.rect(-191, -93, 382, 238)
    ctx.clip()
    if (i === 0 && o > 0.003) {
      const grad = ctx.createLinearGradient(0, -12, 0, height + 12)
      grad.addColorStop(0, '#791f34')
      grad.addColorStop(1, '#df7d78')
      ctx.fillStyle = grad
      outside()
      inside()
      ctx.closePath()
      ctx.fill()
    }
    if (i === 1) {
      ctx.fillStyle = '#ff9990'
      ctx.beginPath()
      ctx.ellipse(0, height * 0.86, w * 0.93, height * 0.42, 0, 0, Math.PI * 2)
      ctx.fill()
    }
    if (i === 2) {
      ctx.fillStyle = '#fff9ef'
      ctx.beginPath()
      ctx.ellipse(0, -height * 0.15 - 9, w * 1.08, Math.min(35, height * 0.43), 0, 0, Math.PI * 2)
      ctx.fill()
    }
    if (i === 3) {
      outside()
      ctx.lineWidth = 4.6
      ctx.lineCap = 'round'
      ctx.strokeStyle = '#a24146'
      ctx.stroke()
      if (o > 0.02) {
        ctx.beginPath()
        ctx.moveTo(w, -corner)
        inside()
        ctx.lineWidth = 2.7
        ctx.strokeStyle = '#b45656'
        ctx.stroke()
      }
      ctx.fillStyle = '#ffffffd8'
      ctx.beginPath()
      ctx.ellipse(-3, height * 0.83 + 13 + corner * 0.2, 10, 3, 0, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.restore()
  }
}
