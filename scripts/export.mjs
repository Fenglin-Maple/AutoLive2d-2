import { fileStem } from '../public/version.js'
// Optional offline render utility. A browser supplies the same WebGL renderer as
// the studio. Only a local, same-origin request can create a new project file.
import { createServer } from 'node:http'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
const base = new URL('../', import.meta.url),
  host = '127.0.0.1:4127'
const dir = new URL('output/', base)
await mkdir(dir, { recursive: true })
const paths = {
  '/': 'scripts/preview.html',
  '/muxer.js': 'node_modules/mp4-muxer/build/mp4-muxer.mjs',
  '/zip.js': 'node_modules/fflate/esm/browser.js',
  '/layers.js': 'scripts/layers.js',
}
const formats = {
  sheet: 'png',
  expressions: 'png',
  proof: 'png',
  dual: 'mp4',
  roots: 'png',
  temples: 'png',
  diagonal: 'png',
  inertia: 'png',
  inertiaMotion: 'mp4',
  arch: 'png',
  archMotion: 'mp4',
  templeInk: 'png',
  crest: 'png',
  crestMotion: 'mp4',
  crestLayer: 'png',
  gravity: 'png',
  gravityMotion: 'mp4',
  templeScan: 'png',
  bow: 'png',
  bowMotion: 'mp4',
  eyeStudy: 'png',
  sidelock: 'png',
  sidelockMotion: 'mp4',
  whorl: 'png',
  whorlMotion: 'mp4',
  curve: 'png',
  curveMotion: 'mp4',
  templeMotion: 'mp4',
  frontLayers: 'zip',
  sideLayers: 'zip',
  rootMotion: 'mp4',
  demo: 'mp4',
  comparison: 'png',
  looks: 'png',
  locks: 'png',
  layers: 'zip',
  clay: 'png',
  light: 'png',
  mouth: 'png',
  maps: 'png',
}
createServer(async (req, res) => {
  try {
    const path = req.url
    if (req.headers.host !== host) return res.writeHead(403).end()
    if (req.method === 'GET') {
      const file =
        paths[path] ||
        (/^\/((?:assets|guides)\/[a-z]+\.png|guides\/fit\.json|(?:v(?:[1-9]|10|11|12)\/)?(?:rig|motion|renderer|volume|parts|materials|ink|review|relief|lipcurves|mouth|headmodel|headfit|version|speech|speechfit|jaw|locks-motion|sway|drape|drapefit|anatomy|fringe|fringe-fit|root-arc|temple-arc|temple-curve|whorl|bow|bow-study|crest|crest-study|arch-study|head-hair|inertia-study|gravity|gravity-study|sidelock|sidelock-study|whorl-study|root-study|temple-curve-view|strand|hair-study|orbit|orbitfit|sweep|torso|wardrobe|turns|expression|dialogue|look|lift|neck-band|neck-pass|profile|portrait|radiance|studio-light|proof)\.js)$/.test(
          path,
        )
          ? 'public' + path
          : null)
      if (!file) return res.writeHead(404).end()
      const data = await readFile(new URL(file, base))
      res
        .writeHead(200, {
          'Content-Type': file.endsWith('png')
            ? 'image/png'
            : file.endsWith('json')
              ? 'application/json'
              : file.endsWith('html')
                ? 'text/html;charset=utf-8'
                : 'text/javascript',
          'Cache-Control': 'no-store',
        })
        .end(data)
      return
    }
    const kind = path.slice(1)
    if (req.method !== 'POST' || req.headers.origin !== 'http://' + host || !Object.hasOwn(formats, kind))
      return res.writeHead(403).end()
    const chunks = []
    let len = 0
    for await (const chunk of req) {
      len += chunk.length
      if (len > 70 * 1024 * 1024) return res.writeHead(413).end()
      chunks.push(chunk)
    }
    const data = Buffer.concat(chunks)
    if (
      formats[kind] === 'png'
        ? data.toString('ascii', 1, 4) !== 'PNG'
        : formats[kind] === 'zip'
          ? data.toString('ascii', 0, 2) !== 'PK'
          : data.toString('ascii', 4, 8) !== 'ftyp'
    )
      return res.writeHead(400).end()
    const filename = fileStem + '-' + kind + '-' + Date.now() + '.' + formats[kind]
    await writeFile(new URL(filename, dir), data, { flag: 'wx' })
    console.log(filename, len)
    res.end(filename)
  } catch (e) {
    console.error(e.message)
    res.writeHead(500).end()
  }
}).listen(4127, '127.0.0.1', () => console.log('Export from http://' + host))
