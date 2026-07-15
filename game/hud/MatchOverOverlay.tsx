'use client'

import { audio } from '../audio'
import { online } from '../net/online'
import { strikerById } from '../players'
import { useGame } from '../store'
import { Avatar } from './Avatar'
import { TrophyIcon, WhistleIcon } from './icons'

function StatTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-white/5 px-3 py-2.5 ring-1 ring-white/10">
      <div className="font-mono text-lg font-bold tabular-nums text-white">{value}</div>
      <div className="mt-0.5 text-[9px] font-bold uppercase tracking-wider text-white/45">
        {label}
      </div>
    </div>
  )
}

const pct = (n: number, d: number) => (d ? `${Math.round((n / d) * 100)}%` : '—')

export function MatchOverOverlay() {
  const mode = useGame((s) => s.mode)
  const rules = useGame((s) => s.rules)
  const winner = useGame((s) => s.winner)
  const playerGoals = useGame((s) => s.playerGoals)
  const aiGoals = useGame((s) => s.aiGoals)
  const history = useGame((s) => s.history)
  const striker = strikerById(useGame((s) => s.playerStrikerId))
  const aiStriker = strikerById(useGame((s) => s.aiStrikerId))
  const startMatch = useGame((s) => s.startMatch)
  const toMenu = useGame((s) => s.toMenu)

  const net = useGame((s) => s.online)
  const playerName = useGame((s) => s.playerName)

  const mine = history.filter((k) => k.taker === 'player')
  const theirs = history.filter((k) => k.taker === 'ai')
  const saves = theirs.filter((k) => k.result === 'save').length
  const stops = theirs.length - aiGoals

  // Headline + supporting line per mode/outcome.
  let headline: string
  let headlineCls: string
  let subline: React.ReactNode = null
  if (winner === 'draw') {
    headline = 'Draw'
    headlineCls = 'text-amber-300'
    subline = 'Honours even — sudden death was off.'
  } else if (mode === 'online') {
    headline = winner === 'player' ? 'Victory!' : 'Defeat'
    headlineCls = winner === 'player' ? 'text-emerald-400' : 'text-rose-400'
    subline = net.oppLeft
      ? `${net.oppName} disconnected — walkover win`
      : `vs ${net.oppName} · live 1v1`
  } else if (mode === 'duel') {
    const w = winner === 'player' ? striker : aiStriker
    headline = `${w.short} Wins!`
    headlineCls = winner === 'player' ? 'text-emerald-400' : 'text-sky-400'
    subline = `${winner === 'player' ? 'Player 1' : 'Player 2'} takes the duel`
  } else if (rules.roles === 'shoot') {
    headline = winner === 'player' ? 'Target Hit!' : 'Target Missed'
    headlineCls = winner === 'player' ? 'text-emerald-400' : 'text-rose-400'
    subline = `You scored ${playerGoals} of ${rules.kicks} — target ${rules.target}`
  } else if (rules.roles === 'keep') {
    headline = winner === 'player' ? 'Net Locked!' : 'Breached'
    headlineCls = winner === 'player' ? 'text-emerald-400' : 'text-rose-400'
    subline = `You kept out ${stops} of ${rules.kicks} — target ${rules.target}`
  } else {
    headline = winner === 'player' ? 'You Win!' : 'You Lose'
    headlineCls = winner === 'player' ? 'text-emerald-400' : 'text-rose-400'
  }

  const drill = rules.roles !== 'both'

  return (
    <div className="pointer-events-auto absolute inset-0 grid place-items-center bg-black/60 backdrop-blur-sm">
      <div className="panel-in w-[min(92vw,26rem)] rounded-2xl bg-zinc-900/85 p-7 text-center ring-1 ring-white/10">
        {winner === 'draw' ? (
          <WhistleIcon className="mx-auto mb-2 h-10 w-10 text-amber-300 drop-shadow-[0_0_12px_rgba(251,191,36,0.5)]" />
        ) : (
          // A trophy for whoever's screen shows a win (duel: the winning side).
          (winner === 'player' || mode === 'duel') && (
            <TrophyIcon className="mx-auto mb-2 h-10 w-10 text-amber-300 drop-shadow-[0_0_14px_rgba(251,191,36,0.6)]" />
          )
        )}
        <div className={`text-4xl font-black uppercase italic ${headlineCls}`}>{headline}</div>
        {subline && <div className="mt-2 text-sm font-semibold text-white/60">{subline}</div>}

        {!drill && (
          <div className="mt-4 flex items-center justify-center gap-3 text-sm font-semibold text-white/70">
            <Avatar appearance={striker.appearance} skin={striker.skin} kit={striker.kit} size={44} />
            <div>
              <div className="font-mono text-2xl font-bold tabular-nums text-white">
                {playerGoals} – {aiGoals}
              </div>
              <div className="text-[11px] text-white/55">
                {mode === 'online' ? (
                  <>
                    {striker.flag} {playerName.trim() || 'You'} vs{' '}
                    {net.oppName} {aiStriker.flag}
                  </>
                ) : (
                  <>
                    {striker.flag} {striker.short}
                    {mode === 'duel' ? ' (P1)' : ''} vs {aiStriker.short}
                    {mode === 'duel' ? ' (P2)' : ''} {aiStriker.flag}
                  </>
                )}
              </div>
            </div>
            <Avatar
              appearance={aiStriker.appearance}
              skin={aiStriker.skin}
              kit={aiStriker.kit}
              size={44}
            />
          </div>
        )}

        <div className="mt-5 grid grid-cols-3 gap-2">
          {rules.roles === 'shoot' ? (
            <>
              <StatTile label="Goals" value={String(playerGoals)} />
              <StatTile label="Conversion" value={pct(playerGoals, mine.length)} />
              <StatTile label="Target" value={String(rules.target)} />
            </>
          ) : rules.roles === 'keep' ? (
            <>
              <StatTile label="Kept out" value={String(stops)} />
              <StatTile label="Diving saves" value={String(saves)} />
              <StatTile label="Conceded" value={String(aiGoals)} />
            </>
          ) : mode === 'duel' ? (
            <>
              <StatTile label={`${striker.short} (P1)`} value={pct(playerGoals, mine.length)} />
              <StatTile label="Kicks each" value={String(Math.max(mine.length, theirs.length))} />
              <StatTile label={`${aiStriker.short} (P2)`} value={pct(aiGoals, theirs.length)} />
            </>
          ) : (
            <>
              <StatTile label="Your conversion" value={pct(playerGoals, mine.length)} />
              <StatTile label="Saves made" value={String(saves)} />
              <StatTile label={`${aiStriker.short} scored`} value={pct(aiGoals, theirs.length)} />
            </>
          )}
        </div>

        <div className="mt-6 flex gap-2">
          <button
            onClick={() => {
              if (mode === 'online') online.leave()
              audio.stopCrowd()
              toMenu()
            }}
            className="rounded-xl bg-white/10 px-4 py-3 text-sm font-bold text-white/80 transition hover:bg-white/20"
          >
            Menu
          </button>
          {mode === 'online' ? (
            net.oppLeft ? (
              <div className="grid flex-1 place-items-center rounded-xl bg-white/5 py-3 text-sm font-semibold text-white/50 ring-1 ring-white/10">
                {net.oppName} has left — no rematch
              </div>
            ) : net.myRematch ? (
              <div className="grid flex-1 animate-pulse place-items-center rounded-xl bg-white/5 py-3 text-sm font-semibold text-white/60 ring-1 ring-white/10">
                Waiting for {net.oppName} to accept…
              </div>
            ) : (
              <button
                onClick={() => online.requestRematch()}
                className={`flex-1 rounded-xl py-3 text-lg font-bold text-white transition ${
                  net.oppRematch
                    ? 'cta-glow bg-emerald-500 hover:bg-emerald-400'
                    : 'bg-emerald-500 hover:bg-emerald-400'
                }`}
              >
                {net.oppRematch ? `${net.oppName} wants a rematch — accept!` : 'Rematch'}
              </button>
            )
          ) : (
            <button
              onClick={() => {
                audio.startCrowd()
                startMatch(mode)
              }}
              className="flex-1 rounded-xl bg-emerald-500 py-3 text-lg font-bold text-white transition hover:bg-emerald-400"
            >
              Rematch
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
