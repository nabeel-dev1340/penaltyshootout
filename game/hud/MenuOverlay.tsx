'use client'

import { useEffect, useState } from 'react'

import { audio } from '../audio'
import { DIFFICULTY } from '../constants'
import { online } from '../net/online'
import { KEEPERS, STRIKERS } from '../players'
import { useGame } from '../store'
import type { Difficulty, Mode, Roles } from '../types'
import { Avatar } from './Avatar'
import {
  BallIcon,
  CustomIcon,
  DiceIcon,
  DuelIcon,
  KickOffIcon,
  OnlineIcon,
  SearchIcon,
  VsAiIcon,
} from './icons'
import {
  GhostButton,
  Heading,
  KeeperGrid,
  ModalShell,
  Pills,
  PrimaryButton,
  StrikerGrid,
  VenueGrid,
} from './setupShared'

type Screen = 'home' | Mode

function kickOff(mode: Mode) {
  audio.ensure()
  audio.setMuted(!useGame.getState().soundOn)
  audio.startCrowd()
  useGame.getState().startMatch(mode)
}

/* ------------------------------------------------------------------ home */

const MODE_STYLES = {
  emerald: {
    bar: 'bg-emerald-400',
    hover: 'hover:ring-emerald-400/60 hover:shadow-[0_0_20px_rgba(16,185,129,0.25)]',
    tile: 'from-emerald-500/30 to-emerald-500/5',
    icon: 'text-emerald-300 drop-shadow-[0_0_6px_rgba(16,185,129,0.6)]',
  },
  sky: {
    bar: 'bg-sky-400',
    hover: 'hover:ring-sky-400/60 hover:shadow-[0_0_20px_rgba(14,165,233,0.25)]',
    tile: 'from-sky-500/30 to-sky-500/5',
    icon: 'text-sky-300 drop-shadow-[0_0_6px_rgba(14,165,233,0.6)]',
  },
  violet: {
    bar: 'bg-violet-400',
    hover: 'hover:ring-violet-400/60 hover:shadow-[0_0_20px_rgba(167,139,250,0.25)]',
    tile: 'from-violet-500/30 to-violet-500/5',
    icon: 'text-violet-300 drop-shadow-[0_0_6px_rgba(167,139,250,0.6)]',
  },
  amber: {
    bar: 'bg-amber-400',
    hover: 'hover:ring-amber-400/60 hover:shadow-[0_0_20px_rgba(251,191,36,0.25)]',
    tile: 'from-amber-500/30 to-amber-500/5',
    icon: 'text-amber-300 drop-shadow-[0_0_6px_rgba(251,191,36,0.6)]',
  },
} as const

function ModeCard({
  icon: Icon,
  title,
  blurb,
  tag,
  color,
  onClick,
}: {
  icon: React.ComponentType<{ className?: string }>
  title: string
  blurb: string
  tag?: string
  color: keyof typeof MODE_STYLES
  onClick: () => void
}) {
  const c = MODE_STYLES[color]
  return (
    <button
      onClick={onClick}
      className={`group relative flex w-full items-center gap-4 overflow-hidden rounded-2xl bg-white/5 p-4 text-left ring-1 ring-white/10 transition duration-150 hover:scale-[1.015] hover:bg-white/10 ${c.hover}`}
    >
      <span className={`absolute inset-y-0 left-0 w-1 -skew-x-6 ${c.bar}`} />
      <span
        className={`grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-gradient-to-br ${c.tile}`}
      >
        <Icon className={`h-7 w-7 transition group-hover:scale-110 ${c.icon}`} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2">
          <span className="text-base font-black text-white uppercase italic">{title}</span>
          {tag && (
            <span className={`-skew-x-12 rounded px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider text-black ${c.bar}`}>
              <span className="inline-block skew-x-12">{tag}</span>
            </span>
          )}
        </span>
        <span className="mt-0.5 block text-xs leading-snug text-white/55">{blurb}</span>
      </span>
      <span className="text-lg text-white/40 transition group-hover:translate-x-0.5 group-hover:text-white/80">
        ›
      </span>
    </button>
  )
}

