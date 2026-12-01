import * as crypto from "crypto";

/**
 * QR tokens are NOT the raw student ID. They are a signed payload:
 *   base64url( studentId . issuedAt . version . HMAC-SHA256(secret, studentId.issuedAt.version) )
 *
 * This means:
 *  - A photocopied/screenshotted QR still works (by design — it's a physical
 *    ID card substitute), but a *forged* one (hand-typed student ID) will
 *    fail signature verification.
 *  - Bumping `version` on the student doc + reissuing invalidates the old
 *    physical card instantly (e.g. lost card, stolen card).
 */
export interface QrVerificationResult {
  valid: boolean;
  studentId?: string;
  version?: number;
  reason?: "malformed_token" | "invalid_signature" | "decode_error";
}

function sign(payload: string): string {
  const secret = process.env.QR_SIGNING_SECRET || "";
  if (!secret) {
    throw new Error("QR_SIGNING_SECRET is not configured");
  }
  return crypto.createHmac("sha256", secret).update(payload).digest("hex");
}

export function generateQrToken(studentId: string, version = 1): string {
  const issuedAt = Date.now();
  const payload = `${studentId}.${issuedAt}.${version}`;
  const signature = sign(payload);
  return Buffer.from(`${payload}.${signature}`).toString("base64url");
}

export function verifyQrToken(token: string): QrVerificationResult {
  try {
    const raw = Buffer.from(token, "base64url").toString("utf8");
    const parts = raw.split(".");
    if (parts.length !== 4) {
      return { valid: false, reason: "malformed_token" };
    }

    const [studentId, issuedAtStr, versionStr, signature] = parts;
    const payload = `${studentId}.${issuedAtStr}.${versionStr}`;
    const expectedSignature = sign(payload);

    const provided = Buffer.from(signature);
    const expected = Buffer.from(expectedSignature);

    if (provided.length !== expected.length || !crypto.timingSafeEqual(provided, expected)) {
      return { valid: false, reason: "invalid_signature" };
    }

    return { valid: true, studentId, version: parseInt(versionStr, 10) };
  } catch {
    return { valid: false, reason: "decode_error" };
  }
}
