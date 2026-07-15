'use client'

import { useFrame } from '@react-three/fiber'
import { useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

import { CROWD_PALETTE } from '../constants'
import { crowdMood } from '../refs'
import { useGame } from '../store'
import { venueById, type Venue } from '../venues'
import { rowLocal, standToWorld, STANDS } from './stadiumLayout'

type Pose = 'stand' | 'sit' | 'cheer'

interface Fan {
  pos: [number, number, number]
  rotY: number
  tilt: number
  scaleY: number
  color: string
  skin: string
  phase: number
  pose: Pose
}

const SPACING = 0.82
const SKINS = ['#e8b58f', '#c98b62', '#8d5a3b', '#f0c8a0', '#b57547', '#6b4226']
const HEAD_Y = 0.46 // head center above the fan origin (before scaleY)

function buildFans(venue: Venue): Fan[] {
  const fans: Fan[] = []
  for (const stand of STANDS) {
    const palette = CROWD_PALETTE[stand.crowd]
    const seats = Math.floor((stand.length - 1.6) / SPACING)
    for (let i = 0; i < venue.rows; i++) {
      const { y, z } = rowLocal(i)
      for (let j = 0; j < seats; j++) {
        if (Math.random() > venue.crowdDensity) continue
        const r = Math.random()
        const pose: Pose = r < 0.3 ? 'sit' : r < 0.82 ? 'stand' : 'cheer'
        const lx = -stand.length / 2 + 0.8 + j * SPACING + (Math.random() - 0.5) * 0.25
        const pos = standToWorld(
          stand,
          lx,
          y + (pose === 'sit' ? 0.2 : 0.34),
          z + (Math.random() - 0.5) * 0.2,
        )
        fans.push({
          pos,
          rotY: stand.rotY + Math.PI + (Math.random() - 0.5) * 0.4,
          tilt: (Math.random() - 0.5) * 0.12,
          scaleY: 0.88 + Math.random() * 0.32,
          color: palette[(Math.random() * palette.length) | 0],
          skin: SKINS[(Math.random() * SKINS.length) | 0],
          phase: Math.random() * Math.PI * 2,
          pose,
        })
      }
    }
  }
  return fans
}

/**
 * A little person, not a capsule: torso with shoulders, two arms (down,
 * folded, or raised in a V depending on the pose), stub legs for standers.
 * Merged into a single geometry so each pose variant is one instanced draw.
 */
function fanGeometry(pose: Pose): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = []
  const add = (
    g: THREE.BufferGeometry,
    x: number,
    y: number,
    z: number,
    rz = 0,
    rx = 0,
  ) => {
    g.rotateX(rx)
    g.rotateZ(rz)
    g.translate(x, y, z)
    parts.push(g)
  }

  // torso (slightly flattened) + shoulder bar
  const torso = new THREE.CapsuleGeometry(0.13, pose === 'sit' ? 0.2 : 0.3, 3, 6)
  torso.scale(1.15, 1, 0.8)
  add(torso, 0, 0.05, 0)

  // arms
  const armLen = 0.24
  const arm = () => new THREE.CapsuleGeometry(0.042, armLen, 2, 5)
  if (pose === 'cheer') {
    add(arm(), -0.17, 0.32, 0, 2.55)
    add(arm(), 0.17, 0.32, 0, -2.55)
  } else if (pose === 'sit') {
    add(arm(), -0.17, 0.02, 0.03, 0.5, -0.5)
    add(arm(), 0.17, 0.02, 0.03, -0.5, -0.5)
  } else {
    add(arm(), -0.175, 0.0, 0, 0.28)
    add(arm(), 0.175, 0.0, 0, -0.28)
  }

  // stub legs for standers (sitters' legs hide behind the row below)
  if (pose === 'stand') {
    const leg = () => new THREE.CapsuleGeometry(0.05, 0.16, 2, 5)
    add(leg(), -0.07, -0.3, 0)
    add(leg(), 0.07, -0.3, 0)
  }

  return mergeGeometries(parts)
}

// Shared uniforms — all crowd materials point at the same objects, so one
// useFrame update drives every variant in sync.
const uniforms = {
  uTime: { value: 0 },
  uHype: { value: 0.12 },
}

