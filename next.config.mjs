/** @type {import('next').NextConfig} */
const nextConfig = {
  // Native Node.js addons (.node) must be loaded by Node at runtime,
  // not parsed/bundled by webpack. This is required by @resvg/resvg-js and sharp.
  experimental: {
    serverComponentsExternalPackages: ['@resvg/resvg-js', 'sharp'],
  },
};

export default nextConfig;
