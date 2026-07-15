'use client'

import {
  KEEPERS,
  keeperOverall,
  STRIKERS,
  strikerOverall,
} from '../players'
import { useGame } from '../store'
import { VENUES } from '../venues'
import { Avatar } from './Avatar'

/**
 * Shared building blocks for the menu/setup overlays — styled like a broadcast
 * graphics package: skewed chips, gradient CTAs, glow on the primary action.
 * An `accent` prop themes selections per side (P1 emerald, P2 sky).
 */

export type Accent = 'emerald' | 'sky'

const ACCENT = {
  emerald: {
    card: 'bg-emerald-500/25 ring-2 ring-emerald-400 shadow-[0_0_14px_rgba(16,185,129,0.35)]',
    badge: 'bg-emerald-400 text-black',
    pill: 'bg-gradient-to-r from-emerald-500 to-lime-500 text-white shadow-[0_0_10px_rgba(16,185,129,0.4)]',
    button: 'bg-gradient-to-r from-emerald-500 to-lime-500 hover:brightness-110 cta-glow',
  },
  sky: {
    card: 'bg-sky-500/25 ring-2 ring-sky-400 shadow-[0_0_14px_rgba(14,165,233,0.35)]',
    badge: 'bg-sky-400 text-black',
    pill: 'bg-gradient-to-r from-sky-500 to-cyan-400 text-white shadow-[0_0_10px_rgba(14,165,233,0.4)]',
    button: 'bg-gradient-to-r from-sky-500 to-cyan-400 hover:brightness-110 cta-glow-sky',
  },
} as const

export function Heading({ children }: { children: React.ReactNode }) {
  return (
    <div className="mt-5 mb-2 flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-white/50 italic">
      <span className="inline-block h-2.5 w-1 -skew-x-12 bg-emerald-400/80" />
      {children}
    </div>
  )
}

/** One thin labelled stat bar for the select cards. */
export function StatBar({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex items-center gap-1.5">
      <span className="w-7 text-[8px] font-bold uppercase tracking-wider text-white/45">{label}</span>
      <div className="h-1 flex-1 -skew-x-12 overflow-hidden rounded-sm bg-white/15">
        <div
          className="h-full"
          style={{
            width: `${value}%`,
            background: `hsl(${Math.round((value - 40) * 2)} 75% 52%)`,
          }}
        />
      </div>
      <span className="w-5 text-right font-mono text-[9px] tabular-nums text-white/60">{value}</span>
    </div>
  )
}

// FUT-style rating tiers for the overall badge.
const TIER = {
  gold: 'bg-gradient-to-b from-amber-200 via-yellow-400 to-amber-500 text-amber-950',
  silver: 'bg-gradient-to-b from-slate-100 via-slate-300 to-slate-400 text-slate-900',
  bronze: 'bg-gradient-to-b from-orange-200 via-orange-400 to-amber-700 text-amber-950',
} as const

const tierFor = (overall: number) =>
  overall >= 89 ? 'gold' : overall >= 83 ? 'silver' : 'bronze'

