'use client'

import { GOAL_LINE_Z } from '../constants'
import { useGame } from '../store'
import { venueById } from '../venues'

/**
 * Venue-driven lighting rig: a key light casts the shadows, an opposing fill
 * keeps bodies out of black, and a hemisphere carries the sky bounce. Night
 * venues read as floodlights, the sunset venue as a low sun with long shadows,
 * the day venue as high sun. No HDRI so the scene needs no network fetch.
 */
export function Lights() {
  const venue = venueById(useGame((s) => s.venueId))

  return (
    <>
      <hemisphereLight args={[venue.hemi.sky, venue.hemi.ground, venue.hemi.intensity]} />
      <ambientLight intensity={venue.ambient} />
      <directionalLight
        color={venue.key.color}
        position={venue.key.position}
        intensity={venue.key.intensity}
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-near={1}
        shadow-camera-far={60}
        shadow-camera-left={-16}
        shadow-camera-right={16}
        shadow-camera-top={16}
        shadow-camera-bottom={-16}
        shadow-bias={-0.0004}
        target-position={[0, 0, GOAL_LINE_Z]}
      />
      <directionalLight
        color={venue.fill.color}
        position={venue.fill.position}
        intensity={venue.fill.intensity}
      />
      {/* low rim from behind the goal so the keeper reads against the net */}
      <directionalLight color="#a9c2ff" position={[0, 4, GOAL_LINE_Z - 12]} intensity={0.35} />
    </>
  )
}
