'use client'

import { useState } from 'react'

import { audio } from '../audio'
import { online } from '../net/online'
import { keeperById, strikerById } from '../players'
import { defendingKeeperId, kickIsDecisive, useGame } from '../store'
import type { Kick, ShotResult, Taker } from '../types'
import { Avatar } from './Avatar'
import { DivePickOverlay } from './DivePickOverlay'
import { KeeperIcon, MusicIcon, SoundOffIcon, SoundOnIcon } from './icons'
import { MatchOverOverlay } from './MatchOverOverlay'
import { MenuOverlay } from './MenuOverlay'

/** A row of kick markers for one side. */
function Dots({ kicks, active }: { kicks: Kick[]; active: boolean }) {
  const perSide = useGame((s) => s.rules.kicks)
  const total = Math.max(perSide, kicks.length)
  return (
    <div className="flex gap-1.5">
      {Array.from({ length: total }).map((_, i) => {
        const k = kicks[i]
        const cls = !k
          ? 'border border-white/30'
          : k.result === 'goal'
            ? 'bg-emerald-400'
            : 'bg-rose-500/70'
        return <span key={i} className={`h-2.5 w-2.5 rounded-full ${cls}`} />
      })}
      {active && <span className="ml-1 text-[10px] font-bold text-white/70">◀</span>}
    </div>
  )
}

function ScoreRow({
  label,
  goals,
  kicks,
  active,
  align = 'left',
}: {
  label: React.ReactNode
  goals: number
  kicks: Kick[]
  active: boolean
  align?: 'left' | 'right'
}) {
  return (
    <div className={align === 'right' ? 'text-right' : ''}>
      <div className="flex items-center gap-2">
        <span className={`text-xs font-bold ${active ? 'text-white' : 'text-white/50'}`}>{label}</span>
        <span className="font-mono text-xl font-bold tabular-nums text-white">{goals}</span>
      </div>
      <div className={align === 'right' ? 'flex justify-end' : ''}>
        <Dots kicks={kicks} active={active} />
      </div>
    </div>
  )
}

/** Compact single-row board for custom drills (only one side takes kicks). */
function DrillBoard() {
  const rules = useGame((s) => s.rules)
  const history = useGame((s) => s.history)
  const aiGoals = useGame((s) => s.aiGoals)
  const playerGoals = useGame((s) => s.playerGoals)
  const shooting = rules.roles === 'shoot'
  const who = strikerById(
    useGame((s) => (shooting ? s.playerStrikerId : s.aiStrikerId)),
  )
  const keeper = keeperById(useGame((s) => (shooting ? s.aiKeeperId : s.playerKeeperId)))
  const face = shooting ? keeper : who // the one you're up against

  // For a keeping drill a "good" dot is a stop, so re-color from your side.
  const kicks: Kick[] = shooting
    ? history
    : history.map((k) => ({ ...k, result: k.result === 'goal' ? 'miss' : 'goal' }) as Kick)
  const score = shooting ? playerGoals : history.length - aiGoals

  return (
    <div className="rounded-2xl bg-black/50 px-4 py-3 backdrop-blur-sm">
      <div className="mb-2 text-center text-[10px] font-bold uppercase tracking-widest text-white/60">
        {shooting ? 'Shooting drill' : 'Keeping drill'} · kick{' '}
        {Math.min(history.length + 1, rules.kicks)} / {rules.kicks}
      </div>
      <div className="flex items-center gap-3">
        <Avatar appearance={face.appearance} skin={face.skin} kit={face.kit} size={30} />
        <ScoreRow
          label={shooting ? 'GOALS' : 'KEPT OUT'}
          goals={score}
          kicks={kicks}
          active
        />
        <span className="rounded-full bg-amber-400/20 px-2.5 py-1 text-[10px] font-black uppercase tracking-wider text-amber-300">
          Target {rules.target}
        </span>
      </div>
    </div>
  )
}

