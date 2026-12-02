import { describe, it, expect } from "vitest";
import jwt from "jsonwebtoken";
import { signToken, verifyToken } from "@/lib/auth";
import { signMypageSessionToken, signPasswordResetToken } from "@/lib/mypageAuth";

const SECRET = process.env.JWT_SECRET as string;

describe("admin verifyToken", () => {
  it("accepts a real admin token and keeps the role", () => {
    const payload = verifyToken(signToken({ email: "leminhkien.jpy@gmail.com" }));
    expect(payload?.email).toBe("leminhkien.jpy@gmail.com");
    expect(payload?.role).toBe("superadmin");
  });

  it("rejects a mypage session token (same secret, different purpose)", () => {
    expect(verifyToken(signMypageSessionToken("candidate-1"))).toBeNull();
  });

  it("rejects a password-reset token", () => {
    expect(verifyToken(signPasswordResetToken("candidate-1", "hash"))).toBeNull();
  });

  it("rejects a validly signed token without a purpose or email", () => {
    expect(verifyToken(jwt.sign({ candidateId: "x" }, SECRET))).toBeNull();
    expect(verifyToken(jwt.sign({ email: "a@b.c" }, SECRET))).toBeNull();
    expect(verifyToken(jwt.sign({ purpose: "admin-session" }, SECRET))).toBeNull();
  });

  it("rejects a token signed with another secret", () => {
    const forged = jwt.sign({ email: "leminhkien.jpy@gmail.com", purpose: "admin-session" }, "wrong-secret");
    expect(verifyToken(forged)).toBeNull();
  });
});
