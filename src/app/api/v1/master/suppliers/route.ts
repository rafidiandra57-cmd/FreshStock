import { NextRequest } from "next/server";
import { z } from "zod";
import { getDb, saveDb } from "@/lib/local-store";
import { apiError, apiSuccess, getClientIp, handleRouteError } from "@/lib/api";
import { requirePermission } from "@/lib/rbac";
import { writeAuditLog } from "@/lib/audit";

const schema = z.object({ code: z.string().optional(), name: z.string().min(2), contactName: z.string().optional().nullable(), email: z.string().optional().nullable(), phone: z.string().optional().nullable(), leadTimeDays: z.coerce.number().int().min(0).default(3) });

export async function GET(req: NextRequest) {
  try {
    const { errorResponse } = await requirePermission(req, "master:read");
    if (errorResponse) return errorResponse;
    return apiSuccess(getDb().suppliers);
  } catch (err) { return handleRouteError(err); }
}

export async function POST(req: NextRequest) {
  try {
    const { auth, errorResponse } = await requirePermission(req, "master:write");
    if (errorResponse) return errorResponse;
    const body = schema.parse(await req.json());
    const db = getDb();
    const code = (body.code?.trim() || `SUP-${db.seq.suppliers + 1}`).toUpperCase();
    if (db.suppliers.some((s) => s.code === code)) return apiError("DUPLICATE_ENTRY", `Supplier ${code} sudah ada.`, 409);
    db.seq.suppliers += 1;
    const created = { id: db.seq.suppliers, code, name: body.name, contactName: body.contactName || null, email: body.email || null, phone: body.phone || null, leadTimeDays: body.leadTimeDays, isActive: true, createdAt: new Date().toISOString() };
    db.suppliers.push(created); saveDb(db);
    await writeAuditLog({ actorId: auth.userId, action: "INSERT", tableName: "suppliers", recordId: String(created.id), newData: created, ipAddress: getClientIp(req) });
    return apiSuccess(created, null, 201);
  } catch (err) { return handleRouteError(err); }
}
