import { NextRequest } from "next/server";
import { getDb } from "@/lib/local-store";
import { apiSuccess, handleRouteError } from "@/lib/api";
import { requireAuth } from "@/lib/rbac";
import { verifyAuditHashChain } from "@/lib/audit";

export async function GET(req: NextRequest) {
  try {
    const { errorResponse } = await requireAuth(req);
    if (errorResponse) return errorResponse;
    const db = getDb();
    const chain = await verifyAuditHashChain();
    const activeProds = db.products.filter((p) => !p.deletedAt);
    const activeWh = db.warehouses.filter((w) => w.isActive);
    const now = Date.now();
    let totalValuation = 0, totalUnits = 0, nearExpiryCount = 0;
    const criticalItems: { sku: string; productName: string; warehouseCode: string; quantity: number; minStockLevel: number }[] = [];

    for (const s of db.inventory_stocks) {
      const p = activeProds.find((x) => x.id === s.productId);
      const w = activeWh.find((x) => x.id === s.warehouseId);
      if (!p || !w) continue;
      totalUnits += s.quantity;
      totalValuation += s.quantity * p.unitCost;
      if (s.quantity <= p.minStockLevel) criticalItems.push({ sku: p.sku, productName: p.name, warehouseCode: w.code, quantity: s.quantity, minStockLevel: p.minStockLevel });
      if (s.expiredAt && new Date(s.expiredAt).getTime() - now <= 30 * 86400000) nearExpiryCount++;
    }

    return apiSuccess({
      kpis: {
        totalProducts: activeProds.length, totalWarehouses: activeWh.length, totalUnits, totalValuation,
        criticalStockCount: criticalItems.length, nearExpiryCount,
        pendingApprovalsCount: db.stock_movements.filter((m) => m.status === "pending").length + db.stock_opnames.filter((o) => o.status === "submitted").length,
        openPOs: db.purchase_orders.filter((po) => po.status !== "received").length,
        auditChainValid: chain.valid, auditTotalLogs: chain.totalChecked,
      },
      criticalItems: criticalItems.slice(0, 6),
      recentMovements: [...db.stock_movements].reverse().slice(0, 8).map((m) => ({
        ...m, product: db.products.find((p) => p.id === m.productId) || { sku: "-", name: "-", unit: "" },
        requestedBy: { name: db.users.find((u) => u.id === m.requestedById)?.name || "-" },
      })),
    });
  } catch (err) { return handleRouteError(err); }
}
