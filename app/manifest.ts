import type { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Thalassa Concierge',
    short_name: 'Thalassa',
    description: 'Private travel concierge for Greece & Croatia.',
    start_url: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#f2f1ec',
    theme_color: '#f2f1ec',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      { src: '/apple-icon.png', sizes: '180x180', type: 'image/png' },
      { src: '/icon.svg', sizes: 'any', type: 'image/svg+xml' },
    ],
  }
}
