import { ornaments } from './wardrobe.js'
import { uniformBox, uniformUV } from './torso.js'
import { locks } from './fringe.js'
import { maps } from './relief.js'
// Each entry owns its source window and its own nine poses and 5×5 correction cage.
// Cuts that share an attachment use the same UV-to-model transform at the joint.
export const parts = []
const add = (group, id, name, atlas, box, uv, n, m, extra = {}) =>
  parts.push({ id, name, group, atlas, box, uv, n, m, ...extra })
const sides = [
  [-1, 'L', '左'],
  [1, 'R', '右'],
]
const mirror = ([x, y, w, h]) => [-x - w, y, w, h]
const both = (group, id, label, atlas, box, uv, n, m, extra = {}) => {
  for (const [side, key, cn] of sides)
    add(group, id + key, cn + label, atlas, side < 0 ? box : mirror(box), uv, n, m, {
      side,
      mirror: side > 0,
      role: id,
      ...extra,
    })
}
function cut(group, id, label, texture, source, base, r, n, m, extra = {}) {
  const [x0, y0, w, h] = base,
    [X, Y, W, H] = source
  const [l, t, rgt, b] = r
  const box = [x0 + ((l - X) * w) / W, y0 + ((t - Y) * h) / H, ((rgt - l) * w) / W, ((b - t) * h) / H]
  add(group, id, label, texture, box, r, n, m, extra)
}
function tail(id, name, l, r, side) {
  cut('后发', id, name, 'back', [0, 0, 1122, 1402], [-555, 95, 1110, 1639], [l, 0, r, 1402], 14, 38, {
    role: 'tail',
    write: 32,
    side,
  })
}
tail('back', '后发 · 内侧', 241, 881, 0)
tail('backL', '后发 · 左发尾', 0, 244, -1)
tail('backR', '后发 · 右发尾', 878, 1122, 1)
add('后发', 'crown', '后脑 · 发壳', 'crown', [-415, -16, 830, 804], null, 32, 32, { write: 32 })
both('后发', 'trailing', '肩后长发 · 外束', 'longpair', [-339, 241, 107, 1058], maps.long[0].uv, 10, 36, {
  mirror: false,
  write: 32,
})
parts.at(-1).uv = maps.long[1].uv
cut('身体', 'mantleShadow', '肩后 · 发上投影', 'body', uniformUV, uniformBox, [0, 108, 1448, 1086], 48, 48, {
  source: 'body',
  effect: 80,
  clip: 32,
})
function uniform(id, label, uv) {
  cut('身体', id, label, 'body', uniformUV, uniformBox, uv, id === 'neck' ? 12 : 48, id === 'neck' ? 8 : 48, {
    role: 'body',
  })
}
uniform('body', '水手服与肩部', [0, 108, 1448, 1086])
uniform('neck', '颈部', [620, 0, 828, 111])
add('身体', 'shadow', '下巴投影', 'ink', [-215, 650, 430, 178], [0, 0, 4, 4], 48, 10, { effect: 3, clip: 4 })
for (const { id, name, kind, side, uv, patch } of ornaments) {
  const rows = kind === 'tail' ? 19 : 9
  const common = { patch, kind, side }
  cut('身体', id + 'Shadow', name + ' · 衣上投影', 'body', uniformUV, uniformBox, uv, 8, rows, {
    ...common,
    role: 'clothShadow',
    source: id,
    effect: 82,
    clip: 4,
  })
  cut('身体', id, name, 'body', uniformUV, uniformBox, uv, 8, rows, { ...common, role: 'ornament' })
}
const frontBox = [-386, 185, 237, 1156]
const frontUV = (side) => (side < 0 ? [351, 0, 665, 1402] : [793, 0, 1107, 1402])
for (const [side, key, cn] of sides) {
  add(
    '身体',
    'lockShadow' + key,
    cn + '侧长发 · 衣领投影',
    'locks',
    side < 0 ? frontBox : mirror(frontBox),
    frontUV(side),
    12,
    32,
    {
      side,
      role: 'lockShadow',
      source: side < 0 ? 'left' : 'right',
      effect: 81,
      clip: 4,
    },
  )
}
for (const [side, key, cn] of sides) {
  const box = frontBox
  add(
    '后发',
    side < 0 ? 'left' : 'right',
    cn + '肩前长发',
    'locks',
    side < 0 ? box : mirror(box),
    frontUV(side),
    12,
    32,
    { side, role: 'lock' },
  )
}
both('后发', 'temple', '鬓发', 'temples', [-357, 176, 198, 513], [6, 228, 326, 992], 12, 24, {
  mirror: false,
})
parts.at(-1).uv = [537, 228, 855, 992]
both('后发', 'silk', '侧浮发', 'silk', [-370, 252, 121, 474], maps.silk[0].uv, 10, 28, { mirror: false })
parts.at(-1).uv = maps.silk[1].uv
add('脸部', 'face', '面部 · 颅骨轮廓', 'face', [-271, 96, 542, 670], [366, 215, 869, 737], 40, 80, {
  effect: 1,
  write: 1,
})
add('脸部', 'chin', '下颌 · 底面', 'ink', [-273, 618, 546, 145], [0, 0, 4, 4], 36, 14, { effect: 2, clip: 1 })
both('脸部', 'ear', '耳', 'ears', [-280, 485, 89, 136], [39, 234, 246, 541], 12, 16, { mirror: false })
parts.at(-1).uv = [1095, 234, 1304, 541]
both('脸部', 'flush', '脸颊 · 腮红', 'ink', [-226, 534, 147, 127], [0, 0, 4, 4], 12, 10, {
  effect: 4,
  clip: 1,
})
both('脸部', 'socket', '眼窝 · 柔影', 'ink', [-223, 442, 220, 174], [0, 0, 4, 4], 16, 10, {
  effect: 60,
  clip: 1,
})
add('脸部', 'bridge', '鼻梁 · 侧面与鼻底', 'ink', [-48, 506, 96, 161], [0, 0, 4, 4], 12, 18, {
  effect: 61,
  clip: 1,
})
// Stencil bits 1 skin / 2 left eye / 4 torso / 8 right eye / 16 mouth / 32 rear hair.
for (const [side, key, cn] of sides) {
  const mask = side < 0 ? 2 : 8
  const ocular = (role, label, atlas, box, uv, extra = {}) =>
    add(cn + '眼', role + key, cn + label, atlas, side < 0 ? box : mirror(box), uv, 18, 12, {
      role,
      side,
      ocular: true,
      mirror: side > 0,
      clip: 1,
      ...extra,
    })
  ocular('eye', '眼白', 'optics', [-205, 479, 155, 107], [579, 141, 956, 406], { write: mask })
  ocular('iris', '虹膜与菱形瞳孔', 'optics', [-161, 480, 102, 121], [125, 119, 388, 414], { clip: mask })
  ocular('spark', '瞳孔反光', 'ink', [-160, 495, 98, 83], [415, 0, 611, 166], { clip: mask })
  ocular('shade', '上眼睑投影', 'ink', [-209, 476, 164, 109], [0, 0, 4, 4], { clip: mask, effect: 5 })
  ocular('glaze', '角膜弧光', 'ink', [-161, 480, 102, 121], [0, 0, 4, 4], { clip: mask, effect: 62 })
  ocular('lower', '下睫毛', 'optics', [-189, 550, 119, 43], [615, 830, 900, 934])
  ocular('lash', '上睫毛', 'optics', [-247, 454, 202, 119], [0, 593, 490, 882])
  ocular('crease', '双眼皮', 'ink', [-203, 453, 151, 44], [424, 182, 726, 270])
}
add('脸部', 'nose', '鼻尖高光', 'ink', [-24, 587, 48, 48], [0, 0, 96, 96], 6, 6, { clip: 1 })

