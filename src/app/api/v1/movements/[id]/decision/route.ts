import { NextRequest } from "next/server";
import { z } from "zod";
import { spApproveStockMovement } from "@/lib/local-store";
import { apiSuccess, getClientIp, handleRouteError } from "@/lib/api";
import { requirePermission } from "@/lib/rbac";

export async function POST(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const { auth, errorResponse } = await requirePermission(req, "movement:approve");
    if (errorResponse) return errorResponse;
    const { id } = await context.params;
    const body = z.object({ decision: z.enum(["approved", "rejected"]), notes: z.string().optional().nullable() }).parse(await req.json());
    return apiSuccess(spApproveStockMovement(id, auth.userId, body.decision, body.notes ?? null, getClientIp(req)));
  } catch (err) { return handleRouteError(err); }
}
