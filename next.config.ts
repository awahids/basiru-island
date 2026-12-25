import type { NextConfig } from "next";

const config: NextConfig = { /* Only files, no server: the game runs in the browser and talks to Supabase from there. */ output: "export", agentRules: false, devIndicators: false, experimental: { agentUpgrade: false } } as NextConfig;
export default config;
