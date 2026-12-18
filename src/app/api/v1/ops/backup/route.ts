import { NextRequest } from "next/server";
import fs from "fs";
import path from "path";
import crypto from "crypto";
import { getDb } from "@/lib/local-store";
import { apiSuccess, getClientIp, handleRouteError } from "@/lib/api";
import { requirePermission } from "@/lib/rbac";
import { writeAuditLog } from "@/lib/audit";

export async function POST(req: NextRequest) {
  try {
    const { auth, errorResponse } = await requirePermission(req, "ops:backup");
    if (errorResponse) return errorResponse;
    const backupDir = process.env.VERCEL ? "/tmp/freshstock-backups" : path.join(process.cwd(), "backups");
    fs.mkdirSync(backupDir, { recursive: true });
    const fileName = `smartstock-snapshot-${new Date().toISOString().replace(/[:.]/g, "-")}.json`;
    const payload = JSON.stringify({ createdAt: new Date().toISOString(), data: getDb() }, null, 2);
    fs.writeFileSync(path.join(backupDir, fileName), payload, "utf8");
    const checksumSha256 = crypto.createHash("sha256").update(payload).digest("hex");
    await writeAuditLog({ actorId: auth.userId, action: "OPS_BACKUP", tableName: "system_backup", recordId: fileName, newData: { checksumSha256 }, ipAddress: getClientIp(req) });
    return apiSuccess({ fileName, checksumSha256, bytes: Buffer.byteLength(payload) });
  } catch (err) { return handleRouteError(err); }
}
