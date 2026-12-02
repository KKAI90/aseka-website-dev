import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { NextRequest } from "next/server";

const findFirst = vi.fn();
const findUnique = vi.fn();
const update = vi.fn();
vi.mock("@/lib/prisma", () => ({
  prisma: { candidates: { findFirst: (...a: unknown[]) => findFirst(...a), findUnique: (...a: unknown[]) => findUnique(...a), update: (...a: unknown[]) => update(...a) } },
}));

const sendMail = vi.fn();
vi.mock("@/lib/mailer", async () => {
  const real = await vi.importActual<typeof import("@/lib/mailer")>("@/lib/mailer");
  return { ...real, transporter: { sendMail: (...a: unknown[]) => sendMail(...a) }, mailerConfigured: () => true };
});

import { POST as requestReset } from "@/app/api/mypage/password-reset/request/route";
import { POST as confirmReset } from "@/app/api/mypage/password-reset/confirm/route";

let ip = 0;
function post(url: string, body: unknown, headers: Record<string, string> = {}) {
  // distinct IP per call so the in-memory rate limiter never interferes
  return new NextRequest(url, {
    method: "POST",
    headers: { "content-type": "application/json", "x-forwarded-for": `10.0.0.${++ip}`, ...headers },
    body: JSON.stringify(body),
  });
}

const env = process.env as Record<string, string | undefined>;
const originalBase = env.MYPAGE_BASE_URL;
const originalNodeEnv = env.NODE_ENV;

beforeEach(() => {
  findFirst.mockReset().mockResolvedValue({ id: "c1", name: "<b>Evil</b>", email: "victim@example.com", password_hash: "old-hash" });
  findUnique.mockReset().mockResolvedValue({ id: "c1", name: "Taro", password_hash: "old-hash" });
  update.mockReset().mockResolvedValue({});
  sendMail.mockReset().mockResolvedValue({});
  env.MYPAGE_BASE_URL = "https://mypage.example.com";
});

afterEach(() => {
  env.MYPAGE_BASE_URL = originalBase;
  env.NODE_ENV = originalNodeEnv;
});

function sentHtml(): string {
  return (sendMail.mock.calls[0][0] as { html: string }).html;
}

describe("password-reset request", () => {
  it("builds the link from MYPAGE_BASE_URL and ignores spoofed Host headers", async () => {
    const res = await requestReset(
      post("http://localhost/api/mypage/password-reset/request", { email: "victim@example.com" }, {
        host: "evil.example",
        "x-forwarded-host": "evil.example",
        "x-forwarded-proto": "http",
      })
    );
    expect(res.status).toBe(200);
    const html = sentHtml();
    expect(html).toContain("https://mypage.example.com/mypage/reset-password?token=");
    expect(html).not.toContain("evil.example");
  });

  it("escapes the candidate name in the email", async () => {
    await requestReset(post("http://localhost/api/mypage/password-reset/request", { email: "victim@example.com" }));
    expect(sentHtml()).toContain("&lt;b&gt;Evil&lt;/b&gt;");
    expect(sentHtml()).not.toContain("<b>Evil</b>");
  });

  it("sends nothing in production when MYPAGE_BASE_URL is unset", async () => {
    delete env.MYPAGE_BASE_URL;
    env.NODE_ENV = "production";
    const res = await requestReset(post("http://localhost/api/mypage/password-reset/request", { email: "victim@example.com" }, { host: "evil.example" }));
    expect(res.status).toBe(200);
    expect(sendMail).not.toHaveBeenCalled();
  });
});

describe("password-reset confirm", () => {
  async function issueToken(): Promise<string> {
    await requestReset(post("http://localhost/api/mypage/password-reset/request", { email: "victim@example.com" }));
    const match = sentHtml().match(/token=([^"]+)"/);
    expect(match).not.toBeNull();
    return decodeURIComponent(match![1]);
  }

  it("accepts a fresh token, sets the password and a session cookie", async () => {
    const token = await issueToken();
    const res = await confirmReset(post("http://localhost/api/mypage/password-reset/confirm", { token, newPassword: "new-password-1" }));
    expect(res.status).toBe(200);
    expect(update).toHaveBeenCalledTimes(1);
    expect(res.headers.get("set-cookie")).toContain("mypage-id=");
  });

  it("rejects the same token once the password has changed (single use)", async () => {
    const token = await issueToken();
    findUnique.mockResolvedValue({ id: "c1", name: "Taro", password_hash: "hash-after-first-use" });
    const res = await confirmReset(post("http://localhost/api/mypage/password-reset/confirm", { token, newPassword: "new-password-2" }));
    expect(res.status).toBe(401);
    expect(update).not.toHaveBeenCalled();
  });

  it("rejects garbage and a too-short password", async () => {
    expect((await confirmReset(post("http://localhost/api/mypage/password-reset/confirm", { token: "nope", newPassword: "new-password-1" }))).status).toBe(401);
    expect((await confirmReset(post("http://localhost/api/mypage/password-reset/confirm", { token: "x", newPassword: "123" }))).status).toBe(400);
  });
});
