/** @type {import('next').NextConfig} */
const nextConfig = {
  async redirects() {
    return [
      { source: '/backmarket', destination: '/backmarket-monitoring', permanent: true },
      { source: '/admin/backmarket', destination: '/backmarket-monitoring/watch-targets', permanent: true },
      { source: '/backmarket_recents', destination: '/backmarket-monitoring', permanent: true },
      { source: '/admin/backmarket_watch', destination: '/backmarket-monitoring/watch-targets', permanent: true },
    ]
  },
  allowedDevOrigins: ['dev.price-monitoring.com'],
  experimental: {
    optimizePackageImports: ['@mantine/core', '@mantine/hooks'],
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '*.yimg.jp',
      },
      {
        protocol: 'https',
        hostname: 'static.mercdn.net',
      },
      {
        protocol: 'https',
        hostname: 'www.janpara.co.jp',
      },
      {
        protocol: 'https',
        hostname: '*.cloudfront.net',
      },
      {
        protocol: 'https',
        hostname: 'iosys.co.jp',
      },
      {
        protocol: 'https',
        hostname: 'ec.treasure-f.com',
      },
    ],
  },
}

module.exports = nextConfig
