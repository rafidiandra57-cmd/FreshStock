import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/local-store";
import { apiSuccess, getClientIp, handleRouteError } from "@/lib/api";
import { requirePermission } from "@/lib/rbac";
import { writeAuditLog } from "@/lib/audit";

export async function GET(req: NextRequest) {
  try {
    const { auth, errorResponse } = await requirePermission(req, "report:read");
    if (errorResponse) return errorResponse;
    const format = req.nextUrl.searchParams.get("format") || "json";
    const db = getDb();

    const warehouseValuations = db.warehouses.filter((w) => w.isActive).map((wh) => {
      const whStocks = db.inventory_stocks.filter((s) => s.warehouseId === wh.id);
      const totalUnits = whStocks.reduce((a, s) => a + s.quantity, 0);
      const totalValue = whStocks.reduce((a, s) => a + s.quantity * (db.products.find((p) => p.id === s.productId)?.unitCost ?? 0), 0);
      return { warehouseId: wh.id, code: wh.code, name: wh.name, city: wh.city, capacityUnits: wh.capacityUnits, totalUnits, utilizationPct: Number(((totalUnits / wh.capacityUnits) * 100).toFixed(1)), totalValue };
    });

    const stockCard = [...db.stock_movements].reverse().map((m) => {
      const p = db.products.find((x) => x.id === m.productId);
      return {
        date: m.createdAt, referenceNo: m.referenceNo, type: m.movementType, sku: p?.sku ?? "-", productName: p?.name ?? "-", unit: p?.unit ?? "",
        batchNumber: m.batchNumber, quantity: m.quantity,
        sourceWarehouse: db.warehouses.find((w) => w.id === m.sourceWarehouseId)?.code ?? "-",
        targetWarehouse: db.warehouses.find((w) => w.id === m.targetWarehouseId)?.code ?? "-",
        requestedBy: db.users.find((u) => u.id === m.requestedById)?.name ?? "-",
        approvedBy: db.users.find((u) => u.id === m.approvedById)?.name ?? "-",
        status: m.status,
      };
    });

    if (format === "csv") {
      await writeAuditLog({ actorId: auth.userId, action: "EXPORT", tableName: "vw_stock_card", recordId: "csv-export", newData: { rows: stockCard.length }, ipAddress: getClientIp(req) });
      const csv = ["Tanggal,Referensi,Tipe,SKU,Batch,Qty,Status", ...stockCard.map((r) => `${r.date},${r.referenceNo},${r.type},${r.sku},${r.batchNumber},${r.quantity},${r.status}`)].join("\n");
      return new NextResponse(csv, { status: 200, headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="smartstock-kartu-stok.csv"' } });
    }
    return apiSuccess({ generatedAt: new Date().toISOString(), warehouseValuations, totalValuation: warehouseValuations.reduce((s, w) => s + w.totalValue, 0), stockCard });
  } catch (err) { return handleRouteError(err); }
}
