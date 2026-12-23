import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  transpilePackages: ['@chatwave/shared', '@chatwave/firebase'],
};

export default nextConfig;
