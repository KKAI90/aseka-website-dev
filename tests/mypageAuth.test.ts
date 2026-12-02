import { describe, it, expect } from "vitest";
import { NextRequest } from "next/server";
import {
  signMypageSessionToken,
  verifyMypageSessionToken,
  signPasswordResetToken,
  verifyPasswordResetToken,
  resetTokenStillValid,
  getMypageCandidateId,
} from "@/lib/mypageAuth";
import { signToken } from "@/lib/auth";

describe("mypage session token", () => {
  it("round-trips the candidate id", () => {
    expect(verifyMypageSessionToken(signMypageSessionToken("c1"))).toEqual({ candidateId: "c1" });
  });

  it("rejects an admin token and a reset token", () => {
    expect(verifyMypageSessionToken(signToken({ email: "leminhkien.jpy@gmail.com" }))).toBeNull();
    expect(verifyMypageSessionToken(signPasswordResetToken("c1", "hash"))).toBeNull();
  });

  it("getMypageCandidateId reads the cookie and ignores a raw UUID", () => {
    const ok = new NextRequest("http://localhost/api/mypage/me", {
      headers: { cookie: `mypage-id=${signMypageSessionToken("c1")}` },
    });
    expect(getMypageCandidateId(ok)).toBe("c1");

    const raw = new NextRequest("http://localhost/api/mypage/me", {
      headers: { cookie: "mypage-id=11111111-2222-3333-4444-555555555555" },
    });
    expect(getMypageCandidateId(raw)).toBeNull();
  });
});

describe("password reset token", () => {
  it("is valid until the password hash changes", () => {
    const decoded = verifyPasswordResetToken(signPasswordResetToken("c1", "old-hash"));
    expect(decoded?.candidateId).toBe("c1");
    expect(resetTokenStillValid(decoded!.pwd, "old-hash")).toBe(true);
    expect(resetTokenStillValid(decoded!.pwd, "new-hash")).toBe(false);
  });

  it("works for a candidate who has no password yet (null hash)", () => {
    const decoded = verifyPasswordResetToken(signPasswordResetToken("c1", null));
    expect(resetTokenStillValid(decoded!.pwd, null)).toBe(true);
    expect(resetTokenStillValid(decoded!.pwd, "now-has-a-password")).toBe(false);
  });

  it("rejects a mypage session token", () => {
    expect(verifyPasswordResetToken(signMypageSessionToken("c1"))).toBeNull();
  });
});
