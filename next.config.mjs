/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  experimental: {
    serverComponentsExternalPackages: ["@prisma/client", "prisma"],
  },
  webpack: (config) => {
    config.resolve.alias = { ...(config.resolve.alias || {}) };
    return config;
  },
};
export default nextConfig;