function Scoreboard() {
  // Narrow selectors: the board must NOT re-render on aim updates (60+/s
  // during a drag) — only when the match state itself moves on.
  const history = useGame((s) => s.history)
  const playerGoals = useGame((s) => s.playerGoals)
  const aiGoals = useGame((s) => s.aiGoals)
  const taker = useGame((s) => s.taker)
  const round = useGame((s) => s.round)
  const suddenDeath = useGame((s) => s.suddenDeath)
  const rules = useGame((s) => s.rules)
  const mode = useGame((s) => s.mode)
  const striker = strikerById(useGame((s) => s.playerStrikerId))
  const aiStriker = strikerById(useGame((s) => s.aiStrikerId))
  const playerName = useGame((s) => s.playerName)
  const oppName = useGame((s) => s.online.oppName)
  if (rules.roles !== 'both') return <DrillBoard />

  const playerKicks = history.filter((k) => k.taker === 'player')
  const aiKicks = history.filter((k) => k.taker === 'ai')
  const duel = mode === 'duel'

  // Online: real player names; duel: P1/P2 chips; vs AI: striker surnames.
  const sideLabel = (name: string, p: 'P1' | 'P2') => {
    if (mode === 'online') {
      return (p === 'P1' ? playerName.trim() || 'You' : oppName).toUpperCase()
    }
    return duel ? (
      <>
        <span className={p === 'P1' ? 'text-emerald-400' : 'text-sky-400'}>{p}</span> {name}
      </>
    ) : (
      name
    )
  }

  return (
    <div className="rounded-2xl bg-black/50 px-4 py-3 backdrop-blur-sm">
      <div className="mb-2 text-center text-[10px] font-bold uppercase tracking-widest text-white/60">
        {suddenDeath ? 'Sudden Death' : `Round ${Math.min(round, rules.kicks)} / ${rules.kicks}`}
      </div>
      <div className="flex items-center gap-3">
        <Avatar appearance={striker.appearance} skin={striker.skin} kit={striker.kit} size={30} />
        <ScoreRow
          label={sideLabel(striker.short.toUpperCase(), 'P1')}
          goals={playerGoals}
          kicks={playerKicks}
          active={taker === 'player'}
        />
        <div className="text-white/30">·</div>
        <ScoreRow
          label={sideLabel(aiStriker.short.toUpperCase(), 'P2')}
          goals={aiGoals}
          kicks={aiKicks}
          active={taker === 'ai'}
          align="right"
        />
        <Avatar appearance={aiStriker.appearance} skin={aiStriker.skin} kit={aiStriker.kit} size={30} />
      </div>
    </div>
  )
}

// Result banners from the solo player's perspective (vs AI modes).
const BANNER: Record<Taker, Record<ShotResult, { text: string; className: string }>> = {
  player: {
    goal: { text: 'GOAL!', className: 'text-emerald-400' },
    save: { text: 'SAVED', className: 'text-amber-400' },
    miss: { text: 'MISS', className: 'text-rose-400' },
  },
  ai: {
    goal: { text: 'THEY SCORE', className: 'text-rose-400' },
    save: { text: 'YOU SAVE IT!', className: 'text-emerald-400' },
    miss: { text: 'THEY MISS!', className: 'text-emerald-400' },
  },
}

function SoundToggle() {
  const soundOn = useGame((s) => s.soundOn)
  const toggleSound = useGame((s) => s.toggleSound)
  return (
    <button
      onClick={toggleSound}
      className="pointer-events-auto rounded-full bg-black/50 px-3 py-2 text-sm backdrop-blur-sm transition hover:bg-black/70"
      aria-label={soundOn ? 'Mute sound' : 'Unmute sound'}
    >
      {soundOn ? <SoundOnIcon className="h-4 w-4" /> : <SoundOffIcon className="h-4 w-4 text-white/50" />}
    </button>
  )
}

function MusicToggle() {
  const musicOn = useGame((s) => s.musicOn)
  const toggleMusic = useGame((s) => s.toggleMusic)
  return (
    <button
      onClick={toggleMusic}
      className="pointer-events-auto rounded-full bg-black/50 px-3 py-2 text-sm backdrop-blur-sm transition hover:bg-black/70"
      aria-label={musicOn ? 'Turn music off' : 'Turn music on'}
    >
      <MusicIcon className={`h-4 w-4 ${musicOn ? '' : 'text-white/40 opacity-60'}`} />
    </button>
  )
}