function CareerStrip() {
  const c = useGame((s) => s.career)
  const played = c.soloPlayed + c.customPlayed
  if (played === 0 && c.duels === 0) return null
  const won = c.soloWon + c.customWon
  const stat = (v: string | number, label: string) => (
    <div className="flex-1 rounded-xl bg-white/5 px-2 py-2 ring-1 ring-white/10">
      <div className="font-mono text-base font-bold tabular-nums text-white">{v}</div>
      <div className="mt-0.5 text-[9px] font-bold uppercase tracking-wider text-white/45">
        {label}
      </div>
    </div>
  )
  return (
    <>
      <Heading>Career</Heading>
      <div className="flex gap-2 text-center">
        {stat(`${won}–${played - won}`, 'W–L vs AI')}
        {stat(c.goals, 'Goals')}
        {stat(c.saves, 'Saves')}
        {stat(c.duels, '1v1s')}
      </div>
    </>
  )
}

function HomeScreen({ go }: { go: (s: Screen) => void }) {
  return (
    <div className="menu-backdrop pointer-events-auto absolute inset-0 grid place-items-center backdrop-blur-sm">
      <div className="panel-in flex max-h-[92dvh] w-[min(94vw,30rem)] flex-col overflow-hidden rounded-2xl bg-zinc-950/85 ring-1 ring-white/10">
        <div className="h-1 shrink-0 bg-gradient-to-r from-emerald-500 via-lime-400 to-emerald-500" />
        <div className="px-6 pt-6 pb-2 text-center">
          <BallIcon className="mx-auto h-14 w-14 text-emerald-300 drop-shadow-[0_0_18px_rgba(16,185,129,0.6)]" />
          <h1 className="title-shine mt-2 text-4xl font-black tracking-tight uppercase italic">
            Penalty Shootout
          </h1>
          <div className="mt-1 text-xs font-medium tracking-wide text-white/50">
            Pick your legend. Read the keeper. Hold your nerve.
          </div>
        </div>
        <div className="flex-1 overflow-y-auto px-6 pb-6">
          <Heading>Choose a mode</Heading>
          <div className="space-y-2">
            <ModeCard
              icon={VsAiIcon}
              title="Vs AI"
              color="emerald"
              blurb="The classic shootout — take your kicks, then guard the net against the machine."
              onClick={() => go('solo')}
            />
            <ModeCard
              icon={OnlineIcon}
              title="Online 1v1"
              tag="Live"
              color="sky"
              blurb="Match up against a real opponent on another device — quick match or invite a friend with a room code."
              onClick={() => go('online')}
            />
            <ModeCard
              icon={DuelIcon}
              title="Local Duel"
              color="violet"
              blurb="Pass-and-play on this device. The keeper secretly commits a dive, then the shooter steps up."
              onClick={() => go('duel')}
            />
            <ModeCard
              icon={CustomIcon}
              title="Custom Match"
              color="amber"
              blurb="Your rules — match length, sudden death, exact opponents, or pure shooting & keeping drills."
              onClick={() => go('custom')}
            />
          </div>
          <CareerStrip />
        </div>
      </div>
    </div>
  )
}

/* ----------------------------------------------------------- online setup */

