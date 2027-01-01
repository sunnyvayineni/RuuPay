import type { MetadataRoute } from 'next';

/** Lets people put RuuPay on their home screen like an app */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'RuuPay (demo)',
    short_name: 'RuuPay',
    description: 'A demo payment app with play money',
    start_url: '/dashboard',
    display: 'standalone',
    background_color: '#ffffff',
    theme_color: '#ffc42e',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
