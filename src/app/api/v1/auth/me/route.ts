import { NextRequest } from "next/server";
import { getDb } from "@/lib/local-store";
import { apiSuccess, handleRouteError } from "@/lib/api";
import { requireAuth } from "@/lib/rbac";

export async function GET(req: NextRequest) {
  try {
    const { auth, errorResponse } = await requireAuth(req);
    if (errorResponse) return errorResponse;
    const u = getDb().users.find((x) => x.id === auth.userId);
    return apiSuccess({ id: auth.userId, name: u?.name ?? auth.name, email: u?.email ?? auth.email, mfaEnabled: u?.mfaEnabled ?? false, roleCode: auth.roleCode, roleName: auth.roleName, permissions: auth.permissions });
  } catch (err) { return handleRouteError(err); }
}
