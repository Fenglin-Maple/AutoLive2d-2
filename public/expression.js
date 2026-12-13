// Speech cues come only from motion of the visible lips. There is no audio
// input. Track a fast and a slow envelope to distinguish emphasis from vowels.
const sat = (x) => Math.max(0, Math.min(1, x))
const smooth = (lo, hi, x) => {
  const t = sat((x - lo) / (hi - lo))
  return t * t * (3 - 2 * t)
}
const grin = (p) => smooth(0.31, 0.94, p.smile) * (1 - 0.55 * p.round)
export const stillExpression = { cheekLag: 0, warmLag: 0, accent: 0, articulation: 0, release: 0 }
export class ExpressionMotion {
  cheek = 0
  warmth = 0
  fast = 0
  slow = 0
  lift = 0
  release = 0
  advance(p, dt) {
    const approach = (x, y, on, off) => y + (x - y) * Math.exp(-dt * (y > x ? on : off))
    const smile = grin(p)
    const gap = p.mouth * (1 - p.press)
    const opening = smooth(0.07, 0.88, gap) * (0.82 + 0.18 * p.round)
    this.fast = approach(this.fast, opening, 28, 20)
    this.slow = approach(this.slow, opening, 4.6, 5.5)
    const onset = sat((this.fast - this.slow - 0.038) * 2.0)
    // The eyebrow holds across neighbouring syllables. Stop responding
    // when a mouth simply stays open, and never force a blink.
    this.lift = approach(this.lift, onset, 16, 5.3)
    this.release = approach(this.release, sat((this.slow - this.fast - 0.05) * 1.8), 15, 9)
    this.cheek = approach(this.cheek, smile, 14, 6.2)
    this.warmth = approach(this.warmth, this.cheek, 6, 3.6)
    // Differences give a stationary slider or isolated frame the same
    // settled expression as the continuous solver without an extra clock.
    p.cheekLag = this.cheek - smile
    p.warmLag = this.warmth - smile
    p.accent = this.lift
    p.release = this.release
    p.articulation = this.slow
  }
}
export function expressionState(p, rig) {
  const master = rig.emote ?? 1
  const smiling = Math.min(1.25, master * (rig.smileFollow ?? 1))
  const speech = Math.min(1.25, master * (rig.talkFollow ?? 1))
  const intent = grin(p)
  const lift = smiling * sat(intent + 0.82 * (p.cheekLag || 0))
  const warmth = smiling * sat(intent + 0.89 * (p.warmLag || 0))
  const accent = sat(p.accent || 0) * speech
  const release = sat(p.release || 0) * speech
  const sustained = sat(p.articulation || 0) * speech
  const opening = p.mouth * (1 - p.press)
  const stretch = opening * (1 - p.round)
  const mouthLift = smiling * intent
  const cornerBias = (p.corner || 0) * (0.24 + 0.16 * stretch)
  function side(sign) {
    const pursed = (sign < 0 ? p.squintL : p.squintR) || 0
    // On a one-sided grin, lift the same cheek as the active corner.
    const pull = Math.max(0, 1 + sign * cornerBias)
    const pad = Math.min(1.28, lift * pull + 0.2 * sustained * stretch + 0.07 * release)
    const narrow = pad * (0.145 + 0.078 * stretch) * (1 - 0.45 * pursed)
    const brow = 10 * accent + 2.8 * sustained - 4.6 * release + lift * (5.5 + 4.2 * sign * p.corner)
    return { pad, narrow, brow, glow: Math.min(1.3, warmth * pull) }
  }
  return {
    left: side(-1),
    right: side(1),
    accent,
    release,
    lift,
    warmth,
    mouthLift,
    // Suppress secondary corner motion on a rounded vowel or a lip seal.
    curl: (1 - p.press) * (1 - p.round) * (0.62 * accent + 3.9 * mouthLift + 1.6 * lift),
    parting: stretch * (0.23 * accent + 0.77 * mouthLift),
  }
}
