import type { NextConfig } from "next";

const config: NextConfig = { agentRules: false, devIndicators: false, experimental: { agentUpgrade: false } } as NextConfig;
export default config;
