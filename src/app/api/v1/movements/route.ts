import { NextRequest } from "next/server";
import { z } from "zod";
import { getDb, saveDb } from "@/lib/local-store";
import { apiError, apiSuccess, getClientIp, handleRouteError } from "@/lib/api";
import { requirePermission } from "@/lib/rbac";
import { writeAuditLog } from "@/lib/audit";

const schema = z.object({ movementType: z.enum(["inbound", "outbound", "transfer"]), productId: z.string().uuid(), sourceWarehouseId: z.coerce.number().int().positive().optional().nullable(), targetWarehouseId: z.coerce.number().int().positive().optional().nullable(), batchNumber: z.string().min(2), quantity: z.coerce.number().int().positive(), notes: z.string().optional().nullable() });

export async function GET(req: NextRequest) {
  try {
    const { errorResponse } = await requirePermission(req, "movement:read");
    if (errorResponse) return errorResponse;
    const status = req.nextUrl.searchParams.get("status");
    const db = getDb();
    const items = [...db.stock_movements].filter((m) => !status || m.status === status).reverse().map((m) => ({
      ...m, product: db.products.find((p) => p.id === m.productId),
      sourceWarehouse: db.warehouses.find((w) => w.id === m.sourceWarehouseId) || null,
      targetWarehouse: db.warehouses.find((w) => w.id === m.targetWarehouseId) || null,
      requestedBy: { id: m.requestedById, name: db.users.find((u) => u.id === m.requestedById)?.name || "-" },
      approvedBy: m.approvedById ? { id: m.approvedById, name: db.users.find((u) => u.id === m.approvedById)?.name || "-" } : null,
    }));
    return apiSuccess(items);
  } catch (err) { return handleRouteError(err); }
}

export async function POST(req: NextRequest) {
  try {
    const { auth, errorResponse } = await requirePermission(req, "movement:create");
    if (errorResponse) return errorResponse;
    const body = schema.parse(await req.json());
    const db = getDb();
    if (body.movementType === "transfer" && body.sourceWarehouseId === body.targetWarehouseId) return apiError("SAME_WAREHOUSE", "Gudang asal dan tujuan tidak boleh sama.", 400);
    const created = { id: crypto.randomUUID(), referenceNo: `${body.movementType === "transfer" ? "TRF" : "OUT"}-202612-${Math.floor(1000 + Math.random() * 8999)}`, ...body, sourceWarehouseId: body.sourceWarehouseId ?? null, targetWarehouseId: body.targetWarehouseId ?? null, requestedById: auth.userId, approvedById: null, status: "pending" as const, notes: body.notes ?? null, createdAt: new Date().toISOString(), decidedAt: null };
    db.stock_movements.push(created); saveDb(db);
    await writeAuditLog({ actorId: auth.userId, action: "INSERT", tableName: "stock_movements", recordId: created.id, newData: created, ipAddress: getClientIp(req) });
    return apiSuccess(created, null, 201);
  } catch (err) { return handleRouteError(err); }
}
