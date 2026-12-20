import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async rewrites() {
    if (process.env.VERCEL_ENV === "production") return [];
    return [
      { source: "/notes/:id(dashboard-demo-.*)/read", destination: "/dashboard-preview/read/:id" },
      { source: "/notes/:id(dashboard-demo-.*)", destination: "/dashboard-preview/read/:id" },
    ];
  },
  serverExternalPackages: ["bcryptjs", "@prisma/client", "@vercel/blob"],
  experimental: {
    serverActions: {
      bodySizeLimit: "16mb",
    },
  },
};

export default nextConfig;
