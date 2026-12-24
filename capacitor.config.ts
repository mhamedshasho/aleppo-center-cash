import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.mhamedshasho.aleppocentercash",
  appName: "Aleppo Center Cash",
  webDir: "dist/public",
  // The Android shell loads the GitHub Pages production app. Web changes
  // therefore ship through GitHub Actions without requiring a new APK.
  server: {
    url: "https://mhamedshasho.github.io/aleppo-center-cash/",
    cleartext: false,
  },
  android: {
    allowMixedContent: false,
  },
};

export default config;
