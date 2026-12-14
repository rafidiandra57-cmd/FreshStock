import { NextRequest } from "next/server";
import { z } from "zod";
import { getDb, saveDb } from "@/lib/local-store";
import { apiSuccess, getClientIp, handleRouteError } from "@/lib/api";
import { requirePermission } from "@/lib/rbac";
import { writeAuditLog } from "@/lib/audit";

const schema = z.object({ warehouseId: z.coerce.number().int().positive(), productId: z.string().uuid(), batchNumber: z.string().min(2), physicalQty: z.coerce.number().int().min(0), reason: z.string().optional().nullable() });

export async function GET(req: NextRequest) {
  try {
    const { errorResponse } = await requirePermission(req, "opname:read");
    if (errorResponse) return errorResponse;
    const status = req.nextUrl.searchParams.get("status");
    const db = getDb();
    return apiSuccess([...db.stock_opnames].filter((o) => !status || o.status === status).reverse().map((o) => ({
      ...o, warehouse: db.warehouses.find((w) => w.id === o.warehouseId), product: db.products.find((p) => p.id === o.productId),
      countedBy: { id: o.countedById, name: db.users.find((u) => u.id === o.countedById)?.name || "-" },
      approvedBy: o.approvedById ? { id: o.approvedById, name: db.users.find((u) => u.id === o.approvedById)?.name || "-" } : null,
    })));
  } catch (err) { return handleRouteError(err); }
}

export async function POST(req: NextRequest) {
  try {
    const { auth, errorResponse } = await requirePermission(req, "opname:create");
    if (errorResponse) return errorResponse;
    const body = schema.parse(await req.json());
    const db = getDb();
    const st = db.inventory_stocks.find((s) => s.warehouseId === body.warehouseId && s.productId === body.productId && s.batchNumber === body.batchNumber);
    const systemQty = st?.quantity ?? 0;
    const created = { id: crypto.randomUUID(), ...body, systemQty, varianceQty: body.physicalQty - systemQty, countedById: auth.userId, approvedById: null, status: "submitted" as const, reason: body.reason ?? null, countedAt: new Date().toISOString(), decidedAt: null };
    db.stock_opnames.push(created); saveDb(db);
    await writeAuditLog({ actorId: auth.userId, action: "INSERT", tableName: "stock_opnames", recordId: created.id, newData: created, ipAddress: getClientIp(req) });
    return apiSuccess(created, null, 201);
  } catch (err) { return handleRouteError(err); }
}