/**
 * Patch a standard material so every instance bobs on the GPU: a per-instance
 * phase attribute + time/hype uniforms displace the whole fan vertically —
 * an idle murmur at rest, jumping in waves when the crowd erupts.
 */
function makeBounceMaterial() {
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.95 })
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime
    shader.uniforms.uHype = uniforms.uHype
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute float aPhase;
        uniform float uTime;
        uniform float uHype;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float crowdWave = sin(uTime * (5.0 + sin(aPhase) * 1.5) + aPhase * 13.0);
        float crowdJump = max(0.0, crowdWave) * (0.55 + 0.45 * sin(aPhase * 91.0));
        transformed.y += crowdJump * (0.02 + uHype * 0.45);`,
      )
  }
  return mat
}

/** One instanced pose variant of the crowd bodies. */
function FanVariant({ fans, pose }: { fans: Fan[]; pose: Pose }) {
  const ref = useRef<THREE.InstancedMesh>(null)
  const subset = useMemo(() => fans.filter((f) => f.pose === pose), [fans, pose])
  const phases = useMemo(() => new Float32Array(subset.map((f) => f.phase)), [subset])
  const geometry = useMemo(() => {
    const g = fanGeometry(pose)
    g.setAttribute('aPhase', new THREE.InstancedBufferAttribute(phases, 1))
    return g
  }, [pose, phases])
  const material = useMemo(() => makeBounceMaterial(), [])

  useLayoutEffect(() => {
    const mesh = ref.current
    if (!mesh) return
    const dummy = new THREE.Object3D()
    const color = new THREE.Color()
    subset.forEach((f, i) => {
      dummy.position.set(...f.pos)
      dummy.rotation.set(f.tilt, f.rotY, 0)
      dummy.scale.set(1, f.scaleY, 1)
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)
      mesh.setColorAt(i, color.setStyle(f.color))
    })
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  }, [subset])

  if (subset.length === 0) return null
  return (
    <instancedMesh
      ref={ref}
      args={[geometry, material, subset.length]}
      castShadow={pose !== 'sit'}
    />
  )
}

/** All the heads in one instanced mesh, bouncing with the same phases. */
function Heads({ fans }: { fans: Fan[] }) {
  const ref = useRef<THREE.InstancedMesh>(null)
  const phases = useMemo(() => new Float32Array(fans.map((f) => f.phase)), [fans])
  const geometry = useMemo(() => {
    const g = new THREE.SphereGeometry(0.105, 8, 7)
    g.setAttribute('aPhase', new THREE.InstancedBufferAttribute(phases, 1))
    return g
  }, [phases])
  const material = useMemo(() => makeBounceMaterial(), [])

  useLayoutEffect(() => {
    const mesh = ref.current
    if (!mesh) return
    const dummy = new THREE.Object3D()
    const color = new THREE.Color()
    fans.forEach((f, i) => {
      dummy.position.set(f.pos[0], f.pos[1] + HEAD_Y * f.scaleY, f.pos[2])
      dummy.scale.setScalar(f.scaleY)
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)
      mesh.setColorAt(i, color.setStyle(f.skin))
    })
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  }, [fans])

  return <instancedMesh ref={ref} args={[geometry, material, fans.length]} />
}

/** The crowd — pose-varied instanced fans whose bounce follows crowdMood. */
export function Crowd() {
  const venue = venueById(useGame((s) => s.venueId))
  const fans = useMemo(() => buildFans(venue), [venue])

  useFrame((state, dt) => {
    uniforms.uTime.value = state.clock.elapsedTime
    // Ease toward the mood target, and let the target decay to a murmur.
    crowdMood.level += (crowdMood.target - crowdMood.level) * (1 - Math.exp(-6 * dt))
    crowdMood.target += (0.08 - crowdMood.target) * (1 - Math.exp(-0.55 * dt))
    uniforms.uHype.value = crowdMood.level
  })

  return (
    <group key={venue.id}>
      <FanVariant fans={fans} pose="stand" />
      <FanVariant fans={fans} pose="sit" />
      <FanVariant fans={fans} pose="cheer" />
      <Heads fans={fans} />
    </group>
  )
}
