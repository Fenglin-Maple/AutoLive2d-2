// Optional positive inference test. Uses local copies of two public MediaPipe test fixtures.
import { readFile, writeFile } from 'node:fs/promises'
const samples = await Promise.all(
  ['portrait', 'victory'].map(async (name) => {
    const source = await readFile(new URL('../tmp/' + name + '.jpg', import.meta.url))
    return 'data:image/jpeg;base64,' + source.toString('base64')
  }),
)
const page = (await readFile(new URL('./tracking-check.html', import.meta.url), 'utf8')).replace(
  '/* SAMPLES */ []',
  JSON.stringify(samples),
)
await writeFile(new URL('../public/fixture-check.html', import.meta.url), page)
