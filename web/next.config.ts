import type { NextConfig } from "next";

// STATIC_EXPORT=1 builds plain files for GitHub Pages and Cloudflare Pages (no server, so no gasless
// relayer route; see .github/workflows/deploy-web.yml). BASE_PATH is the site's folder, e.g. /lifeboat.
const isStatic = Boolean(process.env.STATIC_EXPORT);

const config: NextConfig = {
  // The shared config package ships TypeScript source.
  transpilePackages: ["@aevum-kit/aevum"],
  ...(isStatic && {
    output: "export",
    basePath: process.env.BASE_PATH || undefined,
    trailingSlash: true,
    images: { unoptimized: true },
  }),
};

export default config;
