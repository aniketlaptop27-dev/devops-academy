import type { NextConfig } from 'next'

const dev = process.env.NODE_ENV !== 'production'

// Content Security Policy. Inline scripts/styles are needed by Next.js and Mermaid;
// third-party frames are limited to privacy-enhanced YouTube embeds of admin-verified videos.
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ''}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "media-src 'self' https:",
  "font-src 'self' data:",
  "connect-src 'self'",
  'frame-src https://www.youtube-nocookie.com',
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ')

// Security headers applied to every response (see SECURITY.md).
const securityHeaders = [
  { key: 'Content-Security-Policy', value: csp },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
]

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Self-contained server bundle, used by the portable Windows build (scripts/package-windows.sh).
  output: process.env.NEXT_STANDALONE === '1' ? 'standalone' : undefined,
  // Native database drivers stay outside the bundle.
  serverExternalPackages: ['@libsql/client', 'libsql', '@prisma/adapter-libsql'],
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }]
  },
}

export default nextConfig
