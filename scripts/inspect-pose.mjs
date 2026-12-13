// Read-only frame probe for maintainers. Uses the same baked inputs as
// the comparison pages and deliberately does not open the editor socket.
import { bakeCorners, bakeTorso } from '../public/turns.js'
import { bakeHair } from '../public/sway.js'
import { bakeActing, bakeSweep } from '../public/motion.js'
import { bakeSpeech } from '../public/speech.js'
import { parts, frame, newRig } from '../public/rig.js'

const [track = 'hair', time = '1.99'] = process.argv.slice(2)
const sources = {
  corners: bakeCorners,
  torso: bakeTorso,
  hair: bakeHair,
  turn: bakeSweep,
  acting: bakeActing,
  speech: bakeSpeech,
}
const t = Number(time)
if (!Object.hasOwn(sources, track) || !Number.isFinite(t) || t < 0 || t >= 8)
  throw Error('Usage: npm run inspect:pose -- corners|torso|hair|turn|acting|speech <seconds, 0 <= t < 8>')
const pose = sources[track]()(t)
const rig = newRig()
const scene = frame(pose, rig)
const shirt = track === 'torso'
const still = frame(pose, { ...rig, [shirt ? 'fabric' : 'longSwing']: 0 })
const digits = (n, d = 2) => Number(n.toFixed(d))
function sample(id, u, v) {
  const p = parts.find((p) => p.id === id)
  const [x, y] = scene(p)(u, v),
    [a, b] = still(p)(u, v)
  return { id, u, v, x: digits(x), y: digits(y), dx: digits(x - a), dy: digits(y - b) }
}
function landmark(id, x, y) {
  const [l, t, r, b] = parts.find((p) => p.id === id).uv
  return sample(id, (x - l) / (r - l), (y - t) / (b - t))
}
const head = scene.head
console.log(
  JSON.stringify(
    {
      version: rig.version,
      track,
      seconds: t,
      pose: Object.fromEntries(
        [
          'x',
          'y',
          'z',
          'l',
          'r',
          'mouth',
          'press',
          'jawLag',
          'mLx4',
          'oLx4',
          'bLx4',
          'ribTurn',
          'inhale',
          'shrug',
          'collarX',
          'tieL',
          'tieR',
          'tieRed',
        ].map((k) => [k, digits(pose[k], 4)]),
      ),
      head: {
        chin: head.chin.map((x) => digits(x)),
        lipToContourX: digits(head.anchor('lip')[0] - (head.rim(-1, head.maxY) + head.rim(1, head.maxY)) / 2),
        cheeksAt82: [-1, 1].map((s) => digits(head.rim(s, head.maxY - 82))),
        earRims: [-1, 1].map((s) => digits(head.rim(s, head.anchor('ear', s)[1]))),
        jawTravel: digits(scene.lips.hinge.travel),
        lipGap: digits(scene.lips.height),
      },
      units: 'model pixels, dx/dy = current minus ' + (shirt ? 'fabric' : 'longSwing') + '=0 at this pose',
      points: shirt
        ? [
            landmark('body', 376, 232),
            landmark('body', 1072, 232),
            landmark('jewel', 724, 424),
            landmark('tieL', 659, 764),
            landmark('tieR', 789, 764),
            landmark('tieRed', 891, 706),
          ]
        : [
            sample('left', 0.5, 0.89),
            sample('trailingL', 0.34, 0.85),
            sample('backL', 0.47, 0.747),
            sample('right', 0.5, 0.89),
            sample('trailingR', 0.66, 0.85),
            sample('backR', 0.53, 0.747),
          ],
      wireBytes: Buffer.byteLength(JSON.stringify({ kind: 'pose', p: pose })),
    },
    null,
    2,
  ),
)
