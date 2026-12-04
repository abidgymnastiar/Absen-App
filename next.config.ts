import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  turbopack: {
    root: __dirname,
  },
  async redirects() {
    return [
      {
        source: '/',
        destination: '/periode-absensi',
        permanent: false,
      },
    ];
  },
};
export default nextConfig;
