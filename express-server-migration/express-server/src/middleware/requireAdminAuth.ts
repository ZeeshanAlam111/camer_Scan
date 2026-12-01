import type { Request, Response, NextFunction } from "express";
import { auth } from "../config/firebaseAdmin";

/**
 * Cloud Functions' onCall automatically attached request.auth from the
 * client's Firebase ID token. A plain Express server has to do this
 * itself: the web app sends `Authorization: Bearer <idToken>`
 * (see web/lib/api.ts), and this middleware verifies it and checks the
 * `role: admin` custom claim set by scripts/setAdminRole.js.
 */
export async function requireAdminAuth(req: Request, res: Response, next: NextFunction) {
  const header = req.header("authorization") || "";
  const match = header.match(/^Bearer (.+)$/);

  if (!match) {
    res.status(401).json({ error: "missing_auth_token" });
    return;
  }

  try {
    const decoded = await auth.verifyIdToken(match[1]);
    if (decoded.role !== "admin") {
      res.status(403).json({ error: "admin_role_required" });
      return;
    }
    next();
  } catch {
    res.status(401).json({ error: "invalid_or_expired_token" });
  }
}
