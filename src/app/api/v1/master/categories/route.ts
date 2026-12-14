import { NextRequest } from "next/server";
import { z } from "zod";
import { getDb, saveDb } from "@/lib/local-store";
import { apiError, apiSuccess, getClientIp, handleRouteError } from "@/lib/api";
import { requirePermission } from "@/lib/rbac";
import { writeAuditLog } from "@/lib/audit";

const schema = z.object({ slug: z.string().min(2), name: z.string().min(2) });

export async function GET(req: NextRequest) {
  try {
    const { errorResponse } = await requirePermission(req, "master:read");
    if (errorResponse) return errorResponse;
    return apiSuccess(getDb().product_categories);
  } catch (err) { return handleRouteError(err); }
}

export async function POST(req: NextRequest) {
  try {
    const { auth, errorResponse } = await requirePermission(req, "master:write");
    if (errorResponse) return errorResponse;
    const body = schema.parse(await req.json());
    const db = getDb();
    if (db.product_categories.some((c) => c.slug === body.slug)) return apiError("DUPLICATE_ENTRY", "Slug sudah ada.", 409);
    db.seq.product_categories += 1;
    const created = { id: db.seq.product_categories, slug: body.slug, name: body.name, isActive: true, createdAt: new Date().toISOString() };
    db.product_categories.push(created); saveDb(db);
    await writeAuditLog({ actorId: auth.userId, action: "INSERT", tableName: "product_categories", recordId: String(created.id), newData: created, ipAddress: getClientIp(req) });
    return apiSuccess(created, null, 201);
  } catch (err) { return handleRouteError(err); }
}
