'use client'

import dynamic from 'next/dynamic'

import { ErrorBoundary } from './ErrorBoundary'
import { Hud } from './hud/Hud'
import { useControls } from './input/useControls'
import { MatchController } from './MatchController'

// WebGL needs the browser, so load the canvas client-only. `ssr: false` is valid
// here because GameShell is a Client Component.
const GameCanvas = dynamic(() => import('./GameCanvas').then((m) => m.GameCanvas), {
  ssr: false,
  loading: () => (
    <div className="grid h-full w-full place-items-center bg-[#0a1526] text-sm text-white/50">
      Loading arena…
    </div>
  ),
})

export function GameShell() {
  const controls = useControls()

  return (
    <div
      className="relative h-dvh w-full touch-none overflow-hidden bg-[#0a1526] select-none"
      {...controls}
    >
      <ErrorBoundary>
        <GameCanvas />
      </ErrorBoundary>
      <Hud />
      <MatchController />
    </div>
  )
}
