import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["@electric-sql/pglite", "pg"],
  async redirects() {
    return [
      {
        source: "/match",
        destination: "/match/match.html",
        permanent: false,
      },
      {
        source: "/match/index.html",
        destination: "/match/match.html",
        permanent: false,
      },
    ];
  },
};

export default nextConfig;
