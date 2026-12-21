const isDev = process.env.NODE_ENV === 'development';

/**
 * Where pages may load things from (Content-Security-Policy). Everything is
 * this site's own, except: book covers (Open Library, which hands most of
 * them to the Internet Archive, and Studio uploads on Sanity's CDN); and
 * Vercel Analytics in dev (on Vercel it's served from this site); and Apple
 * Music's player, the only site allowed in a frame (the Music room's record
 * pop-up, app/librarian/music/RecordPlayer.tsx). A cover from any other site
 * shows blank until its host is added to img-src.
 *
 * 'unsafe-inline' scripts: Next's own page data and the theme script in
 * app/layout.tsx. The stricter nonce version would make every page render
 * per visit and undo the caching, so it's left out on purpose.
 * 'unsafe-eval' in dev only (React's dev tools need it). No
 * upgrade-insecure-requests off Vercel, so http://localhost still works.
 */
const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ''} https://va.vercel-scripts.com`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://covers.openlibrary.org https://archive.org https://*.archive.org https://cdn.sanity.io",
  "font-src 'self'",
  "connect-src 'self' https://va.vercel-scripts.com https://vitals.vercel-insights.com",
  'frame-src https://embed.music.apple.com',
  // The Music room's 30-second song previews (lib/music-links.ts).
  'media-src https://audio-ssl.itunes.apple.com',
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
  ...(process.env.VERCEL ? ['upgrade-insecure-requests'] : []),
].join('; ');

const securityHeaders = [
  { key: 'Content-Security-Policy', value: contentSecurityPolicy },
  // No other site may show these pages in a frame (clickjacking); older
  // browsers read this one, newer ones frame-ancestors above.
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
];

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Don't announce "X-Powered-By: Next.js" on every response.
  poweredByHeader: false,
  // The security headers above, on every page and file.
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }];
  },
  images: {
    // Keep each resized image (the paintings and photos; covers skip the
    // resizer) for 31 days, not 4 hours, so the free plan's monthly
    // allowance of resizes lasts. A painting replaced under the same file
    // name can show the old one for up to that long: give it a new name.
    minimumCacheTTL: 2678400,
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'cdn.sanity.io',
      },
      {
        protocol: 'https',
        hostname: 'covers.openlibrary.org',
      },
    ],
  },
  // Dev server only (ignored by `next build`/`start` and on Vercel): lets a
  // phone on the same Wi-Fi load dev assets via this machine's LAN address.
  // If the router hands the machine a new address, update it here. Never '*'.
  allowedDevOrigins: ['192.168.1.*'],
  // /about became /librarian in M1; /ledger became /story (The Story of the
  // Shelves) on 2026-11-14. Query strings carry over.
  // Old Book Map links: /map?region=goa goes to /map/goa (other filters
  // after the ? carry over, and so does region=, which the list ignores).
  // Here rather than in app/map/page.tsx, so /map can be cached like the
  // region pages. Not permanent: regions can change.
  async redirects() {
    return [
      { source: '/about', destination: '/librarian', permanent: true },
      { source: '/ledger', destination: '/story', permanent: true },
      {
        source: '/map',
        has: [{ type: 'query', key: 'region', value: '(?<region>[a-z0-9-]+)' }],
        destination: '/map/:region',
        permanent: false,
      },
    ];
  },
};

module.exports = nextConfig;
