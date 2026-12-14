import { NextRequest } from "next/server";
import { z } from "zod";
import { getDb, saveDb } from "@/lib/local-store";
import { apiError, apiSuccess, getClientIp, handleRouteError } from "@/lib/api";
import { hashPassword } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";

const schema = z.object({ name: z.string().min(3), email: z.string().email(), password: z.string().min(8) });

export async function POST(req: NextRequest) {
  try {
    const body = schema.parse(await req.json());
    const db = getDb();
    const email = body.email.toLowerCase();
    if (db.users.some((u) => u.email.toLowerCase() === email)) return apiError("DUPLICATE_EMAIL", "Email sudah terdaftar.", 409);
    const staffRole = db.roles.find((r) => r.code === "warehouse_staff")!;
    const now = new Date().toISOString();
    const user = { id: crypto.randomUUID(), roleId: staffRole.id, name: body.name, email, passwordHash: await hashPassword(body.password), mfaEnabled: false, mfaSecretEnc: null, failedLoginAttempts: 0, lockedUntil: null, isActive: true, deletedAt: null, createdAt: now, updatedAt: now };
    db.users.push(user); saveDb(db);
    await writeAuditLog({ actorId: user.id, action: "REGISTER", tableName: "users", recordId: user.id, newData: { email }, ipAddress: getClientIp(req) });
    return apiSuccess({ id: user.id, name: user.name, email: user.email, roleCode: staffRole.code }, null, 201);
  } catch (err) { return handleRouteError(err); }
}
