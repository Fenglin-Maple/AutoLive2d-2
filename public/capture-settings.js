// Camera tuning lives outside the model. Never persist the preview opt-in,
// media permissions, calibration, or any tracked coordinates.
export const trackingStorageKey = 'lin-tracking-v1'
export const trackingProfiles = {
  light: { gain: 1, expression: 1, smoothing: 0.62, fps: 15 },
  balanced: { gain: 1, expression: 1, smoothing: 0.5, fps: 30 },
  responsive: { gain: 1.15, expression: 1.1, smoothing: 0.22, fps: 60 },
  steady: { gain: 0.9, expression: 1, smoothing: 0.8, fps: 30 },
}
const fields = Object.keys(trackingProfiles.balanced)
export function trackingProfile(settings) {
  return (
    Object.keys(trackingProfiles).find((id) =>
      fields.every((k) => settings[k] === trackingProfiles[id][k]),
    ) ?? 'custom'
  )
}
export function tuning(input) {
  const out = { ...trackingProfiles.balanced }
  for (const [k, lo, hi] of [
    ['gain', 0.4, 2],
    ['expression', 0.5, 1.8],
    ['smoothing', 0, 1],
  ]) {
    const n = input?.[k]
    if (Number.isFinite(n) && n >= lo && n <= hi) out[k] = Math.round(n * 100) / 100
  }
  if ([15, 24, 30, 60].includes(input?.fps)) out.fps = input.fps
  return out
}

// 50% gives the original 20/s response. Use elapsed time so the render
// loop and inference loop can run at different rates.
export const headResponse = (smoothing) => 80 / 16 ** smoothing

// Preserve fractional deadlines (e.g. 24 samples on a 30 Hz source).
// A long pause consumes no queued work; the next frame starts a new period.
export class SampleClock {
  accept(now, fps) {
    const step = 1000 / fps
    if (this.fps !== fps || now - this.next >= step) {
      this.fps = fps
      this.next = now
    }
    if (now + 1.5 < this.next) return false
    this.next += step
    return true
  }
}
