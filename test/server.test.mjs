import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { createServer } from 'node:net'
import { once } from 'node:events'
import { WebSocket } from 'ws'
import { newRig } from '../public/rig.js'
import { bakeTorso } from '../public/turns.js'

test(
  'output can connect before a controller, reconnect, and go idle on disconnect',
  { timeout: 10000 },
  async (t) => {
    const probe = createServer()
    probe.listen(0, '127.0.0.1')
    await once(probe, 'listening')
    const port = probe.address().port
    await new Promise((resolve) => probe.close(resolve))
    const server = spawn(process.execPath, ['server.mjs'], {
      cwd: new URL('../', import.meta.url),
      env: { ...process.env, PORT: String(port) },
      windowsHide: true,
    })
    const clients = []
    t.after(() => {
      for (const ws of clients) ws.terminate()
      server.kill()
    })
    await once(server.stdout, 'data')
    const origin = 'http://127.0.0.1:' + port
    for (const path of [
      '/',
      '/output?bg=green',
      '/hair.html',
      '/studio-rig.js',
      '/tracking.js',
      '/capture-settings.js',
      '/tracking-preview.js',
      '/vision-worker.js',
      '/root.html',
      '/root-arc.js',
      '/temple-arc.js',
      '/temple-curve.js',
      '/temple-curve-view.js',
      '/inertia.html',
      '/inertia-view.js',
      '/inertia-study.js',
      '/head-hair.js',
      '/arch.html',
      '/arch-view.js',
      '/arch-study.js',
      '/crest.html',
      '/crest.js',
      '/crest-view.js',
      '/crest-study.js',
      '/gravity.html',
      '/gravity.js',
      '/gravity-study.js',
      '/bow.html',
      '/bow-view.js',
      '/bow.js',
      '/bow-study.js',
      '/sidelock.html',
      '/sidelock.js',
      '/sidelock-study.js',
      '/whorl.html',
      '/whorl-view.js',
      '/whorl.js',
      '/whorl-study.js',
      '/assets/arcsides.png',
      '/assets/arcdetails.png',
      '/v12/renderer.js',
      '/lift.html',
      '/v11/renderer.js',
      '/assets/face.png',
      '/vision/wasm/vision_wasm_internal.wasm',
      '/icons.js',
    ]) {
      const response = await fetch(origin + path, { method: 'HEAD' })
      assert.equal(response.status, 200, path)
    }
    const connect = (path) => {
      const ws = new WebSocket('ws://127.0.0.1:' + port + path, { origin })
      clients.push(ws)
      return ws
    }
    const first = connect('/render')
    await once(first, 'open')
    const controller = connect('/control')
    const message = async (ws) => JSON.parse((await once(ws, 'message'))[0].toString())
    assert.equal((await message(controller)).viewers, 1)
    const pkg = {
      kind: 'config',
      rig: {
        ...newRig(),
        v11Features: false,
        faceShadows: false,
        frontSoftness: 0.65,
        rootArc: 0.82,
        templeWrap: 0.93,
        templeCurve: 0.83,
        templeFall: 0.69,
        partingDepth: 0.88,
        templeWidth: 0.76,
        templeDepth: 0.62,
        crestStand: 0.86,
        templeGuard: 0.74,
        crestFree: true,
        crestLift: 0.87,
        crestCurl: -0.65,
        crestSpring: 0.8,
        templeFill: 0.97,
        orbitSupport: 0.9,
        sideGravity: 0.84,
        bowGap: 0.56,
        rootLay: 0.75,
        farEye: 0.84,
        partingLight: false,
        templeDetails: false,
        lockVolume: 0.63,
        lockOverlap: 0.32,
        pinContact: 0.5,
        hairGlints: false,
      },
    }
    const pose = { kind: 'pose', p: bakeTorso()(3.72) }
    controller.send(JSON.stringify(pkg))
    assert.deepEqual(await message(first), pkg)
    controller.send(JSON.stringify(pose))
    assert.deepEqual(await message(first), pose)
    const second = connect('/render')
    const sync = []
    second.on('message', (b) => sync.push(JSON.parse(b.toString())))
    await new Promise((res) =>
      second.on('message', () => {
        if (sync.length === 2) res()
      }),
    )
    assert.deepEqual(sync, [pkg, pose])
    controller.close()
    assert.equal((await message(first)).kind, 'idle')
    assert.equal((await fetch(origin + '/health')).status, 200)
  },
)
