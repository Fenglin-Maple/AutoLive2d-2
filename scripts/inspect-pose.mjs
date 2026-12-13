import { combPose } from '../public/hair-study.js'
import { bakeLift } from '../public/lift.js'
import { studioContact } from '../public/neck-band.js'
import { bottomAt, guideError } from '../public/jaw-guide.js'
// Read-only frame probe for maintainers. Uses the same baked inputs as
// the comparison pages and deliberately does not open the editor socket.
import { bakeSideSpeech, lightPose, lampAt } from '../public/studio-light.js'
import { rimSlopes } from '../public/portrait.js'
import { bakeProfile, bakeDialogue } from '../public/dialogue.js'
import { bakeCorners, bakeTorso } from '../public/turns.js'
import { bakeHair } from '../public/sway.js'
import { bakeActing, bakeSweep } from '../public/motion.js'
import { bakeSpeech } from '../public/speech.js'
import { parts, frame, newRig } from '../public/rig.js'

const [track = 'hair', time = '1.99'] = process.argv.slice(2)
const sources = {
  comb: () => combPose,
  lift: bakeLift,
  side: bakeSideSpeech,
  light: () => lightPose,
  profile: bakeProfile,
  dialogue: bakeDialogue,
  corners: bakeCorners,
  torso: bakeTorso,
  hair: bakeHair,
  turn: bakeSweep,
  acting: bakeActing,
  speech: bakeSpeech,
}
const t = Number(time)
if (!Object.hasOwn(sources, track) || !Number.isFinite(t) || t < 0 || t >= 8)
  throw Error(
    'Usage: npm run inspect:pose -- comb|lift|side|light|profile|dialogue|corners|torso|hair|turn|acting|speech <seconds, 0 <= t < 8>',
  )
const pose = sources[track]()(t)
const rig = track === 'light' ? { ...newRig(), ...lampAt(t) } : newRig()
// The original profile study measures the full V11 guide correction.
if (track === 'profile') rig.jawMode = 'V11'
const scene = frame(pose, rig)
const zone =
  track === 'lift'
    ? studioContact(scene, Object.fromEntries(parts.map((p) => [p.id, p])), scene.look.weight)
    : null
const shirt = track === 'torso'
const compare =
  track === 'comb'
    ? { lockVolume: 0 }
    : track === 'side'
      ? { faceDepth: 0 }
      : track === 'light'
        ? { faceLight: 0 }
        : track === 'profile' || track === 'lift'
          ? { chinReturn: 0 }
          : track === 'dialogue'
            ? { smileFollow: 0, talkFollow: 0 }
            : shirt
              ? { fabric: 0 }
              : { longSwing: 0 }
const still = frame(pose, { ...rig, ...compare })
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
const gradients = rimSlopes(scene(parts.find((p) => p.id === 'face')), head)
console.log(
  JSON.stringify(
    {
      version: rig.version,
      track,
      seconds: t,
      jawMode: rig.jawMode,
      join: zone ? { ...scene.look, x: digits(zone.middle), y: digits(zone.edge(zone.middle)) } : undefined,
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
          'cheekLag',
          'warmLag',
          'accent',
          'articulation',
          'release',
        ].map((k) => [k, digits(pose[k], 4)]),
      ),
      light: track === 'light' ? { ...lampAt(t), row56: [gradients[112], gradients[113]] } : undefined,
      head: {
        floor: head.floor,
        floorOff: still.head.floor,
        markedArcPx:
          track === 'profile' && Math.abs(pose.x) === 1 && pose.y === -1
            ? guideError(head, pose.x)
            : undefined,
        acrossNeck:
          track === 'profile' || track === 'lift'
            ? [-48, -24, 0, 24, 48].map((x) => ({
                x,
                y: bottomAt(head, x),
                yOff: bottomAt(still.head, x),
              }))
            : undefined,
        jawAt40: [-1, 1].map((s) => digits(head.rim(s, head.maxY - 40))),
        jawAt40Off: [-1, 1].map((s) => digits(still.head.rim(s, still.head.maxY - 40))),
        skinOverlap: [-1, 1].map((s) => digits(scene.profile.ear(s))),
        chin: head.chin.map((x) => digits(x)),
        lipToContourX: digits(head.anchor('lip')[0] - (head.rim(-1, head.maxY) + head.rim(1, head.maxY)) / 2),
        cheeksAt82: [-1, 1].map((s) => digits(head.rim(s, head.maxY - 82))),
        earRims: [-1, 1].map((s) => digits(head.rim(s, head.anchor('ear', s)[1]))),
        jawTravel: digits(scene.lips.hinge.travel),
        lipGap: digits(scene.lips.height),
      },
      units: 'model pixels, dx/dy = current minus ' + Object.keys(compare).join('=0, ') + '=0 at this pose',
      expression: track === 'dialogue' ? scene.expression : undefined,
      points:
        track === 'comb'
          ? [
              landmark('center', 680, 951),
              landmark('curl', 692, 774),
              landmark('reverse', 615, 947),
              landmark('wingL', 375, 1155),
              landmark('wingR', 887, 1156),
            ]
          : track === 'side'
            ? [
                sample('eyeL', 0.94, 0.5),
                sample('eyeR', 0.06, 0.5),
                sample('lip', 0, 0.5),
                sample('lip', 1, 0.5),
                sample('flushL', 0.5, 0.5),
                sample('flushR', 0.5, 0.5),
              ]
            : track === 'light'
              ? []
              : track === 'profile' || track === 'lift'
                ? [sample('face', 0, 0.875), sample('face', 1, 0.875), sample('face', 0.5, 1)]
                : track === 'dialogue'
                  ? ['browL', 'browR', 'lowerL', 'lowerR', 'flushL', 'flushR', 'lip'].map((id) =>
                      sample(id, id === 'lip' ? 1 : 0.5, 0.5),
                    )
                  : shirt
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
