import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const findMany = vi.fn();
const update = vi.fn();
vi.mock("@/lib/prisma", () => ({
  prisma: { contact_submissions: { findMany: (...a: unknown[]) => findMany(...a), update: (...a: unknown[]) => update(...a) } },
}));

import { GET, PATCH } from "@/app/api/admin/messages/route";
import { signToken } from "@/lib/auth";
import { signMypageSessionToken, signPasswordResetToken } from "@/lib/mypageAuth";

function req(method: string, cookie?: string, body?: unknown) {
  return new NextRequest("http://localhost/api/admin/messages", {
    method,
    headers: { ...(cookie ? { cookie } : {}), "content-type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
}

beforeEach(() => {
  findMany.mockReset().mockResolvedValue([{ id: "1", email: "someone@example.com" }]);
  update.mockReset().mockResolvedValue({});
});

describe("/api/admin/messages auth", () => {
  it("401 without a cookie", async () => {
    expect((await GET(req("GET"))).status).toBe(401);
    expect(findMany).not.toHaveBeenCalled();
  });

  it("401 when a mypage session token is used as the admin cookie", async () => {
    const cookie = `sb-access-token=${signMypageSessionToken("candidate-1")}`;
    expect((await GET(req("GET", cookie))).status).toBe(401);
    expect((await PATCH(req("PATCH", cookie, { id: "1", status: "done" }))).status).toBe(401);
    expect(findMany).not.toHaveBeenCalled();
    expect(update).not.toHaveBeenCalled();
  });

  it("401 when a password-reset token is used as the admin cookie", async () => {
    const cookie = `sb-access-token=${signPasswordResetToken("candidate-1", "hash")}`;
    expect((await GET(req("GET", cookie))).status).toBe(401);
  });

  it("200 with a real admin token", async () => {
    const cookie = `sb-access-token=${signToken({ email: "asekathao@gmail.com" })}`;
    const res = await GET(req("GET", cookie));
    expect(res.status).toBe(200);
    expect((await res.json()).data).toHaveLength(1);
  });
});
