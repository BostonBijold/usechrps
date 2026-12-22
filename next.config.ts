import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async rewrites() {
    return [
      {
        source: "/deck",
        destination: "/deck.html",
      },
    ];
  },
  async redirects() {
    return [
      // The product's privacy policy lives on chrps.app; keep one source of truth.
      {
        source: "/privacy",
        destination: "https://www.chrps.app/privacy",
        permanent: true,
      },
      {
        source: "/privacy-policy",
        destination: "https://www.chrps.app/privacy",
        permanent: true,
      },
      {
        source: "/terms-of-service",
        destination: "/terms",
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
