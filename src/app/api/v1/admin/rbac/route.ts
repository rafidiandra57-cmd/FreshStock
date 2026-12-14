import { NextRequest } from "next/server";
import { z } from "zod";
import { getDb, saveDb } from "@/lib/local-store";
import { apiError, apiSuccess, getClientIp, handleRouteError } from "@/lib/api";
import { requirePermission } from "@/lib/rbac";
import { writeAuditLog } from "@/lib/audit";

export async function GET(req: NextRequest) {
  try {
    const { errorResponse } = await requirePermission(req, "audit:read");
    if (errorResponse) return errorResponse;
    const db = getDb();
    return apiSuccess({
      roles: db.roles,
      permissions: db.permissions,
      users: db.users.filter((u) => !u.deletedAt).map((u) => ({ id: u.id, name: u.name, email: u.email, roleId: u.roleId, mfaEnabled: u.mfaEnabled, isActive: u.isActive, role: db.roles.find((r) => r.id === u.roleId)! })),
    });
  } catch (err) { return handleRouteError(err); }
}

export async function POST(req: NextRequest) {
  try {
    const { auth, errorResponse } = await requirePermission(req, "rbac:manage");
    if (errorResponse) return errorResponse;
    const body = z.object({ action: z.literal("update_user"), userId: z.string().uuid(), roleId: z.coerce.number().int().positive() }).parse(await req.json());
    const db = getDb();
    const u = db.users.find((x) => x.id === body.userId);
    if (!u) return apiError("NOT_FOUND", "Pengguna tidak ditemukan.", 404);
    u.roleId = body.roleId; saveDb(db);
    await writeAuditLog({ actorId: auth.userId, action: "RBAC_UPDATE_USER", tableName: "users", recordId: u.id, newData: { roleId: body.roleId }, ipAddress: getClientIp(req) });
    return apiSuccess({ id: u.id, roleId: u.roleId });
  } catch (err) { return handleRouteError(err); }
}
