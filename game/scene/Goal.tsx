'use client'

import { useFrame } from '@react-three/fiber'
import { CuboidCollider, RigidBody } from '@react-three/rapier'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'

import { audio } from '../audio'
import {
  COLORS,
  GOAL_HALF_WIDTH,
  GOAL_HEIGHT,
  GOAL_LINE_Z,
  NET_DEPTH,
  POST_RADIUS,
} from '../constants'
import { ballWorld, punchShake } from '../refs'

function useNetTexture(width: number, height: number) {
  return useMemo(() => {
    const size = 64
    const canvas = document.createElement('canvas')
    canvas.width = size
    canvas.height = size
    const ctx = canvas.getContext('2d')!
    ctx.clearRect(0, 0, size, size)
    ctx.strokeStyle = 'rgba(255,255,255,0.9)'
    ctx.lineWidth = 1.5
    const cells = 9
    const step = size / cells
    for (let i = 0; i <= cells; i++) {
      ctx.beginPath()
      ctx.moveTo(i * step, 0)
      ctx.lineTo(i * step, size)
      ctx.moveTo(0, i * step)
      ctx.lineTo(size, i * step)
      ctx.stroke()
    }
    const tex = new THREE.CanvasTexture(canvas)
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping
    tex.repeat.set(width * 1.6, height * 1.6)
    return tex
  }, [width, height])
}

/**
 * A translucent "net" panel. We fake the mesh with a repeating grid texture on a
 * plane rather than modelling strands — cheap, and reads clearly as netting.
 */
function NetPanel({
  width,
  height,
  position,
  rotation = [0, 0, 0],
}: {
  width: number
  height: number
  position: [number, number, number]
  rotation?: [number, number, number]
}) {
  const texture = useNetTexture(width, height)

  return (
    <mesh position={position} rotation={rotation}>
      <planeGeometry args={[width, height]} />
      <meshStandardMaterial
        map={texture}
        color={COLORS.net}
        transparent
        opacity={0.28}
        side={THREE.DoubleSide}
        depthWrite={false}
      />
    </mesh>
  )
}

// Back-net cloth sim resolution.
const NET_SX = 26
const NET_SY = 12
const NET_VERTS = (NET_SX + 1) * (NET_SY + 1)

/**
 * The back net as a live cloth: the ball bulges it on the way in, the impact
 * ripples outward through neighboring strands, and the whole panel springs
 * back with a wobble. Also breathes faintly in the stadium air. Nothing sells
 * a goal like the net ripple.
 */
function DynamicBackNet({ backZ }: { backZ: number }) {
  const texture = useNetTexture(GOAL_HALF_WIDTH * 2, GOAL_HEIGHT)
  const geo = useRef<THREE.PlaneGeometry>(null)
  const sim = useRef({ off: new Float32Array(NET_VERTS), vel: new Float32Array(NET_VERTS) })

  useFrame((state, rawDt) => {
    const g = geo.current
    if (!g) return
    const dt = Math.min(rawDt, 0.033)
    const pos = g.attributes.position as THREE.BufferAttribute
    const { off, vel } = sim.current
    const t = state.clock.elapsedTime

    // How hard the ball is pressing into the net plane right now (it only
    // bulges when the ball is at/behind the goal line, i.e. a goal).
    const behindLine = ballWorld.z < GOAL_LINE_Z + 0.15
    const press = behindLine ? Math.max(0, 0.8 - Math.max(0, ballWorld.z - backZ)) : 0

    let live = false
    for (let iy = 0; iy <= NET_SY; iy++) {
      for (let ix = 0; ix <= NET_SX; ix++) {
        const i = iy * (NET_SX + 1) + ix
        // Vertex world position (plane rows run top→bottom, centered on x=0).
        const wx = (ix / NET_SX - 0.5) * GOAL_HALF_WIDTH * 2
        const wy = GOAL_HEIGHT - (iy / NET_SY) * GOAL_HEIGHT

        let target = 0
        if (press > 0) {
          const dx = wx - ballWorld.x
          const dy = wy - ballWorld.y
          target = press * 1.15 * Math.exp(-(dx * dx + dy * dy) / 0.32)
        }
        // Spring toward the push, then ring back down.
        vel[i] += (target - off[i]) * 160 * dt
        vel[i] *= Math.exp(-5.5 * dt)
        off[i] += vel[i] * dt
        // Idle breeze so the net never looks frozen.
        const breeze = Math.sin(t * 1.1 + wx * 1.7 + wy * 2.3) * 0.012
        const z = -(off[i] + breeze * (0.3 + iy / NET_SY)) // sag more toward the turf
        if (Math.abs(off[i]) > 0.001 || Math.abs(vel[i]) > 0.001) live = true
        pos.setZ(i, z)
      }
    }

    // Ripple spread: nudge each strand toward its neighbors (cheap cloth).
    if (live) {
      for (let iy = 1; iy < NET_SY; iy++) {
        for (let ix = 1; ix < NET_SX; ix++) {
          const i = iy * (NET_SX + 1) + ix
          const avg = (off[i - 1] + off[i + 1] + off[i - (NET_SX + 1)] + off[i + (NET_SX + 1)]) / 4
          off[i] += (avg - off[i]) * Math.min(1, 8 * dt)
        }
      }
    }

    pos.needsUpdate = true
  })

  return (
    <mesh position={[0, GOAL_HEIGHT / 2, backZ]}>
      <planeGeometry ref={geo} args={[GOAL_HALF_WIDTH * 2, GOAL_HEIGHT, NET_SX, NET_SY]} />
      <meshStandardMaterial
        map={texture}
        color={COLORS.net}
        transparent
        opacity={0.3}
        side={THREE.DoubleSide}
        depthWrite={false}
      />
    </mesh>
  )
}

