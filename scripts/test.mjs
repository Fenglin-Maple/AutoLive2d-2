// Keep temporary source exports and archive smoke tests outside discovery.
// Pass concrete files to Node so Windows and POSIX use the same suite.
import { readdirSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
const cwd = fileURLToPath(new URL('../', import.meta.url))
const cases = readdirSync(new URL('../test/', import.meta.url))
  .filter((name) => name.endsWith('.test.mjs'))
  .sort()
  .map((name) => 'test/' + name)
if (!cases.length) throw Error('Test directory is empty')
const run = spawnSync(process.execPath, ['--test', ...process.argv.slice(2), ...cases], {
  cwd,
  stdio: 'inherit',
  windowsHide: true,
})
if (run.error) throw run.error
process.exitCode = run.status ?? 1
