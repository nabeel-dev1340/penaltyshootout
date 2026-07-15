'use client'

import { CuboidCollider, Physics, RigidBody } from '@react-three/rapier'

import { GRAVITY } from '../constants'
import { AimReticle } from './AimReticle'
import { Ball } from './Ball'
import { CameraRig } from './CameraRig'
import { Crowd } from './Crowd'
import { DiveCatcher } from './DiveCatcher'
import { Goal } from './Goal'
import { Keeper } from './Keeper'
import { Lights } from './Lights'
import { Pitch } from './Pitch'
import { Shooter } from './Shooter'
import { Stadium } from './Stadium'

/** Everything that lives inside the R3F <Canvas>. */
export function Scene() {
  return (
    <>
      <CameraRig />
      <Lights />

      {/* Decorative surroundings — no physics. */}
      <Stadium />
      <Crowd />

      <Physics gravity={GRAVITY} timeStep={1 / 60} interpolate>
        {/* Ground collider (top surface at y = 0). */}
        <RigidBody type="fixed" colliders={false} friction={0.9} restitution={0.3}>
          <CuboidCollider args={[30, 0.5, 45]} position={[0, -0.5, -6]} />
        </RigidBody>

        <Pitch />
        <Goal />
        <Keeper />
        <Shooter />
        <Ball />
      </Physics>

      <AimReticle />
      <DiveCatcher />
    </>
  )
}
