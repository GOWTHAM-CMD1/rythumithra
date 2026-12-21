import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  transpilePackages: [
    '@rythumithra/types',
    '@rythumithra/validators',
    '@rythumithra/i18n',
  ],
};

export default nextConfig;
