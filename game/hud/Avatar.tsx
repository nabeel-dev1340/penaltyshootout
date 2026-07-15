'use client'

import type { Appearance, Kit } from '../types'

/**
 * Procedural headshot — a flat, sports-app style portrait drawn from the same
 * appearance data that drives the 3D figure (hair style/color, beard, skin,
 * kit). Self-contained SVG: no photos, no network.
 */

/** Darken/lighten a hex color by `f` (-1..1). */
function shade(hex: string, f: number) {
  const n = parseInt(hex.slice(1), 16)
  const ch = (v: number) =>
    Math.round(Math.max(0, Math.min(255, f < 0 ? v * (1 + f) : v + (255 - v) * f)))
  const r = ch((n >> 16) & 255)
  const g = ch((n >> 8) & 255)
  const b = ch(n & 255)
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`
}

function Hair({ hair, color }: { hair: Appearance['hair']; color: string }) {
  switch (hair) {
    case 'bald':
      return null
    case 'buzz':
      return (
        <path
          d="M19 26 C19 13 45 13 45 26 L45 24 C45 16 19 16 19 24 Z"
          fill={color}
          opacity={0.8}
        />
      )
    case 'crop':
      return (
        <path d="M18.5 25 C18.5 12.5 45.5 12.5 45.5 25 L45.5 21.5 L18.5 21.5 Z" fill={color} />
      )
    case 'curly':
      return (
        <g fill={color}>
          <circle cx="22" cy="21" r="5.2" />
          <circle cx="28" cy="17.5" r="5.6" />
          <circle cx="36" cy="17.5" r="5.6" />
          <circle cx="42" cy="21" r="5.2" />
          <circle cx="32" cy="16" r="5.4" />
          <rect x="18" y="20" width="28" height="6" rx="3" />
        </g>
      )
    case 'long':
      return (
        <g fill={color}>
          {/* curtains behind the face */}
          <path d="M17 24 C16 40 17 46 20 48 L25 46 C22 40 22 30 23 24 Z" />
          <path d="M47 24 C48 40 47 46 44 48 L39 46 C42 40 42 30 41 24 Z" />
          <path d="M18 26 C18 12 46 12 46 26 L46 22 C40 17 24 17 18 22 Z" />
        </g>
      )
    case 'bun':
      return (
        <g fill={color}>
          <circle cx="32" cy="10.5" r="5" />
          <path d="M18.5 25 C18.5 12.5 45.5 12.5 45.5 25 L45.5 21 C39 15.5 25 15.5 18.5 21 Z" />
        </g>
      )
    case 'short':
    default:
      return (
        <path
          d="M18 26 C18 12 46 12 46 26 L46 22 C44 16 38 15 32 15 C26 15 20 16 18 22 Z"
          fill={color}
        />
      )
  }
}

function Beard({
  beard,
  color,
}: {
  beard: Appearance['beard']
  color: string
}) {
  if (beard === 'none') return null
  const full = beard === 'full'
  return (
    <g fill={color} opacity={full ? 0.92 : 0.3}>
      {/* jaw + chin */}
      <path d="M19.5 32 C20 42 24 47.5 32 47.5 C40 47.5 44 42 44.5 32 C44.5 40 40.5 44.5 32 44.5 C23.5 44.5 19.5 40 19.5 32 Z" />
      <path d="M22 36 C24 44 27 45.8 32 45.8 C37 45.8 40 44 42 36 C42 42.5 38.5 45 36.5 45.3 L36 42.5 L32 43.4 L28 42.5 L27.5 45.3 C25.5 45 22 42.5 22 36 Z" />
      {/* mustache */}
      <path d="M27 38.2 C29 37.2 35 37.2 37 38.2 C35.6 39.6 28.4 39.6 27 38.2 Z" />
    </g>
  )
}

export function Avatar({
  appearance,
  skin,
  kit,
  size = 40,
  className,
}: {
  appearance: Appearance
  skin: string
  kit: Kit
  size?: number
  className?: string
}) {
  const hairC = appearance.hairColor
  const skinDark = shade(skin, -0.25)

  return (
    <svg
      viewBox="0 0 64 64"
      width={size}
      height={size}
      className={className}
      aria-hidden
      style={{ borderRadius: '22%', display: 'block' }}
    >
      {/* backdrop tinted by the kit */}
      <rect x="0" y="0" width="64" height="64" fill={shade(kit.jersey, -0.72)} />
      <circle cx="32" cy="20" r="26" fill={shade(kit.jersey, -0.55)} />

      {/* shoulders / jersey */}
      <path
        d="M10 64 C10 52 20 47 32 47 C44 47 54 52 54 64 Z"
        fill={kit.jersey}
      />
      <path d="M26 48 L32 54 L38 48 L36 47 L32 50.5 L28 47 Z" fill={shade(kit.jersey, -0.4)} />

      {/* neck */}
      <rect x="27.5" y="38" width="9" height="12" rx="3.5" fill={skinDark} />

      {/* ears */}
      <ellipse cx="18.6" cy="30" rx="2.4" ry="3.4" fill={skin} />
      <ellipse cx="45.4" cy="30" rx="2.4" ry="3.4" fill={skin} />

      {/* head */}
      <ellipse cx="32" cy="29" rx="13.5" ry="15.5" fill={skin} />

      {/* hair */}
      <Hair hair={appearance.hair} color={hairC} />

      {/* brows */}
      <rect x="23.4" y="25.4" width="6.4" height="1.9" rx="0.95" fill={shade(hairC, -0.15)} />
      <rect x="34.2" y="25.4" width="6.4" height="1.9" rx="0.95" fill={shade(hairC, -0.15)} />

      {/* eyes */}
      <circle cx="26.6" cy="29.6" r="1.7" fill="#241d18" />
      <circle cx="37.4" cy="29.6" r="1.7" fill="#241d18" />

      {/* nose */}
      <path d="M32 30.5 L30.8 35.2 L33.2 35.2 Z" fill={skinDark} opacity={0.55} />

      {/* mouth */}
      <path
        d="M28.4 40 C30.4 41.6 33.6 41.6 35.6 40"
        stroke="#5f3a30"
        strokeWidth="1.4"
        strokeLinecap="round"
        fill="none"
      />

      {/* beard over the jaw */}
      <Beard beard={appearance.beard} color={shade(hairC, -0.05)} />
    </svg>
  )
}