export function SelectCard({
  selected,
  onClick,
  flag,
  name,
  country,
  sub,
  jersey,
  overall,
  avatar,
  accent = 'emerald',
  children,
}: {
  selected: boolean
  onClick: () => void
  flag: string
  name: string
  country: string
  sub: string // role chip: strong foot for takers, GK for keepers
  jersey: string // kit color tinting the card
  overall: number
  avatar: React.ReactNode
  accent?: Accent
  children: React.ReactNode
}) {
  const a = ACCENT[accent]
  return (
    <button
      onClick={onClick}
      className={`relative overflow-hidden rounded-xl p-2.5 text-left transition duration-150 ${
        selected
          ? a.card
          : 'bg-white/5 ring-1 ring-white/10 hover:scale-[1.02] hover:bg-white/10'
      }`}
    >
      {/* Kit-colored wash so every card carries its player's identity. */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background: `linear-gradient(130deg, ${jersey}40, ${jersey}0f 45%, transparent 70%)`,
        }}
      />
      <div className="relative">
        <div className="mb-1.5 flex items-center gap-2">
          {avatar}
          <div className="min-w-0 flex-1">
            <div className="truncate text-xs font-black tracking-tight text-white uppercase italic">
              {name}
            </div>
            <div className="mt-0.5 flex items-center gap-1.5 text-[9px] font-semibold text-white/50">
              <span>
                {flag} {country}
              </span>
              <span className="-skew-x-12 rounded-sm bg-white/15 px-1 py-px text-[7px] font-black tracking-wider text-white/75">
                <span className="inline-block skew-x-12">{sub}</span>
              </span>
            </div>
          </div>
          <span className={`-skew-x-12 rounded-md px-1.5 py-0.5 text-center shadow ${TIER[tierFor(overall)]}`}>
            <span className="block skew-x-12">
              <span className="block font-mono text-sm leading-none font-black tabular-nums">
                {overall}
              </span>
              <span className="block text-[6px] font-black tracking-widest">OVR</span>
            </span>
          </span>
        </div>
        <div className="grid grid-cols-2 gap-x-2.5 gap-y-0.5">{children}</div>
      </div>
    </button>
  )
}

export function StrikerGrid({
  selectedId,
  onSelect,
  accent,
}: {
  selectedId: string
  onSelect: (id: string) => void
  accent?: Accent
}) {
  return (
    <div className="grid grid-cols-2 gap-2">
      {STRIKERS.map((s) => (
        <SelectCard
          key={s.id}
          selected={s.id === selectedId}
          onClick={() => onSelect(s.id)}
          flag={s.flag}
          name={s.short}
          country={s.country}
          sub={s.foot === 'left' ? 'LEFT FOOT' : 'RIGHT FOOT'}
          jersey={s.kit.jersey}
          overall={strikerOverall(s)}
          accent={accent}
          avatar={<Avatar appearance={s.appearance} skin={s.skin} kit={s.kit} size={38} />}
        >
          <StatBar label="POW" value={s.stats.power} />
          <StatBar label="ACC" value={s.stats.accuracy} />
          <StatBar label="CUR" value={s.stats.curve} />
          <StatBar label="CMP" value={s.stats.composure} />
        </SelectCard>
      ))}
    </div>
  )
}

export function KeeperGrid({
  selectedId,
  onSelect,
  accent,
}: {
  selectedId: string
  onSelect: (id: string) => void
  accent?: Accent
}) {
  return (
    <div className="grid grid-cols-2 gap-2">
      {KEEPERS.map((k) => (
        <SelectCard
          key={k.id}
          selected={k.id === selectedId}
          onClick={() => onSelect(k.id)}
          flag={k.flag}
          name={k.short}
          country={k.country}
          sub="GK"
          jersey={k.kit.jersey}
          overall={keeperOverall(k)}
          accent={accent}
          avatar={<Avatar appearance={k.appearance} skin={k.skin} kit={k.kit} size={38} />}
        >
          <StatBar label="RFX" value={k.stats.reflexes} />
          <StatBar label="RCH" value={k.stats.reach} />
          <StatBar label="POS" value={k.stats.positioning} />
        </SelectCard>
      ))}
    </div>
  )
}

/** A row of angled pill buttons — the standard picker for short option lists. */
export function Pills<T extends string | number>({
  options,
  value,
  onChange,
  grow = true,
}: {
  options: { value: T; label: React.ReactNode }[]
  value: T
  onChange: (v: T) => void
  grow?: boolean
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => (
        <button
          key={String(o.value)}
          onClick={() => onChange(o.value)}
          className={`${grow ? 'flex-1' : ''} -skew-x-6 rounded-lg px-4 py-2 text-sm font-bold uppercase tracking-wide transition ${
            value === o.value
              ? ACCENT.emerald.pill
              : 'bg-white/10 text-white/70 hover:bg-white/20'
          }`}
        >
          <span className="inline-block skew-x-6">{o.label}</span>
        </button>
      ))}
    </div>
  )
}

