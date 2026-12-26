/** @type {import('next').NextConfig} */
const nextConfig = {
  async headers() {
    return [
      {
        // the folder's name changes with its content, so nobody needs to load a slice twice
        source: '/card-fonts/:version([0-9a-f]{10})/:slice+',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
      },
    ];
  },
  async redirects() {
    return [];
  },
};

export default nextConfig;
