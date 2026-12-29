import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  agentRules: false,
  serverExternalPackages: ["exceljs", "unzipper"],
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "res.cloudinary.com" },
      { protocol: "https", hostname: "**.public.blob.vercel-storage.com" },
      { protocol: "https", hostname: "**.r2.dev" },
      { protocol: "https", hostname: "**.supabase.co" },
      { protocol: "https", hostname: "storage.googleapis.com" },
      { protocol: "https", hostname: "**.amazonaws.com" },
    ],
  },
  // Reduce peak compiler memory without bypassing TypeScript or security checks.
  experimental: {
    webpackMemoryOptimizations: true,
    webpackBuildWorker: true,
    parallelServerCompiles: false,
    parallelServerBuildTraces: false,
  },
  productionBrowserSourceMaps: false,
  // unzipper's optional S3 reader imports an SDK that local XLSX parsing never uses.
  // Ignore only that optional dependency from unzipper; all other missing imports
  // remain build errors. The patched ZIP extraction implementation stays intact.
  webpack(config, { webpack, dev }) {
    // The 8 GB Vercel builder can exhaust RAM when restoring a large compiler
    // cache and compiling many modules concurrently. Favor lower peak memory
    // in production; retain the normal cache during local development.
    if (!dev) {
      config.parallelism = 10;
      config.cache = false;
    }
    config.plugins.push(new webpack.IgnorePlugin({
      resourceRegExp: /^@aws-sdk\/client-s3$/,
      contextRegExp: /[\\/]unzipper[\\/]lib[\\/]Open$/,
    }));
    return config;
  },
  allowedDevOrigins: ["*.trycloudflare.com"],
  async rewrites() {
    return [
      {
        source: "/apple-touch-icon-precomposed.png",
        destination: "/apple-touch-icon.png",
      },
    ];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Strict-Transport-Security", value: "max-age=31536000" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(), geolocation=(), microphone=(self), payment=(self)",
          },
          {
            key: "Content-Security-Policy",
            value: `default-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self' https://*.cashfree.com; worker-src 'self' blob:; media-src 'self' blob: https: https://*.b-cdn.net; img-src 'self' data: blob: https: https://*.b-cdn.net; font-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'${process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : ""} https://clerk.schooldb.co.in https://*.clerk.com https://*.clerk.accounts.dev https://sdk.cashfree.com https://www.youtube.com https://s.ytimg.com; connect-src 'self' https://clerk.schooldb.co.in https://*.clerk.com https://*.clerk.accounts.dev https://*.googleapis.com https://*.firebaseio.com https://fcmregistrations.googleapis.com https://*.cashfree.com https://*.b-cdn.net; frame-src 'self' https://clerk.schooldb.co.in https://*.clerk.com https://*.clerk.accounts.dev https://*.cashfree.com https://www.youtube.com https://www.youtube-nocookie.com https://player.vimeo.com https://iframe.mediadelivery.net`,
          },
        ],
      },
    ];
  },
};

export default nextConfig;
