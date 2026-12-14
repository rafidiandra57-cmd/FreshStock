import { NextRequest } from "next/server";
import { z } from "zod";
import { getDb, saveDb } from "@/lib/local-store";
import { apiError, apiSuccess, getClientIp, handleRouteError } from "@/lib/api";
import { requirePermission } from "@/lib/rbac";
import { writeAuditLog } from "@/lib/audit";

const schema = z.object({ code: z.string().optional(), name: z.string().min(2), city: z.string().min(2), address: z.string().min(3), capacityUnits: z.coerce.number().int().positive() });

export async function GET(req: NextRequest) {
  try {
    const { errorResponse } = await requirePermission(req, "master:read");
    if (errorResponse) return errorResponse;
    return apiSuccess(getDb().warehouses);
  } catch (err) { return handleRouteError(err); }
}

export async function POST(req: NextRequest) {
  try {
    const { auth, errorResponse } = await requirePermission(req, "master:write");
    if (errorResponse) return errorResponse;
    const body = schema.parse(await req.json());
    const db = getDb();
    const code = (body.code?.trim() || `GDG-${db.seq.warehouses + 1}`).toUpperCase();
    if (db.warehouses.some((w) => w.code === code)) return apiError("DUPLICATE_ENTRY", `Gudang ${code} sudah ada.`, 409);
    db.seq.warehouses += 1;
    const created = { id: db.seq.warehouses, ...body, code, isActive: true, createdAt: new Date().toISOString() };
    db.warehouses.push(created); saveDb(db);
    await writeAuditLog({ actorId: auth.userId, action: "INSERT", tableName: "warehouses", recordId: String(created.id), newData: created, ipAddress: getClientIp(req) });
    return apiSuccess(created, null, 201);
  } catch (err) { return handleRouteError(err); }
}
