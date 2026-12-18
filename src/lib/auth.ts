import crypto from "crypto";
import bcrypt from "bcryptjs";
import { SignJWT, jwtVerify } from "jose";
import { authenticator } from "otplib";
import { NextRequest, NextResponse } from "next/server";
import { getDb } from "./local-store";

export const ACCESS_COOKIE = "wms_access_token";
export const REFRESH_COOKIE = "wms_refresh_token";
export const MAX_FAILED_ATTEMPTS = 5;
export const LOCKOUT_MINUTES = 15;

const getAccessSecret = () => new TextEncoder().encode(process.env.JWT_ACCESS_SECRET || "smartstock-wms-access-secret-key-min-32-chars-2026");
const getRefreshSecret = () => new TextEncoder().encode(process.env.JWT_REFRESH_SECRET || "smartstock-wms-refresh-secret-key-min-32-chars-2026");
const getMfaKey = () => Buffer.from((process.env.MFA_ENCRYPTION_KEY || "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef").slice(0, 64), "hex");

export const hashToken = (token: string) => crypto.createHash("sha256").update(token).digest("hex");
export const hashPassword = (plain: string) => bcrypt.hash(plain, 10);
export const verifyPassword = (plain: string, hash: string) => bcrypt.compare(plain, hash);

export function encryptMfaSecret(secret: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", getMfaKey(), iv);
  const enc = Buffer.concat([cipher.update(secret, "utf8"), cipher.final()]);
  return `${iv.toString("hex")}:${cipher.getAuthTag().toString("hex")}:${enc.toString("hex")}`;
}

export function decryptMfaSecret(payload: string): string {
  const [ivHex, tagHex, encHex] = payload.split(":");
  const decipher = crypto.createDecipheriv("aes-256-gcm", getMfaKey(), Buffer.from(ivHex, "hex"));
  decipher.setAuthTag(Buffer.from(tagHex, "hex"));
  return Buffer.concat([decipher.update(Buffer.from(encHex, "hex")), decipher.final()]).toString("utf8");
}

export function generateMfaSecret(email: string) {
  const secret = authenticator.generateSecret();
  return { secret, otpauthUrl: authenticator.keyuri(email, "SmartStock WMS", secret) };
}

export function verifyMfaToken(token: string, encryptedSecret: string): boolean {
  try { return authenticator.verify({ token: token.replace(/\s+/g, ""), secret: decryptMfaSecret(encryptedSecret) }); } catch { return false; }
}

export interface AccessTokenPayload { sub: string; email: string; name: string; role: string; sessionId: string; }

export const signAccessToken = (payload: AccessTokenPayload) =>
  new SignJWT({ ...payload }).setProtectedHeader({ alg: "HS256" }).setIssuedAt().setExpirationTime("2h").sign(getAccessSecret());

export const signRefreshToken = (userId: string, sessionId: string) =>
  new SignJWT({ sub: userId, sessionId }).setProtectedHeader({ alg: "HS256" }).setIssuedAt().setExpirationTime("7d").sign(getRefreshSecret());

export async function verifyAccessToken(token: string): Promise<AccessTokenPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getAccessSecret());
    return { sub: String(payload.sub), email: String(payload.email), name: String(payload.name), role: String(payload.role), sessionId: String(payload.sessionId) };
  } catch { return null; }
}

export async function verifyRefreshToken(token: string) {
  try {
    const { payload } = await jwtVerify(token, getRefreshSecret());
    return { sub: String(payload.sub), sessionId: String(payload.sessionId) };
  } catch { return null; }
}

export function attachAuthCookies(res: NextResponse, accessToken: string, refreshToken: string) {
  const secure = process.env.NODE_ENV === "production";
  res.cookies.set(ACCESS_COOKIE, accessToken, { httpOnly: true, sameSite: "lax", secure, path: "/", maxAge: 7200 });
  res.cookies.set(REFRESH_COOKIE, refreshToken, { httpOnly: true, sameSite: "lax", secure, path: "/", maxAge: 604800 });
}

export function clearAuthCookies(res: NextResponse) {
  res.cookies.set(ACCESS_COOKIE, "", { httpOnly: true, path: "/", maxAge: 0 });
  res.cookies.set(REFRESH_COOKIE, "", { httpOnly: true, path: "/", maxAge: 0 });
}

export interface AuthContext { userId: string; email: string; name: string; roleCode: string; roleName: string; sessionId: string; permissions: string[]; }

export async function getAuthContext(req: NextRequest): Promise<AuthContext | null> {
  const bearer = req.headers.get("authorization")?.startsWith("Bearer ") ? req.headers.get("authorization")!.slice(7) : null;
  const token = bearer || req.cookies.get(ACCESS_COOKIE)?.value;
  if (!token) return null;
  const payload = await verifyAccessToken(token);
  if (!payload) return null;

  const db = getDb();
  const session = db.user_sessions.find((s) => s.id === payload.sessionId && s.userId === payload.sub);
  // If session exists on this instance and was explicitly revoked or expired, reject it
  if (session && (session.revokedAt || new Date(session.expiresAt).getTime() <= Date.now())) {
    return null;
  }

  const user = db.users.find((u) => u.id === payload.sub && u.isActive && !u.deletedAt);
  const role = user
    ? db.roles.find((r) => r.id === user.roleId)
    : db.roles.find((r) => r.code === payload.role);
  if (!role) return null;

  const permIds = new Set(db.role_permissions.filter((rp) => rp.roleId === role.id).map((rp) => rp.permissionId));
  return {
    userId: user?.id ?? payload.sub,
    email: user?.email ?? payload.email,
    name: user?.name ?? payload.name,
    roleCode: role.code,
    roleName: role.name,
    sessionId: payload.sessionId,
    permissions: db.permissions.filter((p) => permIds.has(p.id)).map((p) => p.code),
  };
}
