import { NextRequest } from "next/server";
import { apiSuccess, handleRouteError } from "@/lib/api";
import { requirePermission } from "@/lib/rbac";
import { verifyAuditHashChain } from "@/lib/audit";

export async function GET(req: NextRequest) {
  try {
    const { errorResponse } = await requirePermission(req, "audit:read");
    if (errorResponse) return errorResponse;
    return apiSuccess(await verifyAuditHashChain());
  } catch (err) { return handleRouteError(err); }
}
