import type { NextConfig } from "next"
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare"

if (process.env.NODE_ENV === "development") {
  initOpenNextCloudflareForDev()
}

const nextConfig: NextConfig = {
  allowedDevOrigins: [
    "*.pinggy.link",
    "*.pinggy.io",
    "*.pinggy.online",
    "*.free.pinggy.link",
    "*.free.pinggy.net",
    "*.pinggy.net",
    "*.pinggy-free.link",
    "*.run.pinggy-free.link",
  ],
  async headers() {
    return [
      {
        source: "/sw.js",
        headers: [
          {
            key: "Content-Type",
            value: "application/javascript; charset=utf-8",
          },
          {
            key: "Cache-Control",
            value: "no-cache, no-store, must-revalidate",
          },
          {
            key: "Content-Security-Policy",
            value: "default-src 'self'; script-src 'self'",
          },
        ],
      },
    ]
  },
}

export default nextConfig
