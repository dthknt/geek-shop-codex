import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        ],
      },
    ];
  },
  async rewrites() {
    const backendOrigin = process.env.API_BACKEND_ORIGIN ?? 'http://localhost:8080';
    if (!backendOrigin) return [];
    return { fallback: [{ source: '/api/:path*', destination: new URL('/api/:path*', backendOrigin).href }] };
  },
};
export default nextConfig;
