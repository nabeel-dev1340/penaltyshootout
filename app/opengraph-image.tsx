import { ImageResponse } from 'next/og'

// The share card for link previews (og:image / twitter:image), rendered at
// build time — same night-final palette as the game.
export const alt =
  'Penalty Shootout Arena — a physics-driven 3D penalty shootout in the browser'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 36,
          background: 'linear-gradient(180deg, #060d1a 0%, #0a1526 55%, #0e2a1f 100%)',
        }}
      >
        <svg width="240" height="240" viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">
          <rect x="10" y="14" width="44" height="3" rx="1.5" fill="#e9eef2" />
          <rect x="10" y="14" width="3" height="22" rx="1.5" fill="#e9eef2" />
          <rect x="51" y="14" width="3" height="22" rx="1.5" fill="#e9eef2" />
          <circle cx="32" cy="41" r="13" fill="#fbfbfb" />
          <polygon points="32,34 37,38 35,44 29,44 27,38" fill="#161616" />
        </svg>
        <div
          style={{
            display: 'flex',
            fontSize: 76,
            fontWeight: 700,
            color: '#f4f7fa',
            letterSpacing: -1,
          }}
        >
          Penalty Shootout Arena
        </div>
        <div style={{ display: 'flex', fontSize: 30, color: '#9fb3c8' }}>
          Pick your legend. Read the keeper. Hold your nerve.
        </div>
      </div>
    ),
    { ...size },
  )
}