function OnlineSetup({ go }: { go: (s: Screen) => void }) {
  const playerName = useGame((s) => s.playerName)
  const setPlayerName = useGame((s) => s.setPlayerName)
  const strikerId = useGame((s) => s.playerStrikerId)
  const keeperId = useGame((s) => s.playerKeeperId)
  const setStriker = useGame((s) => s.setStriker)
  const setKeeper = useGame((s) => s.setKeeper)
  const kicks = useGame((s) => s.kicks)
  const setKicks = useGame((s) => s.setKicks)
  const net = useGame((s) => s.online)

  const [step, setStep] = useState<'squad' | 'connect'>('squad')
  const [joinCode, setJoinCode] = useState('')

  // Leaving the screen abandons any queue/room so ghosts don't pile up.
  useEffect(() => {
    return () => {
      const { status } = useGame.getState().online
      if (status === 'queue' || status === 'hosting' || status === 'connecting') online.leave()
    }
  }, [])

  const busy = net.status === 'connecting' || net.status === 'queue' || net.status === 'hosting'

  return (
    <ModalShell
      title="Online 1v1"
      subtitle="Real opponents, real nerves — matches are live over the wire."
      steps={{
        items: [
          { key: 'squad', label: 'Your Squad' },
          { key: 'connect', label: 'Find a Match' },
        ],
        active: step,
        onSelect: (k) => setStep(k as 'squad' | 'connect'),
      }}
      footer={
        <>
          <GhostButton
            onClick={() => {
              if (busy) online.leave()
              if (step === 'connect') setStep('squad')
              else go('home')
            }}
          >
            ← {step === 'connect' ? 'Squad' : 'Modes'}
          </GhostButton>
          {step === 'squad' && (
            <PrimaryButton accent="sky" onClick={() => setStep('connect')}>
              Find a Match →
            </PrimaryButton>
          )}
        </>
      }
    >
      {step === 'squad' ? (
        <>
          <Heading>Your name</Heading>
          <input
            value={playerName}
            onChange={(e) => setPlayerName(e.target.value)}
            maxLength={16}
            placeholder="Player"
            className="w-full rounded-lg bg-white/10 px-4 py-2.5 text-sm font-semibold text-white ring-1 ring-white/15 outline-none placeholder:text-white/30 focus:ring-sky-400"
          />
          <Heading>Your penalty taker</Heading>
          <StrikerGrid selectedId={strikerId} onSelect={setStriker} accent="sky" />
          <Heading>Your goalkeeper</Heading>
          <KeeperGrid selectedId={keeperId} onSelect={setKeeper} accent="sky" />
        </>
      ) : (
        <>
          {net.error && (
            <div className="mt-4 rounded-xl bg-rose-500/15 px-4 py-3 text-sm font-semibold text-rose-200 ring-1 ring-rose-400/30">
              {net.error}
            </div>
          )}

          {net.status === 'connecting' && (
            <div className="mt-4 animate-pulse rounded-xl bg-white/5 px-4 py-6 text-center text-sm font-semibold text-white/70 ring-1 ring-white/10">
              Connecting to the match server…
            </div>
          )}

          {net.status === 'queue' && (
            <div className="mt-4 rounded-xl bg-sky-500/10 px-4 py-6 text-center ring-1 ring-sky-400/30">
              <div className="animate-pulse text-sm font-bold text-sky-200">
                <SearchIcon className="mr-1.5 inline h-4 w-4" /> Searching for an opponent…
              </div>
              <div className="mt-1 text-[11px] text-white/45">
                You&apos;ll kick off the moment someone joins the queue.
              </div>
              <button
                onClick={() => online.leave()}
                className="mt-3 rounded-lg bg-white/10 px-4 py-1.5 text-xs font-bold text-white/70 transition hover:bg-white/20"
              >
                Cancel
              </button>
            </div>
          )}

          {net.status === 'hosting' && (
            <div className="mt-4 rounded-xl bg-sky-500/10 px-4 py-6 text-center ring-1 ring-sky-400/30">
              <div className="text-[10px] font-bold uppercase tracking-widest text-white/50">
                Room code — send it to a friend
              </div>
              <div className="mt-1 font-mono text-4xl font-black tracking-[0.3em] text-sky-300">
                {net.roomCode}
              </div>
              <div className="mt-1 animate-pulse text-[11px] text-white/45">
                Waiting for them to join…
              </div>
              <button
                onClick={() => online.leave()}
                className="mt-3 rounded-lg bg-white/10 px-4 py-1.5 text-xs font-bold text-white/70 transition hover:bg-white/20"
              >
                Cancel
              </button>
            </div>
          )}

          {!busy && (
            <>
              <Heading>Quick match</Heading>
              <PrimaryButton accent="sky" onClick={() => online.quickMatch()}>
                <span className="flex items-center justify-center gap-2"><OnlineIcon className="h-5 w-5" /> Find an opponent</span>
              </PrimaryButton>
              <div className="mt-1.5 text-[10px] text-white/45">
                First-come pairing · 5 kicks a side · sudden death on.
              </div>

              <Heading>Play a friend</Heading>
              <div className="text-[11px] text-white/55">Host a room:</div>
              <div className="mt-1.5 flex items-center gap-2">
                <Pills
                  options={[3, 5, 10].map((n) => ({ value: n, label: `${n}` }))}
                  value={kicks}
                  onChange={setKicks}
                />
                <button
                  onClick={() => online.createRoom()}
                  className="shrink-0 rounded-lg bg-white/10 px-4 py-2 text-sm font-bold text-white/80 transition hover:bg-white/20"
                >
                  Create room
                </button>
              </div>
              <div className="mt-3 text-[11px] text-white/55">…or join with their code:</div>
              <div className="mt-1.5 flex gap-2">
                <input
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  maxLength={4}
                  placeholder="CODE"
                  className="w-28 rounded-lg bg-white/10 px-3 py-2 text-center font-mono text-lg font-black tracking-[0.25em] text-white ring-1 ring-white/15 outline-none placeholder:text-white/25 focus:ring-sky-400"
                />
                <button
                  onClick={() => joinCode.length === 4 && online.joinRoom(joinCode)}
                  disabled={joinCode.length !== 4}
                  className={`rounded-lg px-4 py-2 text-sm font-bold transition ${
                    joinCode.length === 4
                      ? 'bg-sky-500 text-white hover:bg-sky-400'
                      : 'cursor-not-allowed bg-white/10 text-white/40'
                  }`}
                >
                  Join
                </button>
              </div>
            </>
          )}
        </>
      )}
    </ModalShell>
  )
}