/** In-match quit with a confirm step, so a stray tap can't kill a shootout. */
function QuitButton() {
  const [confirming, setConfirming] = useState(false)
  const toMenu = useGame((s) => s.toMenu)

  if (!confirming) {
    return (
      <button
        onClick={() => setConfirming(true)}
        className="pointer-events-auto rounded-full bg-black/50 px-3 py-2 text-sm text-white/80 backdrop-blur-sm transition hover:bg-black/70"
        aria-label="Quit match"
      >
        ✕
      </button>
    )
  }
  return (
    <div className="pointer-events-auto flex items-center gap-1.5 rounded-full bg-black/70 py-1 pr-1 pl-3 backdrop-blur-sm">
      <span className="text-xs font-semibold text-white/80">Abandon match?</span>
      <button
        onClick={() => {
          if (useGame.getState().mode === 'online') online.leave() // opponent gets the walkover
          audio.stopCrowd()
          toMenu()
        }}
        className="rounded-full bg-rose-500 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-rose-400"
      >
        Quit
      </button>
      <button
        onClick={() => setConfirming(false)}
        className="rounded-full bg-white/10 px-3 py-1.5 text-xs font-bold text-white/80 transition hover:bg-white/20"
      >
        Play on
      </button>
    </div>
  )
}

/**
 * The live power bar, isolated so the 60+/s aim updates during a drag only
 * re-render this sliver of DOM and never the banners/avatars around it.
 */
function PowerBar() {
  const power = useGame((s) => s.aim.power)
  return (
    <div className="w-56 max-w-[70vw]">
      <div className="mb-1 flex justify-between text-[10px] font-semibold uppercase tracking-widest text-white/60">
        <span>Power</span>
        <span className="tabular-nums">{Math.round(power * 100)}%</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-white/20">
        <div
          className="h-full rounded-full"
          style={{
            width: `${power * 100}%`,
            background: `hsl(${Math.round(120 - power * 120)} 80% 55%)`,
          }}
        />
      </div>
      <div className="mt-1 text-center text-[10px] font-medium text-white/50">
        Harder shots are harder to place
      </div>
    </div>
  )
}