export function VenueGrid() {
  const venueId = useGame((s) => s.venueId)
  const setVenue = useGame((s) => s.setVenue)
  return (
    <div className="grid grid-cols-3 gap-2">
      {VENUES.map((v) => (
        <button
          key={v.id}
          onClick={() => setVenue(v.id)}
          className={`rounded-xl p-2 text-left transition duration-150 ${
            venueId === v.id
              ? ACCENT.emerald.card
              : 'bg-white/5 ring-1 ring-white/10 hover:scale-[1.02] hover:bg-white/10'
          }`}
        >
          <div
            className="mb-1.5 h-9 rounded-lg"
            style={{ background: `linear-gradient(160deg, ${v.swatch[0]}, ${v.swatch[1]})` }}
          />
          <div className="truncate text-[11px] font-bold text-white">{v.name}</div>
          <div className="mt-0.5 line-clamp-2 text-[9px] leading-tight text-white/50">{v.vibe}</div>
        </button>
      ))}
    </div>
  )
}

/**
 * The standard setup modal: broadcast-style title bar with skewed step chips,
 * a scrollable body, and a footer row of actions.
 */
export function ModalShell({
  title,
  subtitle,
  steps,
  footer,
  children,
}: {
  title: React.ReactNode
  subtitle?: React.ReactNode
  steps?: { items: { key: string; label: string }[]; active: string; onSelect: (k: string) => void }
  footer: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <div className="menu-backdrop pointer-events-auto absolute inset-0 grid place-items-center backdrop-blur-sm">
      <div className="panel-in flex max-h-[92dvh] w-[min(94vw,34rem)] flex-col overflow-hidden rounded-2xl bg-zinc-950/85 ring-1 ring-white/10">
        <div className="h-1 shrink-0 bg-gradient-to-r from-emerald-500 via-lime-400 to-emerald-500" />
        <div className="border-b border-white/10 px-6 pt-4 pb-4">
          <h1 className="text-center text-3xl font-black tracking-tight text-white uppercase italic">
            {title}
          </h1>
          {subtitle && (
            <div className="mt-1 text-center text-xs font-medium text-white/50">{subtitle}</div>
          )}
          {steps && (
            <div className="mt-3 flex items-center justify-center gap-2">
              {steps.items.map((it, i) => (
                <button
                  key={it.key}
                  onClick={() => steps.onSelect(it.key)}
                  className={`-skew-x-12 rounded px-3 py-1 text-[11px] font-black uppercase tracking-wider transition ${
                    steps.active === it.key
                      ? ACCENT.emerald.pill
                      : 'bg-white/10 text-white/50 hover:bg-white/15'
                  }`}
                >
                  <span className="flex skew-x-12 items-center gap-1.5">
                    <span
                      className={`grid h-4 w-4 place-items-center rounded-full text-[9px] ${
                        steps.active === it.key ? 'bg-white/25' : 'bg-white/10'
                      }`}
                    >
                      {i + 1}
                    </span>
                    {it.label}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex-1 overflow-y-auto px-6 pb-4">{children}</div>

        <div className="flex gap-2 border-t border-white/10 px-6 py-4">{footer}</div>
      </div>
    </div>
  )
}

/** Footer buttons shared by the setup screens. */
export function GhostButton({
  onClick,
  children,
}: {
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      onClick={onClick}
      className="-skew-x-6 rounded-xl bg-white/10 px-5 py-3 text-sm font-bold uppercase tracking-wide text-white/80 transition hover:bg-white/20"
    >
      <span className="inline-block skew-x-6">{children}</span>
    </button>
  )
}

export function PrimaryButton({
  onClick,
  accent = 'emerald',
  children,
}: {
  onClick: () => void
  accent?: Accent
  children: React.ReactNode
}) {
  return (
    <button
      onClick={onClick}
      className={`flex-1 -skew-x-6 rounded-xl py-3 text-lg font-black uppercase tracking-wide text-white italic transition ${ACCENT[accent].button}`}
    >
      <span className="inline-block skew-x-6">{children}</span>
    </button>
  )
}
