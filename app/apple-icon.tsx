import { ImageResponse } from 'next/og'

// iOS ignores SVG favicons, so the home-screen icon is rendered to PNG here —
// same artwork as icon.svg. iOS masks its own corner radius; keep it square.
export const size = { width: 180, height: 180 }
export const contentType = 'image/png'

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: '#0a1526',
        }}
      >
        <svg width="180" height="180" viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">
          <rect x="10" y="14" width="44" height="3" rx="1.5" fill="#e9eef2" />
          <rect x="10" y="14" width="3" height="22" rx="1.5" fill="#e9eef2" />
          <rect x="51" y="14" width="3" height="22" rx="1.5" fill="#e9eef2" />
          <circle cx="32" cy="41" r="13" fill="#fbfbfb" />
          <polygon points="32,34 37,38 35,44 29,44 27,38" fill="#161616" />
          <circle cx="32" cy="41" r="13" fill="none" stroke="#0a1526" strokeWidth="1.5" />
        </svg>
      </div>
    ),
    { ...size },
  )
}
