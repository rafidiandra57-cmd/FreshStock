import { NextRequest } from "next/server";
import { z } from "zod";
import { getDb, saveDb } from "@/lib/local-store";
import { apiError, apiSuccess, getClientIp, handleRouteError } from "@/lib/api";
import { requirePermission } from "@/lib/rbac";
import { writeAuditLog } from "@/lib/audit";

const schema = z.object({ batchNumber: z.string().min(2), rackLocation: z.string().default("RCV-01"), expiredAt: z.string().optional().nullable() });

export async function POST(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const { auth, errorResponse } = await requirePermission(req, "po:receive");
    if (errorResponse) return errorResponse;
    const { id } = await context.params;
    const body = schema.parse(await req.json());
    const db = getDb();
    const po = db.purchase_orders.find((o) => o.id === id);
    if (!po) return apiError("NOT_FOUND", "PO tidak ditemukan.", 404);
    const now = new Date().toISOString();
    po.itemsJson.forEach((item, idx) => {
      const qty = item.qtyOrdered - item.qtyReceived;
      if (qty <= 0) return;
      const ex = db.inventory_stocks.find((s) => s.warehouseId === po.warehouseId && s.productId === item.productId && s.batchNumber === body.batchNumber);
      if (ex) { ex.quantity += qty; ex.updatedAt = now; }
      else db.inventory_stocks.push({ id: crypto.randomUUID(), warehouseId: po.warehouseId, productId: item.productId, batchNumber: body.batchNumber, rackLocation: body.rackLocation, quantity: qty, expiredAt: body.expiredAt || null, updatedAt: now });
      db.stock_movements.push({ id: crypto.randomUUID(), referenceNo: `INB-${po.poNumber}-${idx + 1}`, movementType: "inbound", productId: item.productId, sourceWarehouseId: null, targetWarehouseId: po.warehouseId, batchNumber: body.batchNumber, quantity: qty, requestedById: auth.userId, approvedById: auth.userId, status: "approved", notes: `Penerimaan ${po.poNumber}`, createdAt: now, decidedAt: now });
      item.qtyReceived = item.qtyOrdered;
    });
    po.status = "received"; saveDb(db);
    await writeAuditLog({ actorId: auth.userId, action: "RECEIVE_PO", tableName: "purchase_orders", recordId: po.id, newData: { poNumber: po.poNumber }, ipAddress: getClientIp(req) });
    return apiSuccess(po);
  } catch (err) { return handleRouteError(err); }
}
