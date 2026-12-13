// Small accents share an atlas; the painted lip and oral sprites live in their own sheets.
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
  ctx.bezierCurveTo(350, 56, 299, 39, 256, 43)
  ctx.quadraticCurveTo(181, 47, 101, 74)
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
}
