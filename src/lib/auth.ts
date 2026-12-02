import jwt from "jsonwebtoken";
import { type Role, getRoleFromEmail } from "@/lib/roles";

const SECRET = process.env.JWT_SECRET || "aseka-secret-change-in-prod";

// Admin sessions share JWT_SECRET with the mypage tokens (mypageAuth.ts), so the signature
// alone proves nothing about WHO a token was issued to. The `purpose` claim pins admin
// tokens to the admin side; verifyToken rejects anything else (a mypage session or
// password-reset token would otherwise pass as an admin session).
const ADMIN_SESSION_PURPOSE = "admin-session";

export function signToken(payload: { email: string }) {
  const role: Role = getRoleFromEmail(payload.email);
  return jwt.sign({ ...payload, role, purpose: ADMIN_SESSION_PURPOSE }, SECRET, { expiresIn: "8h" });
}

export function verifyToken(token: string): { email: string; role: Role } | null {
  try {
    const decoded = jwt.verify(token, SECRET) as { email?: unknown; role: Role; purpose?: unknown };
    if (decoded.purpose !== ADMIN_SESSION_PURPOSE) return null;
    if (typeof decoded.email !== "string" || !decoded.email) return null;
    return { email: decoded.email, role: decoded.role };
  } catch {
    return null;
  }
}