for (const [id, name, atlas, uv, extra = {}] of [
  ['shelf', '唇下 · 柔影', 'ink', [0, 0, 4, 4], { effect: 70 }],
  ['lip', '口腔内壁', 'oralatlas', [90, 160, 423, 372], { write: 16, strip: true, effect: 74 }],
  ['tongue', '舌头', 'oralatlas', [621, 194, 916, 389], { clip: 16, effect: 75 }],
  ['teeth', '上齿', 'oralatlas', [89, 683, 424, 764], { clip: 16, effect: 73 }],
  ['lowerTeeth', '下齿', 'oralatlas', [618, 738, 919, 831], { clip: 16 }],
  ['shadeMouth', '口腔 · 咬合暗部', 'ink', [0, 0, 4, 4], { clip: 16, effect: 71 }],
  ['seal', '闭口唇线', 'lipatlas', [120, 230, 389, 305], { strip: true }],
  ['outline', '上唇 · 开口', 'lipatlas', [91, 710, 420, 798], { strip: true }],
  ['lipLower', '下唇 · 开口', 'lipatlas', [600, 703, 939, 896], { strip: true, effect: 72 }],
  ['gloss', '下唇 · 柔光', 'lipatlas', [614, 235, 915, 350]],
])
  add('嘴部', id, name, atlas, [-60, 652, 120, 85], uv, extra.strip || id === 'shadeMouth' ? 48 : 22, 8, {
    role: 'mouth',
    clip: 1,
    ...extra,
  })
