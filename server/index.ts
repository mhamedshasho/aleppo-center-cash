import express from "express";
import { createServer } from "http";
import path from "path";
import { fileURLToPath } from "url";
import { getAuthenticatedUserId, requireNeonUser } from "./neonAuth.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const server = createServer(app);

  const staticPath =
    process.env.NODE_ENV === "production"
      ? path.resolve(__dirname, "public")
      : path.resolve(__dirname, "..", "dist", "public");

  // A protected probe used by the Telegram settings UI to confirm that the
  // browser's current Neon session is verifiable by this server.
  app.get("/api/telegram/session", requireNeonUser, (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    if (!getAuthenticatedUserId(req)) {
      res.status(401).json({ error: "Authentication required" });
      return;
    }
    res.json({
      authenticated: true,
      telegramStorageReady: false,
      message: "Telegram MTProto storage is not configured yet",
    });
  });

  app.use(express.static(staticPath));

  app.get("*", (_req, res) => {
    res.sendFile(path.join(staticPath, "index.html"));
  });

  const port = process.env.PORT || 3000;

  server.listen(port, () => {
    console.log(`Server running on http://localhost:${port}/`);
  });
}

startServer().catch(console.error);