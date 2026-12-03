import type { NextConfig } from "next";

const config: NextConfig = {
  poweredByHeader: false,
  images: { remotePatterns: [{ protocol: "https", hostname: "images.pexels.com", pathname: "/photos/**" }], qualities: [75] },
  async headers() {
    return [{source:"/manifest.webmanifest",headers:[{key:"Cache-Control",value:"no-cache, must-revalidate"}]}];
  },
  async redirects() {
    return [{ source: "/", destination: "/en", permanent: false }];
  },
};

export default config;
