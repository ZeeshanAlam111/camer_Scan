import { generateQrToken, verifyQrToken } from "./qrToken";

describe("qrToken", () => {
  beforeAll(() => {
    process.env.QR_SIGNING_SECRET = "test-secret-do-not-use-in-prod";
  });

  it("round-trips a token generated for a given student and version", () => {
    const token = generateQrToken("student-abc-123", 1);
    const result = verifyQrToken(token);

    expect(result.valid).toBe(true);
    expect(result.studentId).toBe("student-abc-123");
    expect(result.version).toBe(1);
  });

  it("carries the version through so gateVerify can detect a revoked card", () => {
    const tokenV1 = generateQrToken("student-abc-123", 1);
    const tokenV2 = generateQrToken("student-abc-123", 2);

    expect(verifyQrToken(tokenV1).version).toBe(1);
    expect(verifyQrToken(tokenV2).version).toBe(2);
  });

  it("rejects a token signed with a different secret (forged/tampered card)", () => {
    const token = generateQrToken("student-abc-123", 1);

    process.env.QR_SIGNING_SECRET = "a-different-secret";
    const result = verifyQrToken(token);
    process.env.QR_SIGNING_SECRET = "test-secret-do-not-use-in-prod";

    expect(result.valid).toBe(false);
    expect(result.reason).toBe("invalid_signature");
  });

  it("rejects a hand-typed / malformed token rather than throwing", () => {
    const notARealToken = Buffer.from("just-some-random-string").toString("base64url");
    const result = verifyQrToken(notARealToken);

    expect(result.valid).toBe(false);
    expect(result.reason).toBe("malformed_token");
  });

  it("rejects garbage that isn't valid base64url without throwing", () => {
    const result = verifyQrToken("%%%not-base64%%%");
    expect(result.valid).toBe(false);
  });

  it("rejects a truncated signature (a common tamper attempt)", () => {
    const token = generateQrToken("student-abc-123", 1);
    const truncated = token.slice(0, token.length - 4);
    const result = verifyQrToken(truncated);
    expect(result.valid).toBe(false);
  });
});
