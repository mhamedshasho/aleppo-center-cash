import type { Request, Response } from "express";
import { getAuthenticatedUserId, requireNeonUser } from "../../server/neonAuth.js";

/**
 * Vercel serverless equivalent of the Express session probe.
 * This keeps /api/telegram/session available when the Vite frontend is hosted
 * on Vercel, where server/index.ts is not started as a long-running process.
 */
export default function handler(request: Request, response: Response) {
  if (request.method !== "GET") {
    response.setHeader("Allow", "GET");
    response.status(405).json({ error: "Method not allowed" });
    return;
  }

  void requireNeonUser(request, response, () => {
    response.setHeader("Cache-Control", "no-store");
    if (!getAuthenticatedUserId(request)) {
      response.status(401).json({ error: "Authentication required" });
      return;
    }

    response.status(200).json({
      authenticated: true,
      telegramStorageReady: false,
      message: "Telegram MTProto storage is not configured yet",
    });
  });
}
