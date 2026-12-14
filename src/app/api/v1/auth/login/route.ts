import { NextRequest } from "next/server";
import { z } from "zod";
import { getDb, saveDb } from "@/lib/local-store";
import { apiError, apiSuccess, checkRateLimit, getClientIp, handleRouteError } from "@/lib/api";
import { attachAuthCookies, hashToken, LOCKOUT_MINUTES, MAX_FAILED_ATTEMPTS, signAccessToken, signRefreshToken, verifyMfaToken, verifyPassword } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";

const loginSchema = z.object({ email: z.string().email(), password: z.string().min(6), mfaCode: z.string().optional() });

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    if (!checkRateLimit(`login:${ip}`, 20, 60_000).allowed) return apiError("RATE_LIMITED", "Terlalu banyak percobaan login.", 429);
    const body = loginSchema.parse(await req.json());
    const db = getDb();
    const user = db.users.find((u) => u.email.toLowerCase() === body.email.toLowerCase() && !u.deletedAt);
    if (!user || !user.isActive) return apiError("INVALID_CREDENTIALS", "Email atau kata sandi tidak valid.", 401);
    if (user.lockedUntil && new Date(user.lockedUntil).getTime() > Date.now()) return apiError("ACCOUNT_LOCKED", "Akun terkunci sementara.", 423);

    if (!(await verifyPassword(body.password, user.passwordHash))) {
      user.failedLoginAttempts += 1;
      if (user.failedLoginAttempts >= MAX_FAILED_ATTEMPTS) user.lockedUntil = new Date(Date.now() + LOCKOUT_MINUTES * 60_000).toISOString();
      saveDb(db);
      return apiError("INVALID_CREDENTIALS", `Email atau kata sandi tidak valid (${user.failedLoginAttempts}/${MAX_FAILED_ATTEMPTS}).`, 401);
    }

    if (user.mfaEnabled && user.mfaSecretEnc) {
      if (!body.mfaCode) return apiSuccess({ mfaRequired: true });
      if (!verifyMfaToken(body.mfaCode, user.mfaSecretEnc)) return apiError("INVALID_MFA", "Kode 2FA tidak valid.", 401);
    }

    user.failedLoginAttempts = 0; user.lockedUntil = null;
    const role = db.roles.find((r) => r.id === user.roleId)!;
    const permIds = new Set(db.role_permissions.filter((rp) => rp.roleId === role.id).map((rp) => rp.permissionId));
    const permissions = db.permissions.filter((p) => permIds.has(p.id)).map((p) => p.code);

    const sessionId = crypto.randomUUID();
    const refreshToken = await signRefreshToken(user.id, sessionId);
    const accessToken = await signAccessToken({ sub: user.id, email: user.email, name: user.name, role: role.code, sessionId });
    db.user_sessions.push({ id: sessionId, userId: user.id, refreshTokenHash: hashToken(refreshToken), ipAddress: ip, userAgent: req.headers.get("user-agent"), expiresAt: new Date(Date.now() + 7 * 86400000).toISOString(), revokedAt: null, createdAt: new Date().toISOString() });
    saveDb(db);
    await writeAuditLog({ actorId: user.id, action: "LOGIN", tableName: "user_sessions", recordId: sessionId, newData: { email: user.email, role: role.code }, ipAddress: ip });

    const res = apiSuccess({ mfaRequired: false, user: { id: user.id, name: user.name, email: user.email, roleCode: role.code, roleName: role.name, mfaEnabled: user.mfaEnabled, permissions } });
    attachAuthCookies(res, accessToken, refreshToken);
    return res;
  } catch (err) { return handleRouteError(err); }
}
