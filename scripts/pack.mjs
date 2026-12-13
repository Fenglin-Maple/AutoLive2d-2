// Package the tracked source and this release's offline dependencies and
// exports. Local captures, credentials, personal bindings and .git stay out.
import { execFileSync } from 'node:child_process'
import { readFile, writeFile, readdir, stat } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { zipSync, strToU8 } from 'fflate'
import { fileStem, rigVersion } from '../public/version.js'
import { fileURLToPath } from 'node:url'
process.chdir(fileURLToPath(new URL('../', import.meta.url)))
const git = (...args) => execFileSync('git', args, { encoding: 'utf8', windowsHide: true })
const revision = git('rev-parse', 'HEAD').trim()
if (git('status', '--porcelain', '--untracked-files=no').trim())
  throw Error('请先提交或保存已跟踪文件的改动，以便记录对应版本')
const inputs = new Set(git('ls-files', '-z').split('\0').filter(Boolean))
const lock = JSON.parse(await readFile('package-lock.json', 'utf8'))
const packageName = 'Lin-Studio-LinF-v' + rigVersion + '.zip'
const dest = process.argv[2] || packageName
const media = [
  'demo.mp4',
  'dual.mp4',
  'comparison.png',
  'looks.png',
  'locks.png',
  'expressions.png',
  'nine-poses.png',
  'layers.zip',
  'mouth.png',
  'clay.png',
  'maps.png',
  'light.png',
]
for (const name of media) inputs.add('output/' + fileStem + '-' + name)
inputs.add('output/' + fileStem + '.psd')
// Optional short loop encoded from the same release's dual clip.
const loop = 'output/' + fileStem + '-turn.webp'
if ((await stat(loop).catch(() => null))?.isFile()) inputs.add(loop)
for (const name of ['face', 'hand']) inputs.add('public/models/' + name + '.task')
async function collect(folder) {
  for (const file of await readdir(folder, { withFileTypes: true })) {
    const path = folder + '/' + file.name
    if (file.isDirectory() && file.name !== 'node_modules') await collect(path)
    else if (file.isFile()) inputs.add(path)
  }
}
// Include the dependencies named in the lockfile and Windows command shims.
for (const folder of Object.keys(lock.packages)) if (folder.startsWith('node_modules/')) await collect(folder)
if (await stat('node_modules/.bin').catch(() => null)) await collect('node_modules/.bin')
const archive = Object.create(null),
  checks = {}
for (const path of [...inputs].sort()) {
  const data = await readFile(path)
  archive[path] = [data, { level: /\.(webp|png|mp4|zip)$/.test(path) ? 0 : 5 }]
  if (!path.startsWith('node_modules/')) checks[path] = createHash('sha256').update(data).digest('hex')
}
archive['release.json'] = strToU8(
  JSON.stringify({ version: lock.version, revision, sha256: checks }, null, 2),
)
const bytes = zipSync(archive)
await writeFile(dest, bytes, { flag: 'wx' })
console.log(dest, bytes.byteLength, 'bytes', revision)
