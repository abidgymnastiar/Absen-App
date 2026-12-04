import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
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
