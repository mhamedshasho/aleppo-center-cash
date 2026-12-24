import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.mhamedshasho.aleppocentercash",
  appName: "Aleppo Center Cash",
  webDir: "dist/public",
  // Bundle the web app locally. Neon services are accessed through the
  // production endpoints configured by the application, not a preview URL.
  android: {
    allowMixedContent: false,
  },
};

export default config;
