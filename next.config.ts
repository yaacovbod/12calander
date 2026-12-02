import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // האתר עבר לאתר המשותף לכל המחזורים. ה-API נשאר זמין כאן
  async redirects() {
    return [
      { source: '/', destination: 'https://neimat-calendar.vercel.app/machzor-3', permanent: false },
    ]
  },
};

export default nextConfig;
