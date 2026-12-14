import { NextRequest } from "next/server";
import { getDb } from "@/lib/local-store";
import { apiSuccess, getClientIp, handleRouteError } from "@/lib/api";
import { requirePermission } from "@/lib/rbac";
import { generateRestockForecast, StockSnapshotInput } from "@/lib/ai";
import { writeAuditLog } from "@/lib/audit";

export async function POST(req: NextRequest) {
  try {
    const { auth, errorResponse } = await requirePermission(req, "ai:forecast");
    if (errorResponse) return errorResponse;
    const db = getDb();
    const now = Date.now();
    const snapshot: StockSnapshotInput[] = db.inventory_stocks.map((s) => {
      const wh = db.warehouses.find((w) => w.id === s.warehouseId);
      const prod = db.products.find((p) => p.id === s.productId && !p.deletedAt);
      if (!wh || !prod) return null;
      return { sku: prod.sku, productName: prod.name, warehouseCode: wh.code, warehouseName: wh.name, batchNumber: s.batchNumber, currentStock: s.quantity, minStockLevel: prod.minStockLevel, avgDailyOutflow: 1.5, leadTimeDays: 4, daysToExpire: s.expiredAt ? Math.ceil((new Date(s.expiredAt).getTime() - now) / 86400000) : null };
    }).filter((x): x is StockSnapshotInput => x !== null);
    const forecast = await generateRestockForecast(snapshot);
    await writeAuditLog({ actorId: auth.userId, action: "AI_FORECAST", tableName: "inventory_stocks", recordId: "restock-advisor", newData: { provider: forecast.provider }, ipAddress: getClientIp(req) });
    return apiSuccess(forecast);
  } catch (err) { return handleRouteError(err); }
}
