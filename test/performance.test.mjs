import { hairPreset } from '../public/whorl-study.js'
import { templeSheets } from '../public/temple-arc.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import * as v9 from '../public/v9/rig.js'
import { rest, newRig, parts, frame, parseRig } from '../public/rig.js'
import { Motion } from '../public/motion.js'
import { bakeDialogue, bakeProfile, checks } from '../public/dialogue.js'
import { expressionState, stillExpression } from '../public/expression.js'
import { profileState } from '../public/profile.js'

const dialogue = bakeDialogue()
const profile = bakeProfile()
const part = (id) => parts.find((p) => p.id === id)
const rig = newRig()
const without = { ...rig, smileFollow: 0, talkFollow: 0 }
const near = (x, y, tol = 1e-6) => assert.ok(Math.abs(x - y) < tol, x + ' != ' + y)
const series = [0.92, 1.94, 3.08, 4.22, 5.28, 6.13, 7.11]
test('the profile track reaches each extreme and the V10 bevel alone keeps the front bank and chin pole fixed', () => {
  assert.deepEqual(
    checks.profile.map((k) => k[1]),
    series,
  )
  assert.deepEqual(
    series.map((t) => {
      const { x, y } = profile(t)
      return [x, y]
    }),
    [
      [-1, 0],
      [-1, -1],
      [0, -1],
      [1, -1],
      [1, 0],
      [1, 1],
      [-1, 1],
    ],
  )
  for (const x of [-1, 1])
    for (const mouth of [0, 0.7, 1])
      for (const y of [-1, 0, 1]) {
        const p = { ...rest(), x, y, mouth },
          a = frame(p, { ...rig, chinReturn: 0 }).head,
          b = v9.frame(p, v9.newRig()).head
        const off = frame(p, { ...rig, jawCurve: 0 }).head
        near(a.maxY, b.maxY)
        for (const sign of [-1, 1])
          for (let d = 0; d <= 260; d += 2) {
            const height = a.maxY - d
            near(off.rim(sign, height), b.rim(sign, height))
            if (sign === x || y >= 0 || !d) near(a.rim(sign, height), b.rim(sign, height))
          }
        if (y === -1) {
          const inset = x * (a.rim(-x, a.maxY - 40) - b.rim(-x, b.maxY - 40))
          assert.ok(inset > 10 && inset < 17)
          let last = -x * a.rim(-x, a.maxY)
          for (let i = 1; i <= 150; i++) {
            const here = -x * a.rim(-x, a.maxY - i)
            assert.ok(here > last)
            last = here
          }
        }
      }
})
test('the forward helix rotates over the skin on one side, beneath the front hair', () => {
  for (const side of [-1, 1]) {
    const id = side < 0 ? 'earL' : 'earR'
    assert.ok(parts.indexOf(part(id)) > parts.indexOf(part('face')))
    assert.ok(parts.indexOf(part(id)) < parts.indexOf(part('cap')))
    let last = 0
    for (let i = 0; i <= 100; i++) {
      const a = profileState((-side * i) / 100, -1, rig)
      assert.equal(a.ear(-side), 0)
      const next = a.ear(side)
      assert.ok(next >= last && next - last < 0.03)
      last = next
    }
    assert.equal(last, 1)
    const p = frame({ ...rest(), x: -side, y: -1 }, rig)
    const at = p(part(id)),
      h = p.head
    // Skin crosses the mesh between the inner root and outer helix.
    const [u, y] = at(0.5, 0.5)
    const rim = h.tx + h.rim(side, y - h.ty)
    assert.ok(at(0, 0.5)[0] < rim && at(1, 0.5)[0] > rim)
    assert.ok(Math.abs(u - rim) < 15)
  }
})
test('projection of the nape expands only on the rear side without raising the cap', () => {
  for (const x of [-1, 1]) {
    const f = profileState(x, -1, rig)
    const r = x < 0 ? 0.85 : 0.15
    near(f.dome(r, 0.69)[0], -37 * x)
    near(f.dome(r, 0.69)[1], 29)
    near(f.dome(1 - r, 0.69)[0], 0)
    near(f.dome(r, 0.28)[0], 0)
    near(profileState(0, -1, rig).dome(r, 0.69)[0], 0)
    near(profileState(x, -1, { ...rig, rearVolume: 0 }).dome(r, 0.69)[0], 0)
  }
})
test('a lip seal blocks emphasis, sustained opening settles and release never forces a blink', () => {
  const m = new Motion()
  const step = (i, mouth, press) => m.advance({ ...rest(), mouth, press }, (i * 1000) / 120, 32, false, false)
  for (let i = 1; i < 70; i++) near(step(i, 0.8, 1).accent, 0)
  let peak = 0
  for (let i = 70; i < 300; i++) {
    const p = step(i, 0.8, 0)
    peak = Math.max(peak, p.accent)
    assert.equal(p.l, 1)
    assert.equal(p.r, 1)
  }
  assert.ok(peak > 0.55 && m.pose.accent < 0.01)
  let decay = 0
  for (let i = 300; i < 345; i++) decay = Math.max(decay, step(i, 0, 0).release)
  assert.ok(decay > 0.25)
  for (let i = 345; i < 720; i++) step(i, 0, 0)
  for (const k in stillExpression) near(m.pose[k], 0, 1e-4)
})
test('smiling changes the corresponding lid, cheek and brow while seals and wink controls remain exact', () => {
  const p = dialogue(3.53),
    f = frame(p, rig),
    off = frame(p, without)
  const lift = (id) => off(part(id))(0.5, 0.5)[1] - f(part(id))(0.5, 0.5)[1]
  assert.ok(lift('browR') > lift('browL') + 2 && lift('browL') > 3)
  assert.ok(lift('lowerR') > lift('lowerL') + 2)
  assert.ok(lift('flushR') > lift('flushL'))
  assert.ok(f(part('lip'))(1, 0.5)[1] < off(part('lip'))(1, 0.5)[1] - 3)
  const q = expressionState({ ...p, corner: -p.corner }, rig)
  near(q.left.pad, f.expression.right.pad)
  const wink = frame({ ...p, l: 0, r: 1 }, rig)
  assert.equal(wink.orbits.left.open, 0)
  assert.ok(wink.orbits.right.open > 0.5)
  const held = frame(dialogue(2.23), rig)
  assert.equal(held.lips.opacity('lip'), 0)
  assert.equal(held.lips.opacity('seal'), 1)
  const after = frame(dialogue(5.98), rig)
  assert.ok(after.expression.warmth > after.expression.lift + 0.24)
  assert.equal(after.lips.opacity('lip'), 0)
})
test('the new sliders migrate independently, and removing both responses preserves the V9 facial motion', () => {
  const g = parseRig(v9.newRig())
  for (const k of ['smileFollow', 'talkFollow', 'jawCurve', 'rearVolume']) {
    assert.equal(g[k], 1)
    for (const n of [NaN, null, -0.01, 1.26]) assert.throws(() => parseRig({ ...g, [k]: n }))
  }
  const pose = dialogue(3.53)
  const a = frame(pose, { ...without, faceDepth: 0 }),
    b = v9.frame(pose, v9.newRig())
  for (const id of ['browL', 'eyeL', 'lashR', 'flushR', 'lip', 'teeth', 'irisR']) {
    const current = a(part(id)),
      old = b(v9.parts.find((p) => p.id === id))
    for (const x of [0, 0.5, 1]) {
      const u = current(x, 0.5),
        v = old(x, 0.5)
      near(u[0], v[0])
      near(u[1], v[1])
    }
  }
})
test('baked responses survive the pose relay and agree across common tracking rates', () => {
  const ref = bakeDialogue(false, 144)
  for (const rate of [30, 60]) {
    const run = bakeDialogue(false, rate)
    let sum = 0,
      n = 0
    for (let i = 0; i < 960; i++) {
      const p = run(i / 120),
        q = ref(i / 120)
      for (const k in stillExpression) {
        sum += (p[k] - q[k]) ** 2
        n++
      }
    }
    assert.ok(Math.sqrt(sum / n) < 0.027)
  }
  for (const player of [profile, dialogue]) {
    assert.deepEqual(player(3.5), player(11.5))
    for (let i = 0; i < 960; i++) {
      const p = player(i / 120)
      assert.ok(Object.values(p).every(Number.isFinite))
      assert.ok(Buffer.byteLength(JSON.stringify({ kind: 'pose', p })) < 4096)
      for (const k in stillExpression) assert.ok(Object.hasOwn(rest(), k))
    }
  }
})
function checkReversals(
  templeCurve,
  templeFall,
  partingDepth = 0,
  templeWidth = 0,
  templeDepth = 0,
  bow = 0,
  gravity = 0,
  preset,
) {
  const settings = {
    ...rig,
    turn: 1.1,
    tilt: 1.1,
    trim: 1,
    contour: 1.25,
    plane: 1.25,
    rootArc: 1,
    templeWrap: 1,
    templeCurve,
    templeFall,
    partingDepth,
    templeWidth,
    templeDepth,
    bowGap: bow,
    rootLay: bow,
    farEye: bow,
    templeFill: gravity,
    orbitSupport: gravity,
    sideGravity: gravity,
    ...preset,
    earTrim: 1.25,
    cheekVolume: 1.25,
    jawCurve: 1.25,
    rearVolume: 1.25,
    smileFollow: 1.25,
    talkFollow: 1.25,
    emote: 1.25,
    physics: 2,
    depthCue: 1.25,
    jawDrive: 1.25,
    lipDepth: 1.25,
  }
  const focus = [...parts, ...templeSheets].filter(
    (p) =>
      ['crown', 'chin', 'face'].includes(p.id) ||
      p.ocular ||
      ['ear', 'cheekLock', 'bang', 'flush', 'mouth', 'templeArc', 'temple', 'silk'].includes(p.role),
  )
  const m = new Motion()
  const det = ([a, b], [c, d], [e, f]) => (c - a) * (f - b) - (d - b) * (e - a)
  for (let i = 1; i <= 320; i++) {
    const p = m.advance(
      {
        ...rest(),
        x: i % 29 < 13 ? 1 : -1,
        y: i % 39 < 19 ? 1 : -1,
        z: i % 26 < 10 ? 0.9 : -0.9,
        l: i % 17 < 5 ? 0 : 1,
        r: i % 21 < 10 ? 0 : 1,
        gx: Math.sin(i * 0.14),
        gy: Math.cos(i * 0.39),
        mouth: i % 19 < 8 ? 1 : 0,
        press: i % 23 < 6 ? 1 : 0,
        round: i % 43 < 13 ? 1 : 0,
        spread: i % 41 < 15 ? 1 : 0,
        smile: i % 37 < 23 ? 1 : -0.43,
        corner: i % 27 < 14 ? 1 : -1,
        slide: i % 20 < 12 ? 1 : -1,
      },
      i * 18,
      48,
      false,
      false,
    )
    const f = frame(p, settings)
    for (const item of focus) {
      const at = f(item),
        { n, m } = item
      let last
      for (let row = 0; row <= m; row++) {
        const pts = Array.from({ length: n + 1 }, (_, j) => at(j / n, row / m))
        if (last)
          for (let j = 0; j < n; j++) {
            const area = Math.min(det(last[j], last[j + 1], pts[j]), det(pts[j], last[j + 1], pts[j + 1]))
            if (!(area > 0)) assert.fail([item.id, i, j, row, area].join(' / '))
          }
        last = pts
      }
    }
  }
}
test('fast diagonal reversals and grins at maximum settings preserve C face and hair winding', () =>
  checkReversals(0, 0))
test('D with full arc and tip motion preserves winding at maximum gains', () => checkReversals(1, 1))
test('D without tip motion does not crush the fine strand at the far eye', () => checkReversals(1, 0))
test('E preserves face and hair winding through fast reversals at maximum gains', () =>
  checkReversals(1, 1, 1))
test('F preserves the rolling sidelocks and their inner seams through rapid turn reversals', () =>
  checkReversals(1, 1, 1, 1, 1))
test('F relief alone stays upright at the foreshortened side', () => checkReversals(1, 1, 1, 0, 1))
test('G keeps the separated fringe and far eyelids upright in rapid smiling diagonal turns', () =>
  checkReversals(1, 1, 1, 1, 1, 1))
test('H maintains mesh orientation during fast diagonal shifts at maximum gains', () =>
  checkReversals(1, 1, 1, 1, 1, 1, 1))
test('K preserves winding on rapid diagonal turns at maximum physics', () =>
  checkReversals(1, 1, 1, 1, 1, 1, 1, hairPreset('K')))
