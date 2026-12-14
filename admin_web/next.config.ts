import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  images: { unoptimized: true },
  async redirects() {
    return [
      { source: '/superadmin', destination: '/admin', permanent: true },
      { source: '/superadmin/:path*', destination: '/admin/:path*', permanent: true },
    ];
  },
};

export default nextConfig;