/**
 * Goal frame: two round uprights, a round crossbar, and net panels across the
 * back, sides, and top.
 */
export function Goal() {
  const backZ = GOAL_LINE_Z - NET_DEPTH

  return (
    <group>
      {/* Uprights */}
      {[-GOAL_HALF_WIDTH, GOAL_HALF_WIDTH].map((x) => (
        <mesh key={x} position={[x, GOAL_HEIGHT / 2, GOAL_LINE_Z]} castShadow>
          <cylinderGeometry args={[POST_RADIUS, POST_RADIUS, GOAL_HEIGHT, 12]} />
          <meshStandardMaterial color={COLORS.post} roughness={0.35} />
        </mesh>
      ))}
      {/* Crossbar */}
      <mesh position={[0, GOAL_HEIGHT, GOAL_LINE_Z]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry
          args={[POST_RADIUS, POST_RADIUS, GOAL_HALF_WIDTH * 2 + POST_RADIUS * 2, 12]}
        />
        <meshStandardMaterial color={COLORS.post} roughness={0.35} />
      </mesh>

      {/* Back net — a live cloth that ripples when the ball goes in */}
      <DynamicBackNet backZ={backZ} />
      {/* Side nets */}
      <NetPanel
        width={NET_DEPTH}
        height={GOAL_HEIGHT}
        position={[-GOAL_HALF_WIDTH, GOAL_HEIGHT / 2, GOAL_LINE_Z - NET_DEPTH / 2]}
        rotation={[0, Math.PI / 2, 0]}
      />
      <NetPanel
        width={NET_DEPTH}
        height={GOAL_HEIGHT}
        position={[GOAL_HALF_WIDTH, GOAL_HEIGHT / 2, GOAL_LINE_Z - NET_DEPTH / 2]}
        rotation={[0, Math.PI / 2, 0]}
      />
      {/* Top net */}
      <NetPanel
        width={GOAL_HALF_WIDTH * 2}
        height={NET_DEPTH}
        position={[0, GOAL_HEIGHT, GOAL_LINE_Z - NET_DEPTH / 2]}
        rotation={[Math.PI / 2, 0, 0]}
      />

      {/* Frame colliders — rigid and springy, so a post/bar rattle reads right. */}
      <RigidBody
        type="fixed"
        colliders={false}
        restitution={0.5}
        friction={0.35}
        onCollisionEnter={({ other }) => {
          const tag = (other.rigidBody?.userData as { tag?: string } | undefined)?.tag
          if (tag !== 'ball') return
          audio.post()
          punchShake(0.14)
        }}
      >
        <CuboidCollider
          args={[POST_RADIUS, GOAL_HEIGHT / 2, POST_RADIUS]}
          position={[-GOAL_HALF_WIDTH, GOAL_HEIGHT / 2, GOAL_LINE_Z]}
        />
        <CuboidCollider
          args={[POST_RADIUS, GOAL_HEIGHT / 2, POST_RADIUS]}
          position={[GOAL_HALF_WIDTH, GOAL_HEIGHT / 2, GOAL_LINE_Z]}
        />
        <CuboidCollider
          args={[GOAL_HALF_WIDTH + POST_RADIUS, POST_RADIUS, POST_RADIUS]}
          position={[0, GOAL_HEIGHT, GOAL_LINE_Z]}
        />
      </RigidBody>

      {/* Net colliders — soft and grippy, so shots die in the net instead of bouncing out. */}
      <RigidBody type="fixed" colliders={false} restitution={0.06} friction={0.9}>
        <CuboidCollider
          args={[GOAL_HALF_WIDTH, GOAL_HEIGHT / 2, 0.03]}
          position={[0, GOAL_HEIGHT / 2, GOAL_LINE_Z - NET_DEPTH]}
        />
        <CuboidCollider
          args={[0.03, GOAL_HEIGHT / 2, NET_DEPTH / 2]}
          position={[-GOAL_HALF_WIDTH, GOAL_HEIGHT / 2, GOAL_LINE_Z - NET_DEPTH / 2]}
        />
        <CuboidCollider
          args={[0.03, GOAL_HEIGHT / 2, NET_DEPTH / 2]}
          position={[GOAL_HALF_WIDTH, GOAL_HEIGHT / 2, GOAL_LINE_Z - NET_DEPTH / 2]}
        />
        <CuboidCollider
          args={[GOAL_HALF_WIDTH, 0.03, NET_DEPTH / 2]}
          position={[0, GOAL_HEIGHT, GOAL_LINE_Z - NET_DEPTH / 2]}
        />
      </RigidBody>
    </group>
  )
}
