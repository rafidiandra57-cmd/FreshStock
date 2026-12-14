import { NextRequest } from "next/server";
import { z } from "zod";
import { spApproveStockOpname } from "@/lib/local-store";
import { apiSuccess, getClientIp, handleRouteError } from "@/lib/api";
import { requirePermission } from "@/lib/rbac";

export async function POST(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const { auth, errorResponse } = await requirePermission(req, "opname:approve");
    if (errorResponse) return errorResponse;
    const { id } = await context.params;
    const body = z.object({ decision: z.enum(["approved", "rejected"]) }).parse(await req.json());
    return apiSuccess(spApproveStockOpname(id, auth.userId, body.decision, getClientIp(req)));
  } catch (err) { return handleRouteError(err); }
}