both('前发', 'cheekLock', '颊边碎发', 'cheekpair', [-267, 492, 153, 176], maps.cheeks[0].uv, 14, 20, {
  mirror: false,
})
parts.at(-1).uv = maps.cheeks[1].uv
const hairNames = {
  cap: '发顶与发根',
  fringeL: '左额角 · 底束',
  fringeR: '右额角 · 底束',
  threadL: '左眉前游丝',
  threadR: '右眉前游丝',
  innerL: '左内层 · 短锋',
  innerR: '右内层 · 短锋',
  wispL: '左侧细刘海',
  wispR: '右侧细刘海',
  reverse: '中分 · 后层逆向发尖',
  center: '中分 · 前层长束',
  wingL: '左侧弧形外束',
  wingR: '右侧弧形外束',
  curl: '斜叠 · 月牙薄束',
}
for (const lock of Object.values(locks)) {
  const { id, side, flex, rows } = lock
  const l = Math.max(0, Math.min(...rows.map((p) => p[1])) - 10)
  const r = Math.min(1254, Math.max(...rows.map((p) => p[2])) + 10)
  const t = rows[0][0],
    b = rows.at(-1)[0]
  cut(
    '前发',
    id,
    hairNames[id],
    'fringe',
    [0, 0, 1254, 1254],
    [-375, -2, 750, 719],
    [l, t, r, b],
    Math.max(8, Math.ceil((r - l) / 28)),
    Math.ceil((b - t) / 20),
    { role: 'bang', side, flex, lock },
  )
}
both('脸部', 'brow', '眉', 'ink', [-212, 396, 150, 50], [100, 0, 400, 100], 12, 4, {
  ocular: true,
  alpha: 0.76,
})
function feather(id, name, uv, flex, effect) {
  cut('发饰', id, name, 'locks', [0, 46, 349, 1262], [-502, 38, 212, 746], uv, 10, 16, {
    role: 'brooch',
    flex,
    effect,
  })
}
feather('plume', '长羽带', [28, 701, 346, 1280], 1.2, 41)
feather('ribbon', '短羽带', [8, 701, 304, 954], 0.86, 42)
feather('pin', '金羽宝石', [0, 46, 349, 707], 0, 0)
add('身体', 'hand', '手部', 'hands', [-180, -300, 350, 765], [26, 0, 600, 1390], 12, 32)
export const groupNames = ['脸部', '左眼', '右眼', '嘴部', '前发', '后发', '发饰', '身体']