/* ------------------------------------------------------------- vs AI setup */

function SoloSetup({ go }: { go: (s: Screen) => void }) {
  const difficulty = useGame((s) => s.difficulty)
  const setDifficulty = useGame((s) => s.setDifficulty)
  const strikerId = useGame((s) => s.playerStrikerId)
  const keeperId = useGame((s) => s.playerKeeperId)
  const setStriker = useGame((s) => s.setStriker)
  const setKeeper = useGame((s) => s.setKeeper)
  const opponentId = useGame((s) => s.opponentId)
  const setOpponent = useGame((s) => s.setOpponent)
  const kicks = useGame((s) => s.kicks)
  const setKicks = useGame((s) => s.setKicks)
  const soundOn = useGame((s) => s.soundOn)
  const toggleSound = useGame((s) => s.toggleSound)

  const [step, setStep] = useState<'squad' | 'match'>('squad')

  const randomize = () => {
    setStriker(STRIKERS[(Math.random() * STRIKERS.length) | 0].id)
    setKeeper(KEEPERS[(Math.random() * KEEPERS.length) | 0].id)
  }

  return (
    <ModalShell
      title="Vs AI"
      steps={{
        items: [
          { key: 'squad', label: 'Your Squad' },
          { key: 'match', label: 'Match Setup' },
        ],
        active: step,
        onSelect: (k) => setStep(k as 'squad' | 'match'),
      }}
      footer={
        <>
          <GhostButton onClick={() => (step === 'match' ? setStep('squad') : go('home'))}>
            ← {step === 'match' ? 'Squad' : 'Modes'}
          </GhostButton>
          {step === 'squad' ? (
            <PrimaryButton onClick={() => setStep('match')}>Next: Match Setup →</PrimaryButton>
          ) : (
            <PrimaryButton onClick={() => kickOff('solo')}>
              <span className="flex items-center justify-center gap-2"><KickOffIcon className="h-5 w-5" /> Kick Off</span>
            </PrimaryButton>
          )}
        </>
      }
    >
      {step === 'squad' ? (
        <>
          <div className="flex items-end justify-between">
            <Heading>Your penalty taker</Heading>
            <button
              onClick={randomize}
              className="mb-1.5 rounded-md bg-white/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-white/70 transition hover:bg-white/20"
            >
              <DiceIcon className="mr-1 inline h-3.5 w-3.5" /> Randomize
            </button>
          </div>
          <StrikerGrid selectedId={strikerId} onSelect={setStriker} />
          <Heading>Your goalkeeper</Heading>
          <KeeperGrid selectedId={keeperId} onSelect={setKeeper} />
        </>
      ) : (
        <>
          <Heading>Venue</Heading>
          <VenueGrid />

          <Heading>Opponent</Heading>
          <OpponentStrikerPicker
            strikerId={strikerId}
            opponentId={opponentId}
            setOpponent={setOpponent}
          />

          <Heading>Match length</Heading>
          <Pills
            options={[3, 5, 10].map((n) => ({ value: n, label: `${n} kicks` }))}
            value={kicks}
            onChange={setKicks}
          />

          <Heading>Difficulty</Heading>
          <Pills
            options={(Object.keys(DIFFICULTY) as Difficulty[]).map((d) => ({
              value: d,
              label: DIFFICULTY[d].label,
            }))}
            value={difficulty}
            onChange={setDifficulty}
          />

          <Heading>Sound</Heading>
          <button
            onClick={toggleSound}
            className="flex w-full items-center justify-between rounded-lg bg-white/10 px-4 py-2 text-sm font-semibold text-white/80 transition hover:bg-white/15"
          >
            <span>Crowd &amp; effects</span>
            <span>{soundOn ? '🔊 On' : '🔇 Off'}</span>
          </button>
        </>
      )}
    </ModalShell>
  )
}

