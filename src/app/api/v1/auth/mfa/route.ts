import { NextRequest } from "next/server";
import { z } from "zod";
import QRCode from "qrcode";
import { getDb, saveDb } from "@/lib/local-store";
import { apiError, apiSuccess, getClientIp, handleRouteError } from "@/lib/api";
import { encryptMfaSecret, generateMfaSecret, verifyMfaToken } from "@/lib/auth";
import { requireAuth } from "@/lib/rbac";
import { writeAuditLog } from "@/lib/audit";

const schema = z.object({ action: z.enum(["setup", "enable", "disable"]), code: z.string().optional() });

export async function POST(req: NextRequest) {
  try {
    const { auth, errorResponse } = await requireAuth(req);
    if (errorResponse) return errorResponse;
    const body = schema.parse(await req.json());
    const db = getDb();
    const user = db.users.find((u) => u.id === auth.userId);
    if (!user) return apiError("NOT_FOUND", "Pengguna tidak ditemukan.", 404);
    if (body.action === "setup") {
      const { secret, otpauthUrl } = generateMfaSecret(user.email);
      user.mfaSecretEnc = encryptMfaSecret(secret); saveDb(db);
      return apiSuccess({ secret, otpauthUrl, qrDataUrl: await QRCode.toDataURL(otpauthUrl) });
    }
    if (body.action === "enable") {
      if (!user.mfaSecretEnc || !body.code || !verifyMfaToken(body.code, user.mfaSecretEnc)) return apiError("INVALID_MFA", "Kode TOTP tidak cocok.", 400);
      user.mfaEnabled = true; saveDb(db);
      await writeAuditLog({ actorId: user.id, action: "MFA_ENABLED", tableName: "users", recordId: user.id, newData: { mfaEnabled: true }, ipAddress: getClientIp(req) });
      return apiSuccess({ mfaEnabled: true });
    }
    user.mfaEnabled = false; user.mfaSecretEnc = null; saveDb(db);
    return apiSuccess({ mfaEnabled: false });
  } catch (err) { return handleRouteError(err); }
}
