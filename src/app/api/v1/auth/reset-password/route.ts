import { NextRequest } from "next/server";
import { z } from "zod";
import crypto from "crypto";
import { getDb, saveDb } from "@/lib/local-store";
import { apiError, apiSuccess, handleRouteError } from "@/lib/api";
import { hashPassword } from "@/lib/auth";

const tokens = new Map<string, { userId: string; expiresAt: number }>();

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const db = getDb();
    if (body.token && body.newPassword) {
      const parsed = z.object({ token: z.string(), newPassword: z.string().min(8) }).parse(body);
      const rec = tokens.get(parsed.token);
      if (!rec || rec.expiresAt < Date.now()) return apiError("INVALID_RESET_TOKEN", "Token tidak valid.", 400);
      const u = db.users.find((x) => x.id === rec.userId);
      if (u) { u.passwordHash = await hashPassword(parsed.newPassword); u.failedLoginAttempts = 0; u.lockedUntil = null; saveDb(db); }
      tokens.delete(parsed.token);
      return apiSuccess({ message: "Kata sandi berhasil diperbarui." });
    }
    const { email } = z.object({ email: z.string().email() }).parse(body);
    const u = db.users.find((x) => x.email.toLowerCase() === email.toLowerCase());
    if (!u) return apiSuccess({ message: "Jika email terdaftar, token pemulihan telah dibuat." });
    const token = crypto.randomBytes(20).toString("hex");
    tokens.set(token, { userId: u.id, expiresAt: Date.now() + 900_000 });
    return apiSuccess({ message: "Token pemulihan dibuat.", demoResetToken: token });
  } catch (err) { return handleRouteError(err); }
}
