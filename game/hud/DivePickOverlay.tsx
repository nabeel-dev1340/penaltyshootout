'use client'

import { useState } from 'react'

import { diveEnvelope } from '../ai'
import { GOAL_HALF_WIDTH, GOAL_HEIGHT } from '../constants'
import { keeperById, strikerById } from '../players'
import { defendingKeeperId, useGame } from '../store'
import { Avatar } from './Avatar'
import { GlovesIcon, KeeperIcon, KickOffIcon, LockIcon, LookAwayIcon } from './icons'

// The tappable area extends a touch beyond the frame (meters on the goal plane).
const PICK_HALF_W = GOAL_HALF_WIDTH + 0.55
const PICK_H = GOAL_HEIGHT + 0.35

/**
 * Duel-only secret phase: the defending player takes the device, taps where
 * their keeper will dive, locks it in, and hands back to the shooter. The pick
 * never renders once locked, so the shooter can't peek.
 */
export function DivePickOverlay() {
  const mode = useGame((s) => s.mode)
  const taker = useGame((s) => s.taker)
  const pendingDive = useGame((s) => s.pendingDive)
  const pickDive = useGame((s) => s.pickDive)
  const confirmDivePick = useGame((s) => s.confirmDivePick)
  const round = useGame((s) => s.round)
  const suddenDeath = useGame((s) => s.suddenDeath)
  const oppName = useGame((s) => s.online.oppName)

  const shooter = strikerById(useGame((s) => (s.taker === 'ai' ? s.aiStrikerId : s.playerStrikerId)))
  const keeper = keeperById(useGame(defendingKeeperId))

  const onlineMode = mode === 'online'
  // P1 owns the `player` side, P2 the `ai` side.
  const shooterLabel = taker === 'player' ? 'P1' : 'P2'
  const defenderLabel = taker === 'player' ? 'P2' : 'P1'
  const accent = defenderLabel === 'P1' ? 'text-emerald-400' : 'text-sky-400'
  const accentBg =
    defenderLabel === 'P1'
      ? 'bg-emerald-500 hover:bg-emerald-400'
      : 'bg-sky-500 hover:bg-sky-400'

  // Online skips the pass-the-device ceremony — you're alone on your screen.
  const [step, setStep] = useState<'handoff' | 'pick' | 'locked'>(
    onlineMode ? 'pick' : 'handoff',
  )

  const place = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1
    const ny = 1 - (e.clientY - rect.top) / rect.height
    pickDive(nx * PICK_HALF_W, ny * PICK_H)
  }

  const env = diveEnvelope(keeper)

  return (
    <div className="pointer-events-auto absolute inset-0 grid place-items-center bg-black/80 backdrop-blur-md">
      <div className="w-[min(94vw,30rem)] rounded-2xl bg-zinc-900/90 p-6 text-center ring-1 ring-white/10">
        <div className="text-[10px] font-bold uppercase tracking-widest text-white/50">
          {suddenDeath ? 'Sudden death' : `Round ${round}`} · keeper&apos;s call
          {onlineMode && ` · vs ${oppName}`}
        </div>

        {step === 'handoff' && (
          <>
            <div className="mt-3 flex items-center justify-center gap-3">
              <Avatar appearance={keeper.appearance} skin={keeper.skin} kit={keeper.kit} size={52} />
              <div className="text-left">
                <div className="text-xl font-black text-white">
                  <span className={accent}>{defenderLabel}</span> · {keeper.short}
                </div>
                <div className="text-xs text-white/55">takes the gloves for this kick</div>
              </div>
            </div>
            <div className="mt-4 rounded-xl bg-rose-500/15 px-4 py-3 text-sm font-semibold text-rose-200 ring-1 ring-rose-400/30">
              <LookAwayIcon className="mr-1.5 inline h-5 w-5" /> {shooter.short} ({shooterLabel}), look away!
            </div>
            <button
              onClick={() => setStep('pick')}
              className={`mt-4 w-full rounded-xl py-3 text-lg font-bold text-white transition ${accentBg}`}
            >
              <KeeperIcon className="mr-1.5 inline h-5 w-5" /> I&apos;m {defenderLabel} — pick my dive
            </button>
          </>
        )}

        {step === 'pick' && (
          <>
            <div className="mt-2 text-sm font-semibold text-white/80">
              {onlineMode
                ? `Set ${keeper.short}'s dive — hidden from ${oppName} until they shoot`
                : `Tap where ${keeper.short} should dive`}
            </div>
            <div
              className="relative mt-3 w-full cursor-crosshair touch-none overflow-hidden rounded-xl bg-gradient-to-b from-[#12233f] to-[#1d4a2a] ring-1 ring-white/15"
              style={{ aspectRatio: `${PICK_HALF_W * 2} / ${PICK_H}` }}
              onPointerDown={place}
              onPointerMove={(e) => {
                if (e.buttons > 0) place(e)
              }}
            >
              {/* Goal frame + net */}
              <div
                className="absolute border-4 border-b-0 border-white/90"
                style={{
                  left: `${((PICK_HALF_W - GOAL_HALF_WIDTH) / (PICK_HALF_W * 2)) * 100}%`,
                  right: `${((PICK_HALF_W - GOAL_HALF_WIDTH) / (PICK_HALF_W * 2)) * 100}%`,
                  top: `${((PICK_H - GOAL_HEIGHT) / PICK_H) * 100}%`,
                  bottom: 0,
                  backgroundImage:
                    'repeating-linear-gradient(0deg, rgba(255,255,255,0.14) 0 1px, transparent 1px 9px), repeating-linear-gradient(90deg, rgba(255,255,255,0.14) 0 1px, transparent 1px 9px)',
                }}
              />
              {/* Keeper reach envelope — inside the arc, the gloves can get there. */}
              <div
                className="absolute bottom-0 left-1/2 -translate-x-1/2 rounded-t-full border-2 border-dashed border-amber-300/40"
                style={{
                  width: `${(env.reachX / PICK_HALF_W) * 100}%`,
                  height: `${(env.reachY / PICK_H) * 100}%`,
                }}
              />
              {/* The committed spot */}
              {pendingDive && (
                <GlovesIcon
                  className="absolute h-7 w-7 -translate-x-1/2 -translate-y-1/2 text-amber-300 drop-shadow-[0_0_8px_rgba(251,191,36,0.8)]"
                  style={{
                    left: `${((pendingDive.x / PICK_HALF_W + 1) / 2) * 100}%`,
                    top: `${(1 - pendingDive.y / PICK_H) * 100}%`,
                  }}
                />
              )}
            </div>
            <div className="mt-2 text-[10px] text-white/45">
              The dashed arc is {keeper.short}&apos;s reach — commit inside it.
            </div>
            <button
              onClick={() => {
                if (!pendingDive) return
                if (onlineMode) confirmDivePick() // netcode sends it on lock
                else setStep('locked')
              }}
              disabled={!pendingDive}
              className={`mt-3 w-full rounded-xl py-3 text-lg font-bold text-white transition ${
                pendingDive
                  ? onlineMode
                    ? 'cta-glow bg-emerald-500 hover:bg-emerald-400'
                    : accentBg
                  : 'cursor-not-allowed bg-white/10 text-white/40'
              }`}
            >
              <LockIcon className="mr-1.5 inline h-5 w-5" /> Lock it in
            </button>
          </>
        )}

        {step === 'locked' && (
          <>
            <div className="mt-3 flex items-center justify-center gap-2 text-2xl font-black text-white"><LockIcon className="h-6 w-6 text-amber-300" /> Dive locked in</div>
            <div className="mt-2 text-sm text-white/60">
              Hand the device to{' '}
              <span className="font-bold text-white">
                {shooter.short} ({shooterLabel})
              </span>
              {' '}— no peeking at the pick.
            </div>
            <div className="mt-4 flex items-center justify-center gap-3">
              <Avatar
                appearance={shooter.appearance}
                skin={shooter.skin}
                kit={shooter.kit}
                size={52}
              />
            </div>
            <button
              onClick={confirmDivePick}
              className="mt-4 w-full rounded-xl bg-emerald-500 py-3 text-lg font-bold text-white transition hover:bg-emerald-400"
            >
              <KickOffIcon className="mr-1.5 inline h-5 w-5" /> {shooter.short}: take the kick
            </button>
          </>
        )}
      </div>
    </div>
  )
}
