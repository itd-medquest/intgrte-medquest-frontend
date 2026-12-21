import type { MetadataRoute } from 'next';
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Intgrte',
    short_name: 'Intgrte',
    start_url: '/',
    display: 'standalone',
    icons: [{ src: '/branding/intgrte-logogram.png', sizes: '512x512', type: 'image/png' }],
  };
}
