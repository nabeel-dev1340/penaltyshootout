'use client'

import { Canvas, useThree } from '@react-three/fiber'
import { Suspense, useEffect } from 'react'
import * as THREE from 'three'

import { Scene } from './scene/Scene'
import { useGame } from './store'
import { venueById } from './venues'

// Module-level so the mutation of the renderer stays out of render/effect
// bodies (react-hooks/immutability).
function applyExposure(gl: THREE.WebGLRenderer, exposure: number) {
  gl.toneMappingExposure = exposure
}

/** Sky, fog, and exposure follow the selected venue. */
function Atmosphere() {
  const venue = venueById(useGame((s) => s.venueId))
  const gl = useThree((s) => s.gl)

  useEffect(() => {
    applyExposure(gl, venue.exposure)
  }, [gl, venue])

  return (
    <>
      <color attach="background" args={[venue.sky]} />
      <fog attach="fog" args={[venue.fog.color, venue.fog.near, venue.fog.far]} />
    </>
  )
}

/**
 * The WebGL canvas. Rendered client-only (mounted via a dynamic import with
 * `ssr: false`) because Three.js needs the browser. Camera starts in the
 * shooter pose; CameraRig damps it into place each frame.
 */
export function GameCanvas() {
  return (
    <Canvas
      shadows={{ enabled: true, type: THREE.PCFShadowMap }}
      // Cap DPR below native retina: at 3x the fill cost quadruples for no
      // visible gain at arm's length, and frame pacing on phones suffers.
      dpr={[1, 1.75]}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
      camera={{ position: [0, 2.35, 6.6], fov: 50, near: 0.1, far: 120 }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping
      }}
    >
      <Atmosphere />
      {/* Rapier's <Physics> suspends while its WASM loads — needs a boundary. */}
      <Suspense fallback={null}>
        <Scene />
      </Suspense>
    </Canvas>
  )
}
