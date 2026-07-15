import type { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Penalty Shootout Arena',
    short_name: 'Penalty Shootout',
    description:
      'A physics-driven 3D penalty shootout: pick your legend, read the keeper, and hold your nerve.',
    start_url: '/',
    display: 'standalone',
    orientation: 'landscape',
    background_color: '#0a1526',
    theme_color: '#0a1526',
    icons: [
      {
        src: '/icon.svg',
        sizes: 'any',
        type: 'image/svg+xml',
      },
    ],
  }
}