/** Center + bottom prompts driven by phase. */
function Prompts() {
  const phase = useGame((s) => s.phase)
  const mode = useGame((s) => s.mode)
  const taker = useGame((s) => s.taker)
  const result = useGame((s) => s.lastResult)
  const tight = useGame((s) => s.lastCallTight)
  const decisive = useGame(kickIsDecisive)
  // Whoever takes this kick, and whoever guards the net against them.
  const shooter = strikerById(useGame((s) => (s.taker === 'ai' ? s.aiStrikerId : s.playerStrikerId)))
  const defKeeper = keeperById(useGame(defendingKeeperId))
  const keeper = keeperById(useGame((s) => s.playerKeeperId))
  const aiStriker = strikerById(useGame((s) => s.aiStrikerId))

  const preKick =
    phase === 'shoot-ready' || phase === 'shoot-aiming' || phase === 'keep-ready'
  const duel = mode === 'duel'
  const onlineMode = mode === 'online'
  const oppName = useGame((s) => s.online.oppName)
  const oppDiveReady = useGame((s) => s.online.oppDiveReady)
  const shooterTag = duel ? (taker === 'player' ? ' (P1)' : ' (P2)') : ''

  const banner =
    result &&
    (duel
      ? {
          goal: { text: `${shooter.short.toUpperCase()} SCORES!`, className: 'text-emerald-400' },
          save: { text: `${defKeeper.short.toUpperCase()} SAVES IT!`, className: 'text-amber-400' },
          miss: { text: `${shooter.short.toUpperCase()} MISSES!`, className: 'text-rose-400' },
        }[result]
      : BANNER[taker][result])

  return (
    <>
      <div className="flex flex-1 flex-col items-center justify-center text-center">
        {phase === 'kick-result' && banner && (
          <div
            className={`banner-pop text-5xl font-black tracking-tight uppercase italic drop-shadow-lg sm:text-7xl ${banner.className}`}
          >
            {banner.text}
          </div>
        )}
        {phase === 'kick-result' && tight && result && (
          <div
            className={`mt-3 flex items-center gap-2 rounded-full px-4 py-1.5 text-[11px] font-black uppercase tracking-widest ring-1 backdrop-blur-sm ${
              result === 'goal'
                ? 'bg-emerald-500/20 text-emerald-300 ring-emerald-400/50'
                : 'bg-rose-500/20 text-rose-300 ring-rose-400/50'
            }`}
          >
            <span className="h-1.5 w-1.5 animate-ping rounded-full bg-current" />
            Goal-line technology · {result === 'goal' ? 'Goal confirmed' : 'No goal'}
          </div>
        )}
        {phase === 'keep-ready' && (
          <div className="flex animate-pulse items-center gap-2.5 rounded-full bg-black/55 py-1.5 pr-5 pl-2 text-base font-semibold text-white backdrop-blur-sm">
            <Avatar appearance={keeper.appearance} skin={keeper.skin} kit={keeper.kit} size={30} />
            {/* Explicit {' — '}: Turbopack's JSX transform trims the leading
                space of plain text that follows an expression. */}
            <span>
              {onlineMode ? (
                <>
                  Dive locked — {oppName}&apos;s {aiStriker.short} is stepping up…
                </>
              ) : (
                <>
                  {keeper.short} in goal vs {aiStriker.short}
                  {' — '}shade a side to bait the shot, tap to dive!
                </>
              )}
            </span>
            <Avatar appearance={aiStriker.appearance} skin={aiStriker.skin} kit={aiStriker.kit} size={30} />
          </div>
        )}
        {preKick && decisive && (
          <div className="mt-3 rounded-full bg-rose-600/85 px-4 py-1 text-xs font-black uppercase tracking-widest text-white shadow-lg">
            Decisive kick
          </div>
        )}
      </div>

      <div className="flex flex-col items-center gap-3">
        {phase === 'shoot-aiming' && <PowerBar />}
        {phase === 'shoot-ready' && onlineMode && !oppDiveReady && (
          <div className="flex animate-pulse items-center gap-2.5 rounded-full bg-black/55 py-1.5 pr-5 pl-2 text-sm font-medium text-white/85 backdrop-blur-sm">
            <Avatar
              appearance={defKeeper.appearance}
              skin={defKeeper.skin}
              kit={defKeeper.kit}
              size={30}
            />
            <span>
              <KeeperIcon className="mr-1.5 inline h-4 w-4" />
              {oppName} is positioning their keeper…
            </span>
          </div>
        )}
        {phase === 'shoot-ready' && (!onlineMode || oppDiveReady) && (
          <div className="flex items-center gap-2.5 rounded-full bg-black/55 py-1.5 pr-5 pl-2 text-sm font-medium text-white/85 backdrop-blur-sm">
            <Avatar appearance={shooter.appearance} skin={shooter.skin} kit={shooter.kit} size={30} />
            <span>
              {shooter.short}
              {shooterTag} vs {defKeeper.short}
              {' — '}drag to aim &amp; power, release to shoot
            </span>
            <Avatar
              appearance={defKeeper.appearance}
              skin={defKeeper.skin}
              kit={defKeeper.kit}
              size={30}
            />
          </div>
        )}
      </div>
    </>
  )
}

/**
 * DOM overlay on top of the canvas. pointer-events-none so gameplay gestures
 * fall through; only buttons/overlays re-enable pointer events.
 */
/** Pulsing broadcast badge while the slow-mo replay is on screen. */
function ReplayBadge() {
  const replaying = useGame((s) => s.replaying)
  if (!replaying) return null
  return (
    <div className="absolute top-5 left-1/2 -translate-x-1/2 sm:top-8">
      <div className="flex items-center gap-2 rounded-full bg-black/60 px-4 py-1.5 text-[11px] font-black uppercase tracking-[0.25em] text-white backdrop-blur-sm">
        <span className="h-2 w-2 animate-pulse rounded-full bg-rose-500" />
        Replay
      </div>
    </div>
  )
}

export function Hud() {
  const phase = useGame((s) => s.phase)
  const inMatch = phase !== 'intro' && phase !== 'match-over'

  return (
    <div className="pointer-events-none absolute inset-0 flex flex-col justify-between p-5 select-none sm:p-8">
      <ReplayBadge />
      {/* z-10: keep the scoreboard + quit/sound clickable above full-screen
          overlays (dive-pick would otherwise trap players in a duel). */}
      <div className="relative z-10 flex items-start justify-between">
        {inMatch ? <Scoreboard /> : <span />}
        <div className="flex items-center gap-2">
          {inMatch && <QuitButton />}
          <MusicToggle />
          <SoundToggle />
        </div>
      </div>

      <Prompts />

      {phase === 'intro' && <MenuOverlay />}
      {phase === 'dive-pick' && <DivePickOverlay />}
      {phase === 'match-over' && <MatchOverOverlay />}
    </div>
  )
}
