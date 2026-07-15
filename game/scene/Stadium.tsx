'use client'

import { useMemo } from 'react'
import * as THREE from 'three'

import { COLORS, STADIUM } from '../constants'
import { useGame } from '../store'
import { venueById, type Venue } from '../venues'
import { rowLocal, STANDS } from './stadiumLayout'

/** Glowing LED ad-board strip — generic sponsors in the venue's palette. */
function makeAdTexture(venue: Venue) {
  const W = 1024
  const H = 64
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = venue.lightsOn ? COLORS.adBoard : '#e8e8e8'
  ctx.fillRect(0, 0, W, H)
  const ads = ['PENALTY LEAGUE', '★ SHOOTOUT ★', 'GOAL-LINE TECH', 'FIVE KICKS']
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = '700 30px system-ui, sans-serif'
  ads.forEach((text, i) => {
    ctx.fillStyle = venue.adColors[i % venue.adColors.length]
    ctx.fillText(text, (i + 0.5) * (W / ads.length), H / 2)
  })
  const tex = new THREE.CanvasTexture(canvas)
  tex.wrapS = THREE.RepeatWrapping
  tex.anisotropy = 4
  return tex
}

/** One straight stand: a low front wall + ad board, tiered steps, back wall, roof. */
function Stand({
  x,
  z,
  rotY,
  length,
  venue,
  adTexture,
}: {
  x: number
  z: number
  rotY: number
  length: number
  venue: Venue
  adTexture: THREE.Texture
}) {
  const topY = STADIUM.wallH + STADIUM.rowRise * venue.rows
  const backZ = rowLocal(venue.rows - 1).z - STADIUM.rowDepth

  const ad = useMemo(() => {
    const t = adTexture.clone()
    t.needsUpdate = true
    t.repeat.set(Math.max(1, Math.round(length / 26)), 1)
    return t
  }, [adTexture, length])

  return (
    <group position={[x, 0, z]} rotation={[0, rotY, 0]}>
      {/* Perimeter wall */}
      <mesh position={[0, STADIUM.wallH / 2, 0]} receiveShadow>
        <boxGeometry args={[length, STADIUM.wallH, 0.3]} />
        <meshStandardMaterial color={venue.concrete} roughness={0.95} />
      </mesh>
      {/* LED ad board */}
      <mesh position={[0, STADIUM.wallH * 0.62, 0.18]}>
        <boxGeometry args={[length, 0.55, 0.06]} />
        <meshStandardMaterial
          map={ad}
          emissiveMap={ad}
          emissive="#ffffff"
          emissiveIntensity={venue.adEmissive}
          roughness={0.5}
        />
      </mesh>

      {/* Tiered seating steps */}
      {Array.from({ length: venue.rows }).map((_, i) => {
        const { y, z: lz } = rowLocal(i)
        return (
          <mesh key={i} position={[0, y - STADIUM.rowRise * 0.5, lz]} receiveShadow castShadow>
            <boxGeometry args={[length, STADIUM.rowRise, STADIUM.rowDepth]} />
            <meshStandardMaterial
              color={i % 2 === 0 ? venue.standStructure : venue.standFront}
              roughness={0.9}
            />
          </mesh>
        )
      })}

      {/* Back wall */}
      <mesh position={[0, topY / 2, backZ]} receiveShadow>
        <boxGeometry args={[length + 1, topY + 1, 0.6]} />
        <meshStandardMaterial color={venue.standFront} roughness={0.95} />
      </mesh>

      {/* Roof overhang with an under-lip light strip (roofed venues only) */}
      {venue.roof && (
        <>
          <mesh
            position={[0, topY + 2.4, backZ + venue.rows * STADIUM.rowDepth * 0.4]}
            rotation={[0.12, 0, 0]}
            castShadow
          >
            <boxGeometry args={[length + 3, 0.4, venue.rows * STADIUM.rowDepth * 0.85]} />
            <meshStandardMaterial color={venue.roofColor} roughness={0.8} metalness={0.2} />
          </mesh>
          {venue.lightsOn && (
            <mesh
              position={[0, topY + 2.05, backZ + venue.rows * STADIUM.rowDepth * 0.78]}
              rotation={[0.12, 0, 0]}
            >
              <boxGeometry args={[length + 2, 0.08, 0.1]} />
              <meshStandardMaterial color="#dfe8ff" emissive="#dfe8ff" emissiveIntensity={1.4} />
            </mesh>
          )}
        </>
      )}
    </group>
  )
}

/** Soft additive halo sprite for the floodlight banks. */
function useGlowTexture() {
  return useMemo(() => {
    const size = 128
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = size
    const ctx = canvas.getContext('2d')!
    const grad = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2)
    grad.addColorStop(0, 'rgba(255,246,214,0.9)')
    grad.addColorStop(0.35, 'rgba(255,240,200,0.28)')
    grad.addColorStop(1, 'rgba(255,240,200,0)')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, size, size)
    return new THREE.CanvasTexture(canvas)
  }, [])
}

function FloodlightTower({
  position,
  lit,
  glow,
}: {
  position: [number, number, number]
  lit: boolean
  glow: THREE.Texture
}) {
  return (
    <group position={position}>
      <mesh position={[0, 7, 0]} castShadow>
        <cylinderGeometry args={[0.25, 0.35, 14, 8]} />
        <meshStandardMaterial color={COLORS.floodPole} roughness={0.7} metalness={0.4} />
      </mesh>
      <group position={[0, 14.4, 0]}>
        <mesh>
          <boxGeometry args={[3.4, 1.5, 0.4]} />
          <meshStandardMaterial color="#181a1f" roughness={0.6} />
        </mesh>
        {Array.from({ length: 12 }).map((_, i) => (
          <mesh key={i} position={[-1.35 + (i % 4) * 0.9, 0.4 - Math.floor(i / 4) * 0.55, 0.24]}>
            <boxGeometry args={[0.7, 0.42, 0.12]} />
            <meshStandardMaterial
              color={COLORS.floodPanel}
              emissive={COLORS.floodPanel}
              emissiveIntensity={lit ? 2.4 : 0}
            />
          </mesh>
        ))}
        {lit && (
          <sprite scale={[7, 5, 1]} position={[0, 0, 0.6]}>
            <spriteMaterial map={glow} blending={THREE.AdditiveBlending} depthWrite={false} transparent />
          </sprite>
        )}
      </group>
    </group>
  )
}

/** The stadium bowl surrounding the pitch, styled by the active venue. */
export function Stadium() {
  const cx = STADIUM.sideX + 2.5
  const glow = useGlowTexture()
  const venue = venueById(useGame((s) => s.venueId))
  const adTexture = useMemo(() => makeAdTexture(venue), [venue])

  const towers: [number, number, number][] =
    venue.towers === 4
      ? [
          [cx, 0, STADIUM.northZ - 2],
          [-cx, 0, STADIUM.northZ - 2],
          [cx, 0, STADIUM.southZ + 2],
          [-cx, 0, STADIUM.southZ + 2],
        ]
      : [
          [cx, 0, STADIUM.northZ - 2],
          [-cx, 0, STADIUM.southZ + 2],
        ]

  return (
    <group key={venue.id}>
      {STANDS.map((s, i) => (
        <Stand
          key={i}
          x={s.x}
          z={s.z}
          rotY={s.rotY}
          length={s.length}
          venue={venue}
          adTexture={adTexture}
        />
      ))}
      {towers.map((p, i) => (
        <FloodlightTower key={i} position={p} lit={venue.lightsOn} glow={glow} />
      ))}
    </group>
  )
}