function OpponentStrikerPicker({
  strikerId,
  opponentId,
  setOpponent,
}: {
  strikerId: string
  opponentId: string
  setOpponent: (id: string) => void
}) {
  return (
    <div className="flex flex-wrap gap-1.5">
      <button
        onClick={() => setOpponent('random')}
        className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
          opponentId === 'random'
            ? 'bg-emerald-500 text-white'
            : 'bg-white/10 text-white/70 hover:bg-white/20'
        }`}
      >
        <DiceIcon className="mr-0.5 inline h-4 w-4" /> Surprise me
      </button>
      {STRIKERS.filter((s) => s.id !== strikerId).map((s) => (
        <button
          key={s.id}
          onClick={() => setOpponent(s.id)}
          className={`flex items-center gap-1.5 rounded-full py-1 pr-3 pl-1 text-xs font-semibold transition ${
            opponentId === s.id
              ? 'bg-emerald-500 text-white'
              : 'bg-white/10 text-white/70 hover:bg-white/20'
          }`}
        >
          <Avatar appearance={s.appearance} skin={s.skin} kit={s.kit} size={20} />
          {s.short}
        </button>
      ))}
    </div>
  )
}

/* -------------------------------------------------------------- duel setup */

function DuelSetup({ go }: { go: (s: Screen) => void }) {
  const p1StrikerId = useGame((s) => s.playerStrikerId)
  const p1KeeperId = useGame((s) => s.playerKeeperId)
  const setStriker = useGame((s) => s.setStriker)
  const setKeeper = useGame((s) => s.setKeeper)
  const p2StrikerId = useGame((s) => s.p2StrikerId)
  const p2KeeperId = useGame((s) => s.p2KeeperId)
  const setP2Striker = useGame((s) => s.setP2Striker)
  const setP2Keeper = useGame((s) => s.setP2Keeper)
  const kicks = useGame((s) => s.kicks)
  const setKicks = useGame((s) => s.setKicks)

  const [step, setStep] = useState<'p1' | 'p2' | 'match'>('p1')

  return (
    <ModalShell
      title="Local Duel"
      subtitle="Two players, one device — keeper picks in secret, shooter steps up."
      steps={{
        items: [
          { key: 'p1', label: 'Player 1' },
          { key: 'p2', label: 'Player 2' },
          { key: 'match', label: 'Match' },
        ],
        active: step,
        onSelect: (k) => setStep(k as 'p1' | 'p2' | 'match'),
      }}
      footer={
        <>
          <GhostButton
            onClick={() => (step === 'p1' ? go('home') : setStep(step === 'match' ? 'p2' : 'p1'))}
          >
            ← {step === 'p1' ? 'Modes' : 'Back'}
          </GhostButton>
          {step === 'p1' && <PrimaryButton onClick={() => setStep('p2')}>Player 2 →</PrimaryButton>}
          {step === 'p2' && (
            <PrimaryButton accent="sky" onClick={() => setStep('match')}>
              Match Setup →
            </PrimaryButton>
          )}
          {step === 'match' && (
            <PrimaryButton onClick={() => kickOff('duel')}>
              <span className="flex items-center justify-center gap-2"><DuelIcon className="h-5 w-5" /> Start Duel</span>
            </PrimaryButton>
          )}
        </>
      }
    >
      {step === 'p1' && (
        <>
          <Heading>Player 1 — penalty taker</Heading>
          <StrikerGrid selectedId={p1StrikerId} onSelect={setStriker} />
          <Heading>Player 1 — goalkeeper</Heading>
          <KeeperGrid selectedId={p1KeeperId} onSelect={setKeeper} />
        </>
      )}
      {step === 'p2' && (
        <>
          <Heading>Player 2 — penalty taker</Heading>
          <StrikerGrid selectedId={p2StrikerId} onSelect={setP2Striker} accent="sky" />
          <Heading>Player 2 — goalkeeper</Heading>
          <KeeperGrid selectedId={p2KeeperId} onSelect={setP2Keeper} accent="sky" />
        </>
      )}
      {step === 'match' && (
        <>
          <Heading>Venue</Heading>
          <VenueGrid />

          <Heading>Kicks per player</Heading>
          <Pills
            options={[3, 5, 10].map((n) => ({ value: n, label: `${n} kicks` }))}
            value={kicks}
            onChange={setKicks}
          />

          <Heading>How it works</Heading>
          <ol className="list-inside list-decimal space-y-1 rounded-xl bg-white/5 px-4 py-3 text-xs leading-relaxed text-white/65 ring-1 ring-white/10">
            <li>The defending player takes the device and secretly locks a dive spot.</li>
            <li>They hand it back — the shooter drags to aim &amp; power, and lets fly.</li>
            <li>The committed dive plays out with that keeper&apos;s real reflexes and reach.</li>
            <li>Swap roles every kick. Tied after regulation? Sudden death.</li>
          </ol>
        </>
      )}
    </ModalShell>
  )
}

/* ------------------------------------------------------------ custom setup */

function CustomSetup({ go }: { go: (s: Screen) => void }) {
  const strikerId = useGame((s) => s.playerStrikerId)
  const keeperId = useGame((s) => s.playerKeeperId)
  const setStriker = useGame((s) => s.setStriker)
  const setKeeper = useGame((s) => s.setKeeper)
  const opponentId = useGame((s) => s.opponentId)
  const setOpponent = useGame((s) => s.setOpponent)
  const difficulty = useGame((s) => s.difficulty)
  const setDifficulty = useGame((s) => s.setDifficulty)
  const custom = useGame((s) => s.custom)
  const setCustom = useGame((s) => s.setCustom)

  const [step, setStep] = useState<'squad' | 'opponent' | 'rules'>('squad')

  const drill = custom.roles !== 'both'

  return (
    <ModalShell
      title="Custom Match"
      subtitle="Your rules — from full shootouts to pure drills."
      steps={{
        items: [
          { key: 'squad', label: 'Squad' },
          { key: 'opponent', label: 'Opponent' },
          { key: 'rules', label: 'Rules' },
        ],
        active: step,
        onSelect: (k) => setStep(k as 'squad' | 'opponent' | 'rules'),
      }}
      footer={
        <>
          <GhostButton
            onClick={() =>
              step === 'squad' ? go('home') : setStep(step === 'rules' ? 'opponent' : 'squad')
            }
          >
            ← {step === 'squad' ? 'Modes' : 'Back'}
          </GhostButton>
          {step === 'squad' && (
            <PrimaryButton onClick={() => setStep('opponent')}>Opponent →</PrimaryButton>
          )}
          {step === 'opponent' && (
            <PrimaryButton onClick={() => setStep('rules')}>Rules →</PrimaryButton>
          )}
          {step === 'rules' && (
            <PrimaryButton onClick={() => kickOff('custom')}>
              <span className="flex items-center justify-center gap-2"><KickOffIcon className="h-5 w-5" /> Kick Off</span>
            </PrimaryButton>
          )}
        </>
      }
    >
      {step === 'squad' && (
        <>
          <Heading>Your penalty taker</Heading>
          <StrikerGrid selectedId={strikerId} onSelect={setStriker} />
          <Heading>Your goalkeeper</Heading>
          <KeeperGrid selectedId={keeperId} onSelect={setKeeper} />
        </>
      )}
      {step === 'opponent' && (
        <>
          <Heading>Opponent striker</Heading>
          <OpponentStrikerPicker
            strikerId={strikerId}
            opponentId={opponentId}
            setOpponent={setOpponent}
          />

          <Heading>Opponent goalkeeper</Heading>
          <div className="flex flex-wrap gap-1.5">
            <button
              onClick={() => setCustom({ keeperId: 'random' })}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                custom.keeperId === 'random'
                  ? 'bg-emerald-500 text-white'
                  : 'bg-white/10 text-white/70 hover:bg-white/20'
              }`}
            >
              <DiceIcon className="mr-0.5 inline h-4 w-4" /> Surprise me
            </button>
            {KEEPERS.map((k) => (
              <button
                key={k.id}
                onClick={() => setCustom({ keeperId: k.id })}
                className={`flex items-center gap-1.5 rounded-full py-1 pr-3 pl-1 text-xs font-semibold transition ${
                  custom.keeperId === k.id
                    ? 'bg-emerald-500 text-white'
                    : 'bg-white/10 text-white/70 hover:bg-white/20'
                }`}
              >
                <Avatar appearance={k.appearance} skin={k.skin} kit={k.kit} size={20} />
                {k.short}
              </button>
            ))}
          </div>

          <Heading>Difficulty</Heading>
          <Pills
            options={(Object.keys(DIFFICULTY) as Difficulty[]).map((d) => ({
              value: d,
              label: DIFFICULTY[d].label,
            }))}
            value={difficulty}
            onChange={setDifficulty}
          />
        </>
      )}
      {step === 'rules' && (
        <>
          <Heading>Format</Heading>
          <Pills<Roles>
            options={[
              { value: 'both', label: 'Full shootout' },
              { value: 'shoot', label: 'Shooting drill' },
              { value: 'keep', label: 'Keeping drill' },
            ]}
            value={custom.roles}
            onChange={(roles) => setCustom({ roles })}
          />
          <div className="mt-1.5 text-[10px] leading-snug text-white/45">
            {custom.roles === 'both' &&
              'Alternate kicks with the AI — the classic shootout, under your rules.'}
            {custom.roles === 'shoot' &&
              'You take every kick against the AI keeper. Hit your goal target to win.'}
            {custom.roles === 'keep' &&
              'You guard the net for every kick. Keep enough out to win.'}
          </div>

          <Heading>{drill ? 'Kicks' : 'Kicks per side'}</Heading>
          <Pills
            options={[1, 3, 5, 10].map((n) => ({ value: n, label: `${n}` }))}
            value={custom.kicks}
            onChange={(kicks) => setCustom({ kicks })}
          />

          {drill ? (
            <>
              <Heading>
                Target — {custom.roles === 'shoot' ? 'goals to score' : 'shots to keep out'}
              </Heading>
              <Pills
                options={Array.from({ length: custom.kicks }, (_, i) => ({
                  value: i + 1,
                  label: `${i + 1}`,
                }))}
                value={Math.min(custom.target, custom.kicks)}
                onChange={(target) => setCustom({ target })}
              />
            </>
          ) : (
            <>
              <Heading>Sudden death</Heading>
              <Pills<'on' | 'off'>
                options={[
                  { value: 'on', label: 'On — play to a winner' },
                  { value: 'off', label: 'Off — draws stand' },
                ]}
                value={custom.suddenDeath ? 'on' : 'off'}
                onChange={(v) => setCustom({ suddenDeath: v === 'on' })}
              />

              <Heading>First kick</Heading>
              <Pills<'player' | 'ai'>
                options={[
                  { value: 'player', label: 'You shoot first' },
                  { value: 'ai', label: 'Opponent first' },
                ]}
                value={custom.firstKick}
                onChange={(firstKick) => setCustom({ firstKick })}
              />
            </>
          )}

          <Heading>Venue</Heading>
          <VenueGrid />
        </>
      )}
    </ModalShell>
  )
}

/* ------------------------------------------------------------------ export */

export function MenuOverlay() {
  const [screen, setScreen] = useState<Screen>('home')

  if (screen === 'home') return <HomeScreen go={setScreen} />
  if (screen === 'solo') return <SoloSetup go={setScreen} />
  if (screen === 'online') return <OnlineSetup go={setScreen} />
  if (screen === 'duel') return <DuelSetup go={setScreen} />
  return <CustomSetup go={setScreen} />
}
