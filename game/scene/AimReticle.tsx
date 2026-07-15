'use client'

import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import * as THREE from 'three'

import { aimToTarget } from '../ai'
import { GOAL_LINE_Z } from '../constants'
import { hoverDive } from '../refs'
import { useGame } from '../store'

/**
 * Two markers on the goal plane: the aim reticle while you line up a shot
 * (tinted by power), and a glove marker showing where your committed dive is
 * headed while you defend — essential feedback now that defending is viewed
 * from the front.
 */
export function AimReticle() {
  const ref = useRef<THREE.Group>(null)
  const mat = useRef<THREE.MeshBasicMaterial>(null)
  const diveRef = useRef<THREE.Group>(null)
  const hoverRef = useRef<THREE.Group>(null)

  useFrame(() => {
    const { phase, aim, dive, taker } = useGame.getState()
    const defending = taker === 'ai' && (phase === 'keep-ready' || phase === 'keep-flight')

    const group = ref.current
    if (group) {
      const visible = phase === 'shoot-aiming'
      group.visible = visible
      if (visible) {
        const [x, y] = aimToTarget(aim)
        group.position.set(x, y, GOAL_LINE_Z + 0.05)
        if (mat.current) {
          // green (accurate/soft) → red (powerful)
          mat.current.color.setHSL(0.33 - 0.33 * aim.power, 0.8, 0.55)
        }
      }
    }

    // Pre-commit hover: where the gloves would go if you tapped right now.
    const hg = hoverRef.current
    if (hg) {
      const show = defending && !dive && hoverDive.active
      hg.visible = show
      if (show) hg.position.set(hoverDive.x, hoverDive.y, GOAL_LINE_Z + 0.05)
    }

    const dg = diveRef.current
    if (dg) {
      const show = defending && dive !== null
      dg.visible = show
      if (show && dive) dg.position.set(dive.x, dive.y, GOAL_LINE_Z + 0.05)
    }
  })

  return (
    <>
      <group ref={ref} visible={false}>
        <mesh>
          <ringGeometry args={[0.22, 0.32, 32]} />
          <meshBasicMaterial ref={mat} transparent opacity={0.95} side={THREE.DoubleSide} />
        </mesh>
        <mesh>
          <circleGeometry args={[0.06, 16]} />
          <meshBasicMaterial color="#ffffff" transparent opacity={0.9} />
        </mesh>
      </group>

      {/* Hover preview while lining up the dive */}
      <group ref={hoverRef} visible={false}>
        <mesh>
          <ringGeometry args={[0.24, 0.34, 32]} />
          <meshBasicMaterial color="#ffffff" transparent opacity={0.55} side={THREE.DoubleSide} />
        </mesh>
        <mesh>
          <circleGeometry args={[0.05, 16]} />
          <meshBasicMaterial color="#ffffff" transparent opacity={0.5} />
        </mesh>
      </group>

      {/* Committed dive target */}
      <group ref={diveRef} visible={false}>
        <mesh>
          <ringGeometry args={[0.2, 0.3, 32]} />
          <meshBasicMaterial color="#ffd23a" transparent opacity={0.9} side={THREE.DoubleSide} />
        </mesh>
        <mesh>
          <circleGeometry args={[0.05, 16]} />
          <meshBasicMaterial color="#ffd23a" transparent opacity={0.85} />
        </mesh>
      </group>
    </>
  )
}
