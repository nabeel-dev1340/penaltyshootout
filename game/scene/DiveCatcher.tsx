'use client'

import type { ThreeEvent } from '@react-three/fiber'

import { clampDive } from '../ai'
import { GOAL_LINE_Z } from '../constants'
import { keeperById } from '../players'
import { hoverDive } from '../refs'
import { useGame } from '../store'

/**
 * Dive input for the front camera view: an invisible surface on the goal
 * plane. While you defend, the pointer raycasts onto it — hovering shows a
 * target marker exactly where your gloves would go (AimReticle renders it),
 * and pressing commits the dive there. This replaces the old screen-space
 * mapping, which stopped matching the goal once defending moved to the
 * pulled-back front view.
 */
export function DiveCatcher() {
  // Online dives are pre-committed in the dive-pick phase — no live input.
  const defending = (phase: string) =>
    (phase === 'keep-ready' || phase === 'keep-flight') &&
    useGame.getState().mode !== 'online'

  const clampToEnvelope = (x: number, y: number) => {
    const s = useGame.getState()
    return clampDive(keeperById(s.playerKeeperId), x, y)
  }

  const onMove = (e: ThreeEvent<PointerEvent>) => {
    const s = useGame.getState()
    if (!defending(s.phase) || s.dive) {
      hoverDive.active = false
      return
    }
    const p = clampToEnvelope(e.point.x, e.point.y)
    hoverDive.x = p.x
    hoverDive.y = p.y
    hoverDive.active = true
  }

  const onDown = (e: ThreeEvent<PointerEvent>) => {
    const s = useGame.getState()
    if (!defending(s.phase)) return
    const p = clampToEnvelope(e.point.x, e.point.y)
    hoverDive.active = false
    s.commitDive(p.x, p.y)
  }

  return (
    <mesh
      position={[0, 8, GOAL_LINE_Z]}
      onPointerMove={onMove}
      onPointerDown={onDown}
      onPointerLeave={() => {
        hoverDive.active = false
      }}
    >
      {/* Tall and wide so any tap in front of the goal lands on it. */}
      <planeGeometry args={[80, 40]} />
      <meshBasicMaterial transparent opacity={0} depthWrite={false} />
    </mesh>
  )
}
