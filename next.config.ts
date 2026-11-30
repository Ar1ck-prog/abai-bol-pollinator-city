import type { NextConfig } from "next";

const config: NextConfig = {
  // прототип — отдельная статичная страница, в сборку Next не входит
  outputFileTracingExcludes: { "*": ["prototype/**"] },
  serverExternalPackages: ["h3-js"],
};

export default config;
