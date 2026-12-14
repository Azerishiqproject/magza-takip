import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  agentRules: false,
  devIndicators: false,
  distDir: process.env.MITHRA_LOCAL_DEV ? ".next-local" : ".next",
};

export default nextConfig;
