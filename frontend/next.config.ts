import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async rewrites() {
    // Development: teruskan /api/* ke backend Go di :8080 sehingga browser melihat
    // satu origin (localhost:3000). Cookie session jadi same-origin, CORS tidak perlu.
    const backend = process.env.BACKEND_URL ?? "http://localhost:8080";
    return [
      {
        source: "/api/:path*",
        destination: `${backend}/api/:path*`,
      },
    ];
  },
};

export default nextConfig;
