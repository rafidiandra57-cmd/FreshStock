import { NextRequest } from "next/server";
import { z } from "zod";
import { getDb, saveDb } from "@/lib/local-store";
import { apiError, apiSuccess, getClientIp, handleRouteError } from "@/lib/api";
import { requirePermission } from "@/lib/rbac";
import { writeAuditLog } from "@/lib/audit";

const schema = z.object({ categoryId: z.coerce.number().int().positive(), sku: z.string().optional(), name: z.string().min(2), unit: z.enum(["pcs", "box", "kg", "liter", "pallet"]), unitCost: z.coerce.number().min(0), minStockLevel: z.coerce.number().int().min(0).default(10) });

export async function GET(req: NextRequest) {
  try {
    const { errorResponse } = await requirePermission(req, "master:read");
    if (errorResponse) return errorResponse;
    const q = req.nextUrl.searchParams.get("q")?.trim().toLowerCase() || "";
    const db = getDb();
    const list = db.products
      .filter((p) => !p.deletedAt && (!q || p.sku.toLowerCase().includes(q) || p.name.toLowerCase().includes(q)))
      .map((p) => ({ ...p, category: db.product_categories.find((c) => c.id === p.categoryId)!, totalStock: db.inventory_stocks.filter((s) => s.productId === p.id).reduce((a, b) => a + b.quantity, 0) }));
    return apiSuccess(list);
  } catch (err) { return handleRouteError(err); }
}

export async function POST(req: NextRequest) {
  try {
    const { auth, errorResponse } = await requirePermission(req, "master:write");
    if (errorResponse) return errorResponse;
    const body = schema.parse(await req.json());
    const db = getDb();
    const sku = (body.sku?.trim() || `BRG-${Date.now().toString().slice(-6)}`).toUpperCase();
    if (db.products.some((p) => p.sku === sku)) return apiError("DUPLICATE_ENTRY", `SKU ${sku} sudah terdaftar.`, 409);
    const created = { id: crypto.randomUUID(), ...body, sku, deletedAt: null, createdAt: new Date().toISOString() };
    db.products.push(created); saveDb(db);
    await writeAuditLog({ actorId: auth.userId, action: "INSERT", tableName: "products", recordId: created.id, newData: created, ipAddress: getClientIp(req) });
    return apiSuccess(created, null, 201);
  } catch (err) { return handleRouteError(err); }
}

export async function DELETE(req: NextRequest) {
  try {
    const { auth, errorResponse } = await requirePermission(req, "master:write");
    if (errorResponse) return errorResponse;
    const id = req.nextUrl.searchParams.get("id");
    const db = getDb();
    const target = db.products.find((p) => p.id === id);
    if (!target) return apiError("NOT_FOUND", "Produk tidak ditemukan.", 404);
    target.deletedAt = new Date().toISOString(); saveDb(db);
    await writeAuditLog({ actorId: auth.userId, action: "SOFT_DELETE", tableName: "products", recordId: target.id, newData: { deletedAt: target.deletedAt }, ipAddress: getClientIp(req) });
    return apiSuccess({ id: target.id });
  } catch (err) { return handleRouteError(err); }
}
