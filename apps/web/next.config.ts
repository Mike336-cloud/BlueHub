import type { NextConfig } from 'next';

const internalApiOrigin = (
  process.env.INTERNAL_API_ORIGIN ?? 'http://127.0.0.1:4000'
).replace(/\/+$/, '');

const nextConfig: NextConfig = {
  transpilePackages: ['@bluehub/shared'],
  images: {
    unoptimized: true,
  },
  async rewrites() {
    return [
      {
        source: '/api/v1/:path*',
        destination: `${internalApiOrigin}/api/v1/:path*`,
      },
    ];
  },
};

export default nextConfig;
