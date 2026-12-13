// The overlay video sheet and the diagnostic page share one immutable set
// of measurements. Views marked holdout did not enter the least squares fit.
export async function fitProof(out) {
  const data = await (await fetch('/guides/fit.json')).json()
  const rows = data.rows
  const pictures = await Promise.all(
    rows.map(async (r) => {
      const img = new Image()
      img.src = r.src
      await img.decode()
      return img
    }),
  )
  const w = 520,
    h = 478
  out.width = w * 4
  out.height = h * 3 + 134
  const c = out.getContext('2d')
  c.fillStyle = '#101c33'
  c.fillRect(0, 0, out.width, out.height)
  c.font = 'bold 39px "Microsoft YaHei",sans-serif'
  c.fillStyle = 'white'
  c.fillText('LinF  /  多角度头部拟合', 34, 59)
  c.font = '24px "Microsoft YaHei",sans-serif'
  c.fillStyle = '#bcd5fa'
  c.fillText('7 张拟合    ·    4 张留出检验    ·    误差单位为原图像素', 36, 105)
  c.fillStyle = '#ffa362'
  c.fillText('＋  白模标注', 1180, 76)
  c.fillStyle = '#c099fc'
  c.fillText('V3 投影', 1440, 76)
  c.fillStyle = '#53e6d5'
  c.fillText('V4 投影', 1650, 76)
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i],
      cx = (i % 4) * w,
      cy = 134 + Math.floor(i / 4) * h
    c.save()
    c.translate(cx, cy)
    c.fillStyle = '#293e5a'
    c.beginPath()
    c.roundRect(9, 6, w - 18, h - 12, 16)
    c.fill()
    c.clip()
    c.save()
    c.translate(16, 9)
    c.scale(0.53, 0.53)
    c.drawImage(pictures[i], 0, 0)
    const line = (path, col, dash = []) => {
      c.beginPath()
      c.setLineDash(dash)
      for (let j = 0; j < path.length; j++) {
        const [x, y] = path[j]
        if (!j) c.moveTo(x, y)
        else c.lineTo(x, y)
      }
      c.strokeStyle = col
      c.lineWidth = 4.4
      c.stroke()
      c.setLineDash([])
    }
    for (const [key, color] of [
      ['old', '#a358ea'],
      ['fit', '#007b76'],
    ]) {
      const p = row[key]
      const contour = p.profile.filter((_, i) => !(i % 2)).concat(p.profile.filter((_, i) => i % 2).reverse())
      line(
        contour.filter((q) => q[1] >= Math.min(...row.jaw.map((x) => x[1])) - 15),
        color,
        key === 'old' ? [7, 6] : [],
      )
      for (const id of ['L', 'R', 'lip', 'chin']) {
        const pt = p.points[id]
        if (!pt) continue
        c.beginPath()
        c.arc(...pt, key === 'old' ? 12 : 8, 0, Math.PI * 2)
        c.lineWidth = 3.5
        c.strokeStyle = color
        c.stroke()
      }
    }
    for (const [x, y] of row.jaw) {
      c.fillStyle = '#fa8439'
      c.beginPath()
      c.arc(x, y, 4.5, 0, Math.PI * 2)
      c.fill()
    }
    for (const id of ['L', 'R', 'lip', 'chin']) {
      if (!row[id]) continue
      const [x, y] = row[id]
      line(
        [
          [x - 10, y],
          [x + 10, y],
        ],
        '#ed641d',
      )
      line(
        [
          [x, y - 10],
          [x, y + 10],
        ],
        '#ed641d',
      )
    }
    c.restore()
    c.fillStyle = '#12243aef'
    c.fillRect(0, h - 77, w, 77)
    c.font = 'bold 23px "Microsoft YaHei", sans-serif'
    c.fillStyle = 'white'
    c.fillText(row.name, 27, h - 35)
    c.font = '19px "Microsoft YaHei",sans-serif'
    c.fillStyle = '#abd9e8'
    c.fillText(
      '点位 ' + row.fit.metrics.points.toFixed(2) + '     下颌 ' + row.fit.metrics.jaw.toFixed(2),
      w - 258,
      h - 35,
    )
    c.fillStyle = row.set === 'train' ? '#375dda' : '#047b73'
    c.beginPath()
    c.roundRect(21, 22, 89, 40, 9)
    c.fill()
    c.fillStyle = 'white'
    c.fillText(row.set === 'train' ? '拟合' : '留出', 46, 49)
    c.restore()
  }
  c.save()
  c.translate(w * 3 + 25, h * 2 + 141)
  c.fillStyle = '#1e3654'
  c.beginPath()
  c.roundRect(0, 0, w - 42, h - 14, 18)
  c.fill()
  c.fillStyle = 'white'
  c.font = 'bold 28px "Microsoft YaHei",sans-serif'
  c.fillText('留出组 · 均方根误差', 31, 67)
  c.font = '22px "Microsoft YaHei",sans-serif'
  c.fillStyle = '#bbd7f5'
  c.fillText('指标', 34, 133)
  c.fillText('V3', 224, 133)
  c.fillText('V4', 362, 133)
  for (const [i, label, key] of [
    [0, '标记点', 'points'],
    [1, '下颌轮廓', 'jaw'],
  ]) {
    const y = 193 + i * 61
    c.fillStyle = 'white'
    c.fillText(label, 34, y)
    c.fillText(data.holdout.old[key].toFixed(2), 211, y)
    c.fillStyle = '#5ce3cf'
    c.fillText(data.holdout.fit[key].toFixed(2), 351, y)
  }
  c.fillStyle = '#bad1ea'
  c.font = '19px "Microsoft YaHei",sans-serif'
  c.fillText('标记点包含眼心、唇心及下巴。', 33, 334)
  c.fillText('姿态按鼻尖估计，鼻尖不计入评分。', 33, 370)
  c.fillText('参考图为生成的白模，角度未经标定。', 33, 406)
  c.restore()
}
