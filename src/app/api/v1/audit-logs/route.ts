import { NextRequest } from "next/server";
import { getDb } from "@/lib/local-store";
import { apiSuccess, handleRouteError } from "@/lib/api";
import { requirePermission } from "@/lib/rbac";

export async function GET(req: NextRequest) {
  try {
    const { errorResponse } = await requirePermission(req, "audit:read");
    if (errorResponse) return errorResponse;
    const db = getDb();
    const list = [...db.audit_logs].reverse().slice(0, 50).map((l) => ({ ...l, id: String(l.id), actor: db.users.find((u) => u.id === l.actorId) || null }));
    return apiSuccess(list);
  } catch (err) { return handleRouteError(err); }
}
