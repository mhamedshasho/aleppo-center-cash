import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.mhamedshasho.aleppocentercash",
  appName: "Aleppo Center Cash",
  webDir: "dist/public",
  server: {
    url: "https://aleppo-center-cash-git-neon-auth-data-api-aleppo-center.vercel.app",
    cleartext: false
  }
};

export default config;
