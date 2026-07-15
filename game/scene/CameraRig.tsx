'use client'

import { useFrame, useThree } from '@react-three/fiber'
import { useRef } from 'react'
import * as THREE from 'three'

import { GOAL_LINE_Z } from '../constants'
import { ballWorld, replay, shake } from '../refs'
import { useGame } from '../store'

/**
 * Camera rig. Both halves are viewed from the front (behind the taker, facing
 * the goal): tight behind your striker when you shoot; pulled back and higher
 * when you defend, so you watch the opponent run in with your keeper framed
 * on the line. While a shot is in flight the look target leans toward the
 * live ball, and impact events (goal, post, save) kick in a decaying shake.
 */
const VIEWS = {
  shooter: {
    position: new THREE.Vector3(0, 2.35, 6.6),
    look: new THREE.Vector3(0, 1.15, GOAL_LINE_Z + 3),
  },
  keeper: {
    position: new THREE.Vector3(0, 3.4, 9.6),
    look: new THREE.Vector3(0, 1.0, GOAL_LINE_Z + 2),
  },
} as const

// Broadcast replay camera: beside the goal on the side the shot went,
// dollying gently like a rail cam behind the advertising boards. The side is
// latched at the cut so the camera doesn't flip mid-replay.
const replayPos = new THREE.Vector3()
const replaySide = { value: 1, latchedAt: 0 }
function replayView(out: THREE.Vector3, now: number, start: number) {
  if (replaySide.latchedAt !== start) {
    replaySide.latchedAt = start
    replaySide.value = ballWorld.x >= 0 ? 1 : -1
  }
  out.set(replaySide.value * 8.4, 2.3, GOAL_LINE_Z + 4.6 + Math.sin(now * 0.4) * 0.5)
  return out
}

const tmpLook = new THREE.Vector3()
const tmpBall = new THREE.Vector3()
const tmpShake = new THREE.Vector3()

const clamp = THREE.MathUtils.clamp

export function CameraRig() {
  const camera = useThree((s) => s.camera)
  const look = useRef(VIEWS.shooter.look.clone())

  useFrame((_, dt) => {
    const { taker, phase, mode, replaying } = useGame.getState()
    const now = performance.now() / 1000
    // Keeper view only when the AI is shooting at you — in a duel every kick
    // is human-taken, so both halves play from the shooter view.
    const view = taker === 'ai' && mode !== 'duel' ? VIEWS.keeper : VIEWS.shooter

    // Replay: hard-cut to the goal-side rail cam. The framing blends the goal
    // mouth with the ball so the net and keeper always stay in shot.
    if (replaying && phase === 'kick-result') {
      const rk = 1 - Math.pow(0.000001, dt) // near-instant cut, tiny smoothing
      camera.position.lerp(replayView(replayPos, now, replay.start), rk)
      tmpBall.set(
        clamp(ballWorld.x, -6, 6),
        clamp(ballWorld.y, 0.2, 3.5),
        clamp(ballWorld.z, GOAL_LINE_Z - 1.5, 2),
      )
      tmpLook.set(0, 1.1, GOAL_LINE_Z)
      tmpLook.lerp(tmpBall, 0.55)
      look.current.lerp(tmpLook, rk)
      camera.lookAt(look.current)
      return
    }

    const k = 1 - Math.pow(0.0015, dt)
    camera.position.lerp(view.position, k)

    // In flight (and just after), bias the look target toward the ball —
    // clamped near the goal frame so a wide miss can't drag the framing off
    // into the corner flag.
    tmpLook.copy(view.look)
    if (phase === 'shoot-flight' || phase === 'keep-flight' || phase === 'kick-result') {
      tmpBall.set(
        clamp(ballWorld.x, -5.5, 5.5),
        clamp(ballWorld.y, 0, 4),
        clamp(ballWorld.z, GOAL_LINE_Z - 2, 3),
      )
      tmpLook.lerp(tmpBall, phase === 'kick-result' ? 0.35 : 0.55)
    }
    look.current.lerp(tmpLook, k)

    // Impact shake: decaying wobble layered on the look target.
    const mag = shake.mag * Math.exp(-(now - shake.at) * 7)
    if (mag > 0.002) {
      tmpShake.set(Math.sin(now * 61) * mag, Math.cos(now * 53) * mag * 0.7, 0)
      tmpLook.copy(look.current).add(tmpShake)
      camera.lookAt(tmpLook)
    } else {
      camera.lookAt(look.current)
    }
  })

  return null
}
