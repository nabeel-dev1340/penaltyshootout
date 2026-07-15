import * as THREE from 'three'

/**
 * Frame-rate data shared between scene systems without going through React
 * state (these change every frame; zustand would thrash re-renders).
 */

/** The ball's live world position — written by Ball, read by CameraRig. */
export const ballWorld = new THREE.Vector3(0, 0.11, 0)

/** Camera shake impulse: magnitude decays after `at`. */
export const shake = { mag: 0, at: 0 }

export function punchShake(mag: number) {
  const now = performance.now() / 1000
  // Stack with any live shake instead of replacing a bigger one.
  const remaining = shake.mag * Math.exp(-(now - shake.at) * 7)
  shake.mag = Math.min(0.5, Math.max(remaining, mag))
  shake.at = now
}

/**
 * Where the pointer is hovering on the goal plane while lining up a dive —
 * written by DiveCatcher, read by AimReticle for the pre-commit marker.
 */
export const hoverDive = { x: 0, y: 1, active: false }

/**
 * Per-kick flight recording for the broadcast replay: ball transform samples
 * keyed by seconds since launch. Written by Ball during flight (and through
 * the net-hit while the banner shows), consumed by the slow-mo playback.
 */
export interface KickFrame {
  t: number
  x: number
  y: number
  z: number
  qx: number
  qy: number
  qz: number
  qw: number
}
// `actionT` marks the decisive moment (keeper touch or line crossing) in
// flight-seconds — the replay window is centered on it, not on the aftermath.
export const kickRec = { frames: [] as KickFrame[], actionT: 0 }

/**
 * Live replay playback state (timing lives here; the reactive on/off flag is
 * `replaying` in the store so the HUD badge can subscribe).
 *   start — wall-clock second playback began
 *   t0    — where in the recorded flight the window starts
 *   dur   — length of the replayed window (flight seconds)
 */
export const replay = { start: 0, t0: 0, dur: 0 }

/**
 * Crowd mood: 0 = murmuring sway, 1 = full eruption. The Crowd shader eases
 * `level` toward `target`, and `target` decays back to a baseline over time.
 */
export const crowdMood = { target: 0.12, level: 0.12 }

export function cheer(intensity: number) {
  crowdMood.target = Math.max(crowdMood.target, Math.min(1, intensity))
}
