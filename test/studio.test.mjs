import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { frame, newRig, neutralKey, parseRig, rest } from '../public/rig.js'
import { activeHair, currentHair, previewRig, startStudio, studioRig } from '../public/studio-rig.js'
import { hairPreset, whorlRig } from '../public/whorl-study.js'
import { reverseBend, atlasProjector } from '../public/temple-curve-view.js'
import { lockBanks } from '../public/sidelock-study.js'

test('opening the studio consistently applies the current look without changing the base renderer or previews', () => {
  const initial = studioRig()
  const page = readFileSync(new URL('../public/index.html', import.meta.url), 'utf8')
  const buttons = [...page.matchAll(/data-sidelock="([^"]+)"/g)].map((m) => m[1])
  assert.equal(currentHair, buttons.at(-1))
  assert.deepEqual(initial, whorlRig(currentHair))
  assert.deepEqual(startStudio(null), { rig: initial })
  assert.equal(activeHair(newRig()), 'V13')
  for (const code of buttons) {
    const saved = whorlRig(code)
    assert.equal(activeHair(saved), code)
    assert.deepEqual(previewRig(saved), saved)
    assert.deepEqual(parseRig(saved), saved)
    const start = startStudio(saved)
    assert.deepEqual(start.rig, initial)
    assert.deepEqual(start.previous, code === currentHair ? undefined : saved)
    assert.deepEqual(startStudio(JSON.parse(JSON.stringify(start.rig))), { rig: initial })
  }
  assert.deepEqual(startStudio(newRig()).rig, initial)
  assert.throws(() => startStudio({ ...initial, bowGap: 2 }))
})
test('custom poses, toggles and lighting survive refresh and the previous look can be undone', () => {
  const saved = {
    ...whorlRig('C'),
    jawMode: 'A',
    v11Features: false,
    faceShadows: false,
    hairGlints: false,
    lightX: 0.34,
    crestCurl: -0.19,
    earSwing: 0.35,
    groups: { wingL: { hidden: false, shapes: { 6: { ...neutralKey(), dx: 4 } } } },
  }
  assert.equal(activeHair(saved), 'custom')
  const source = structuredClone(saved)
  const { rig, previous } = startStudio(saved)
  assert.deepEqual(saved, source)
  assert.deepEqual(rig, { ...saved, ...hairPreset(currentHair), jawMode: 'B' })
  assert.equal(activeHair(rig), currentHair)
  assert.deepEqual(parseRig(JSON.parse(JSON.stringify(previous))), source)
  assert.deepEqual(previewRig(rig), rig)
  assert.deepEqual(startStudio({ ...rig, bowGap: 0 }).rig, rig)
  assert.equal(activeHair({ ...rig, bowGap: 0 }), 'custom')
})
test('refreshing C keeps the near temple smoothly curved and frees the far lock in both diagonal bows', () => {
  const C = whorlRig('C'),
    { rig } = startStudio(C)
  for (const x of [-1, 1]) {
    const p = { ...rest(), x, y: 1 }
    const near = x < 0 ? 1 : 0
    for (const key of ['inner', 'outer']) {
      const bend = (config) => reverseBend(lockBanks(p, config)[near][key], -x)
      assert.ok(bend(C) > 6)
      assert.ok(bend(rig) < 1)
    }
    const at = (config) =>
      atlasProjector(frame(p, config))(x < 0 ? 'wingL' : 'wingR', x < 0 ? 244 : 1006, 800)
    const [u, v] = at({ ...rig, bowGap: 0 }),
      [a, b] = at(rig)
    assert.ok((a - u) * x > 26 && b - v > 22)
  }
})
