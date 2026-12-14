import { NextRequest } from "next/server";
import { getDb } from "@/lib/local-store";
import { apiSuccess, handleRouteError } from "@/lib/api";
import { requirePermission } from "@/lib/rbac";

export async function GET(req: NextRequest) {
  try {
    const { errorResponse } = await requirePermission(req, "inventory:read");
    if (errorResponse) return errorResponse;
    const q = req.nextUrl.searchParams.get("q")?.trim().toLowerCase() || "";
    const filter = req.nextUrl.searchParams.get("filter") || "all";
    const db = getDb();
    const now = Date.now();
    const rows = db.inventory_stocks.map((s) => {
      const warehouse = db.warehouses.find((w) => w.id === s.warehouseId)!;
      const product = db.products.find((p) => p.id === s.productId)!;
      if (!product || product.deletedAt) return null;
      if (q && !product.sku.toLowerCase().includes(q) && !product.name.toLowerCase().includes(q)) return null;
      const daysToExpire = s.expiredAt ? Math.ceil((new Date(s.expiredAt).getTime() - now) / 86400000) : null;
      const isCritical = s.quantity <= product.minStockLevel;
      const isNearExpiry = daysToExpire !== null && daysToExpire <= 30;
      return { ...s, daysToExpire, isCritical, isNearExpiry, valuation: s.quantity * product.unitCost, warehouse, product };
    }).filter((x): x is NonNullable<typeof x> => x !== null).filter((i) => filter === "critical" ? i.isCritical : filter === "expiring" ? i.isNearExpiry : true);

    return apiSuccess(rows, { total: rows.length, totalValuation: rows.reduce((a, b) => a + b.valuation, 0), criticalCount: rows.filter((i) => i.isCritical).length, expiringCount: rows.filter((i) => i.isNearExpiry).length });
  } catch (err) { return handleRouteError(err); }
}
