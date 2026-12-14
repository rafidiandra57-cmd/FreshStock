import { NextRequest } from "next/server";
import { z } from "zod";
import { getDb, saveDb } from "@/lib/local-store";
import { apiSuccess, getClientIp, handleRouteError } from "@/lib/api";
import { requirePermission } from "@/lib/rbac";
import { writeAuditLog } from "@/lib/audit";

const schema = z.object({ supplierId: z.coerce.number().int().positive(), warehouseId: z.coerce.number().int().positive(), expectedDate: z.string().optional().nullable(), items: z.array(z.object({ productId: z.string().uuid(), qtyOrdered: z.coerce.number().int().positive() })).min(1) });

export async function GET(req: NextRequest) {
  try {
    const { errorResponse } = await requirePermission(req, "po:read");
    if (errorResponse) return errorResponse;
    const db = getDb();
    return apiSuccess([...db.purchase_orders].reverse().map((po) => ({ ...po, supplier: db.suppliers.find((s) => s.id === po.supplierId), warehouse: db.warehouses.find((w) => w.id === po.warehouseId) })));
  } catch (err) { return handleRouteError(err); }
}

export async function POST(req: NextRequest) {
  try {
    const { auth, errorResponse } = await requirePermission(req, "po:create");
    if (errorResponse) return errorResponse;
    const body = schema.parse(await req.json());
    const db = getDb();
    const itemsJson = body.items.map((it) => {
      const p = db.products.find((x) => x.id === it.productId)!;
      return { productId: p.id, sku: p.sku, productName: p.name, qtyOrdered: it.qtyOrdered, qtyReceived: 0, unitCost: p.unitCost };
    });
    const totalAmount = itemsJson.reduce((s, i) => s + i.qtyOrdered * i.unitCost, 0);
    const created = { id: crypto.randomUUID(), poNumber: `PO-202612-${Math.floor(1000 + Math.random() * 8999)}`, supplierId: body.supplierId, warehouseId: body.warehouseId, createdById: auth.userId, approvedById: auth.userId, itemsJson, totalAmount, status: "approved", expectedDate: body.expectedDate || null, createdAt: new Date().toISOString() };
    db.purchase_orders.push(created); saveDb(db);
    await writeAuditLog({ actorId: auth.userId, action: "INSERT", tableName: "purchase_orders", recordId: created.id, newData: created, ipAddress: getClientIp(req) });
    return apiSuccess(created, null, 201);
  } catch (err) { return handleRouteError(err); }
}
