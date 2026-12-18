import fs from "fs";
import path from "path";
import crypto from "crypto";
import bcrypt from "bcryptjs";

export interface DbRole { id: number; code: string; name: string; description: string | null; createdAt: string; }
export interface DbPermission { id: number; code: string; module: string; description: string | null; }
export interface DbRolePermission { roleId: number; permissionId: number; }
export interface DbUser {
  id: string; roleId: number; name: string; email: string; passwordHash: string;
  mfaEnabled: boolean; mfaSecretEnc: string | null; failedLoginAttempts: number;
  lockedUntil: string | null; isActive: boolean; deletedAt: string | null;
  createdAt: string; updatedAt: string;
}
export interface DbUserSession {
  id: string; userId: string; refreshTokenHash: string; ipAddress: string | null;
  userAgent: string | null; expiresAt: string; revokedAt: string | null; createdAt: string;
}
export interface DbWarehouse { id: number; code: string; name: string; city: string; address: string; capacityUnits: number; isActive: boolean; createdAt: string; }
export interface DbSupplier { id: number; code: string; name: string; contactName: string | null; email: string | null; phone: string | null; leadTimeDays: number; isActive: boolean; createdAt: string; }
export interface DbProductCategory { id: number; slug: string; name: string; isActive: boolean; createdAt: string; }
export interface DbProduct { id: string; categoryId: number; sku: string; name: string; unit: string; unitCost: number; minStockLevel: number; deletedAt: string | null; createdAt: string; }
export interface DbInventoryStock { id: string; warehouseId: number; productId: string; batchNumber: string; rackLocation: string; quantity: number; expiredAt: string | null; updatedAt: string; }
export interface DbPoItem { productId: string; sku: string; productName: string; qtyOrdered: number; qtyReceived: number; unitCost: number; }
export interface DbPurchaseOrder { id: string; poNumber: string; supplierId: number; warehouseId: number; createdById: string; approvedById: string | null; itemsJson: DbPoItem[]; totalAmount: number; status: string; expectedDate: string | null; createdAt: string; }
export interface DbStockMovement {
  id: string; referenceNo: string; movementType: "inbound" | "outbound" | "transfer";
  productId: string; sourceWarehouseId: number | null; targetWarehouseId: number | null;
  batchNumber: string; quantity: number; requestedById: string; approvedById: string | null;
  status: "pending" | "approved" | "rejected" | "cancelled"; notes: string | null;
  createdAt: string; decidedAt: string | null;
}
export interface DbStockOpname {
  id: string; warehouseId: number; productId: string; batchNumber: string;
  systemQty: number; physicalQty: number; varianceQty: number; countedById: string;
  approvedById: string | null; status: "submitted" | "approved" | "rejected";
  reason: string | null; countedAt: string; decidedAt: string | null;
}
export interface DbAuditLog {
  id: number; actorId: string | null; action: string; tableName: string; recordId: string;
  oldData: unknown | null; newData: unknown | null; ipAddress: string | null;
  prevHash: string; rowHash: string; createdAt: string;
}
export interface LocalDatabase {
  seq: { roles: number; permissions: number; warehouses: number; suppliers: number; product_categories: number; audit_logs: number };
  roles: DbRole[]; permissions: DbPermission[]; role_permissions: DbRolePermission[];
  users: DbUser[]; user_sessions: DbUserSession[]; warehouses: DbWarehouse[];
  suppliers: DbSupplier[]; product_categories: DbProductCategory[]; products: DbProduct[];
  inventory_stocks: DbInventoryStock[]; purchase_orders: DbPurchaseOrder[];
  stock_movements: DbStockMovement[]; stock_opnames: DbStockOpname[]; audit_logs: DbAuditLog[];
}

const DB_DIR = process.env.VERCEL ? "/tmp/freshstock-data" : path.join(process.cwd(), "data");
const DB_FILE = path.join(DB_DIR, "smartstock-local-db.json");
const globalStore = globalThis as unknown as { __wmsDb?: LocalDatabase };

export function computeAuditHash(
  prevHash: string, actorId: string | null, action: string, tableName: string,
  recordId: string, oldData: unknown | null, newData: unknown | null
): string {
  const payload = [
    prevHash, actorId ?? "SYSTEM", action, tableName, recordId,
    oldData !== null && oldData !== undefined ? JSON.stringify(oldData) : "null",
    newData !== null && newData !== undefined ? JSON.stringify(newData) : "null",
  ].join("|");
  return crypto.createHash("sha256").update(payload).digest("hex");
}

function appendAuditInternal(
  db: LocalDatabase,
  entry: { actorId: string | null; action: string; tableName: string; recordId: string; oldData?: unknown; newData?: unknown; ipAddress?: string | null }
): DbAuditLog {
  const last = db.audit_logs[db.audit_logs.length - 1];
  const prevHash = last ? last.rowHash : "0".repeat(64);
  const oldData = entry.oldData ?? null;
  const newData = entry.newData ?? null;
  const rowHash = computeAuditHash(prevHash, entry.actorId, entry.action, entry.tableName, entry.recordId, oldData, newData);
  db.seq.audit_logs += 1;
  const log: DbAuditLog = {
    id: db.seq.audit_logs, actorId: entry.actorId, action: entry.action, tableName: entry.tableName,
    recordId: entry.recordId, oldData, newData, ipAddress: entry.ipAddress ?? "127.0.0.1",
    prevHash, rowHash, createdAt: new Date().toISOString(),
  };
  db.audit_logs.push(log);
  return log;
}

function createSeedDatabase(): LocalDatabase {
  const now = new Date().toISOString();
  const in18Days = new Date(Date.now() + 18 * 86400000).toISOString().slice(0, 10);
  const in180Days = new Date(Date.now() + 180 * 86400000).toISOString().slice(0, 10);
  const in5Days = new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10);
  const twoDaysAgo = new Date(Date.now() - 2 * 86400000).toISOString();

  const roles: DbRole[] = [
    { id: 1, code: "warehouse_staff", name: "Staf Gudang", description: "Inbound, ajukan outbound/transfer & stock opname.", createdAt: now },
    { id: 2, code: "warehouse_supervisor", name: "Supervisor Gudang", description: "Persetujuan mutasi & opname.", createdAt: now },
    { id: 3, code: "procurement", name: "Bagian Pembelian", description: "Purchase Order & AI Restock.", createdAt: now },
    { id: 4, code: "admin", name: "Administrator", description: "Master Data, RBAC & Operasional.", createdAt: now },
    { id: 5, code: "auditor", name: "Auditor", description: "Read-only kartu stok & verifikasi audit.", createdAt: now },
  ];

  const permissions: DbPermission[] = [
    { id: 1, code: "dashboard:read", module: "auth", description: "Dashboard KPI" },
    { id: 2, code: "master:read", module: "master", description: "Lihat data induk" },
    { id: 3, code: "master:write", module: "master", description: "CRUD data induk" },
    { id: 4, code: "inventory:read", module: "inventory", description: "Monitoring stok" },
    { id: 5, code: "po:read", module: "inbound", description: "Lihat PO" },
    { id: 6, code: "po:create", module: "inbound", description: "Buat PO" },
    { id: 7, code: "po:receive", module: "inbound", description: "Terima barang PO" },
    { id: 8, code: "movement:read", module: "outbound", description: "Lihat mutasi" },
    { id: 9, code: "movement:create", module: "outbound", description: "Ajukan mutasi" },
    { id: 10, code: "movement:approve", module: "outbound", description: "Approve mutasi" },
    { id: 11, code: "opname:read", module: "opname", description: "Lihat opname" },
    { id: 12, code: "opname:create", module: "opname", description: "Input opname" },
    { id: 13, code: "opname:approve", module: "opname", description: "Approve opname" },
    { id: 14, code: "report:read", module: "report", description: "Laporan & ekspor" },
    { id: 15, code: "ai:forecast", module: "report", description: "AI Restock" },
    { id: 16, code: "audit:read", module: "audit", description: "Audit logs" },
    { id: 17, code: "rbac:manage", module: "ops", description: "Kelola RBAC" },
    { id: 18, code: "ops:backup", module: "ops", description: "Backup ops" },
  ];

  const permIdByCode = new Map(permissions.map((p) => [p.code, p.id]));
  const rolePermMap: Record<number, string[]> = {
    1: ["dashboard:read", "master:read", "inventory:read", "po:read", "po:receive", "movement:read", "movement:create", "opname:read", "opname:create"],
    2: ["dashboard:read", "master:read", "master:write", "inventory:read", "po:read", "movement:read", "movement:create", "movement:approve", "opname:read", "opname:approve", "report:read"],
    3: ["dashboard:read", "master:read", "master:write", "inventory:read", "po:read", "po:create", "report:read", "ai:forecast"],
    4: permissions.map((p) => p.code),
    5: ["dashboard:read", "master:read", "inventory:read", "po:read", "movement:read", "opname:read", "report:read", "audit:read"],
  };

  const role_permissions: DbRolePermission[] = [];
  for (const [roleIdStr, codes] of Object.entries(rolePermMap)) {
    for (const c of codes) {
      const pid = permIdByCode.get(c);
      if (pid) role_permissions.push({ roleId: Number(roleIdStr), permissionId: pid });
    }
  }

  const passwordHash = bcrypt.hashSync("Wms@2026!", 10);
  const uidAdmin = "11111111-1111-4111-8111-111111111111";
  const uidSup = "22222222-2222-4222-8222-222222222222";
  const uidStaff = "33333333-3333-4333-8333-333333333333";
  const uidProc = "44444444-4444-4444-8444-444444444444";
  const uidAudit = "55555555-5555-4555-8555-555555555555";

  const users: DbUser[] = [
    { id: uidAdmin, roleId: 4, name: "Andi Pratama (Admin)", email: "admin@freshstock.id", passwordHash, mfaEnabled: false, mfaSecretEnc: null, failedLoginAttempts: 0, lockedUntil: null, isActive: true, deletedAt: null, createdAt: now, updatedAt: now },
    { id: uidSup, roleId: 2, name: "Budi Santoso (Supervisor)", email: "supervisor@freshstock.id", passwordHash, mfaEnabled: false, mfaSecretEnc: null, failedLoginAttempts: 0, lockedUntil: null, isActive: true, deletedAt: null, createdAt: now, updatedAt: now },
    { id: uidStaff, roleId: 1, name: "Citra Lestari (Staf Gudang)", email: "staff@freshstock.id", passwordHash, mfaEnabled: false, mfaSecretEnc: null, failedLoginAttempts: 0, lockedUntil: null, isActive: true, deletedAt: null, createdAt: now, updatedAt: now },
    { id: uidProc, roleId: 3, name: "Dedi Kurniawan (Pembelian)", email: "procurement@freshstock.id", passwordHash, mfaEnabled: false, mfaSecretEnc: null, failedLoginAttempts: 0, lockedUntil: null, isActive: true, deletedAt: null, createdAt: now, updatedAt: now },
    { id: uidAudit, roleId: 5, name: "Eka Wijaya (Auditor)", email: "auditor@freshstock.id", passwordHash, mfaEnabled: false, mfaSecretEnc: null, failedLoginAttempts: 0, lockedUntil: null, isActive: true, deletedAt: null, createdAt: now, updatedAt: now },
  ];

  const warehouses: DbWarehouse[] = [
    { id: 1, code: "GDG-KERING-01", name: "Gudang Kering (Dry Storage)", city: "Bandar Lampung", address: "Jl. Soekarno Hatta Km. 10, Rajabasa", capacityUnits: 15000, isActive: true, createdAt: now },
    { id: 2, code: "GDG-DINGIN-02", name: "Gudang Dingin & Chiller (Cold Storage)", city: "Bandar Lampung", address: "Jl. Bypass Soekarno Hatta Blok B-4", capacityUnits: 8000, isActive: true, createdAt: now },
  ];

  const suppliers: DbSupplier[] = [
    { id: 1, code: "SUP-PANGAN-01", name: "PT Pangan Nusantara Sejahtera", contactName: "Hendra Gunawan", email: "order@pangannusantara.co.id", phone: "+62-721-5550192", leadTimeDays: 3, isActive: true, createdAt: now },
    { id: 2, code: "SUP-SEGAR-02", name: "CV Segar Jaya Cold-Chain", contactName: "Rina Marlina", email: "sales@segarjaya.id", phone: "+62-721-778899", leadTimeDays: 2, isActive: true, createdAt: now },
  ];

  const product_categories: DbProductCategory[] = [
    { id: 1, slug: "bahan-pokok", name: "Bahan Pokok", isActive: true, createdAt: now },
    { id: 2, slug: "susu-minuman", name: "Produk Susu & Minuman", isActive: true, createdAt: now },
    { id: 3, slug: "makanan-beku", name: "Makanan Beku (Frozen Food)", isActive: true, createdAt: now },
    { id: 4, slug: "bumbu-kemasan", name: "Bumbu & Kemasan Pangan", isActive: true, createdAt: now },
  ];

  const pidBeras = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1";
  const pidMinyak = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2";
  const pidSusu = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3";
  const pidAyam = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa4";
  const pidTepung = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa5";

  const products: DbProduct[] = [
    { id: pidBeras, categoryId: 1, sku: "BRG-BERAS-01", name: "Beras Premium", unit: "kg", unitCost: 14500, minStockLevel: 50, deletedAt: null, createdAt: now },
    { id: pidMinyak, categoryId: 1, sku: "BRG-MINYAK-02", name: "Minyak Goreng Sawit", unit: "liter", unitCost: 18000, minStockLevel: 30, deletedAt: null, createdAt: now },
    { id: pidSusu, categoryId: 2, sku: "BRG-SUSU-03", name: "Susu UHT Full Cream (Karton)", unit: "box", unitCost: 195000, minStockLevel: 20, deletedAt: null, createdAt: now },
    { id: pidAyam, categoryId: 3, sku: "BRG-AYAM-04", name: "Daging Ayam Fillet Beku", unit: "kg", unitCost: 46000, minStockLevel: 25, deletedAt: null, createdAt: now },
    { id: pidTepung, categoryId: 1, sku: "BRG-TEPUNG-05", name: "Tepung Terigu Serbaguna", unit: "kg", unitCost: 12500, minStockLevel: 40, deletedAt: null, createdAt: now },
  ];

  const inventory_stocks: DbInventoryStock[] = [
    { id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1", warehouseId: 1, productId: pidBeras, batchNumber: "BATCH-BRS-2026A", rackLocation: "A-01-01", quantity: 32, expiredAt: in180Days, updatedAt: now },
    { id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2", warehouseId: 1, productId: pidMinyak, batchNumber: "BATCH-MYK-2026A", rackLocation: "A-02-02", quantity: 85, expiredAt: in180Days, updatedAt: now },
    { id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb3", warehouseId: 2, productId: pidSusu, batchNumber: "BATCH-SSU-2026A", rackLocation: "CH-01-01", quantity: 26, expiredAt: in18Days, updatedAt: now },
    { id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb4", warehouseId: 2, productId: pidAyam, batchNumber: "BATCH-AYM-2026A", rackLocation: "FZ-01-03", quantity: 18, expiredAt: in18Days, updatedAt: now },
    { id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb5", warehouseId: 1, productId: pidTepung, batchNumber: "BATCH-TPG-2026A", rackLocation: "A-03-01", quantity: 110, expiredAt: in180Days, updatedAt: now },
  ];

  const purchase_orders: DbPurchaseOrder[] = [
    {
      id: "cccccccc-cccc-4ccc-8ccc-ccccccccccc1", poNumber: "PO-202612-0001", supplierId: 1, warehouseId: 1,
      createdById: uidProc, approvedById: uidAdmin,
      itemsJson: [{ productId: pidBeras, sku: "BRG-BERAS-01", productName: "Beras Premium", qtyOrdered: 100, qtyReceived: 0, unitCost: 14500 }],
      totalAmount: 1450000, status: "approved", expectedDate: in5Days, createdAt: now,
    },
  ];

  const stock_movements: DbStockMovement[] = [
    { id: "dddddddd-dddd-4ddd-8ddd-ddddddddddd1", referenceNo: "OUT-202612-0001", movementType: "outbound", productId: pidBeras, sourceWarehouseId: 1, targetWarehouseId: null, batchNumber: "BATCH-BRS-2026A", quantity: 20, requestedById: uidStaff, approvedById: uidSup, status: "approved", notes: "Pengiriman bahan baku ke dapur cabang utama", createdAt: twoDaysAgo, decidedAt: twoDaysAgo },
    { id: "dddddddd-dddd-4ddd-8ddd-ddddddddddd2", referenceNo: "OUT-202612-0002", movementType: "outbound", productId: pidMinyak, sourceWarehouseId: 1, targetWarehouseId: null, batchNumber: "BATCH-MYK-2026A", quantity: 10, requestedById: uidStaff, approvedById: null, status: "pending", notes: "Permintaan pengiriman ke outlet Tanjung Karang", createdAt: now, decidedAt: null },
    { id: "dddddddd-dddd-4ddd-8ddd-ddddddddddd3", referenceNo: "TRF-202612-0003", movementType: "transfer", productId: pidSusu, sourceWarehouseId: 2, targetWarehouseId: 1, batchNumber: "BATCH-SSU-2026A", quantity: 5, requestedById: uidStaff, approvedById: null, status: "pending", notes: "Pemindahan Susu UHT ke area persiapan pengiriman", createdAt: now, decidedAt: null },
  ];

  const stock_opnames: DbStockOpname[] = [
    { id: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee1", warehouseId: 2, productId: pidSusu, batchNumber: "BATCH-SSU-2026A", systemQty: 26, physicalQty: 24, varianceQty: -2, countedById: uidStaff, approvedById: null, status: "submitted", reason: "2 karton kemasan bocor saat pengecekan chiller", countedAt: now, decidedAt: null },
  ];

  const db: LocalDatabase = {
    seq: { roles: 5, permissions: 18, warehouses: 2, suppliers: 2, product_categories: 4, audit_logs: 0 },
    roles, permissions, role_permissions, users, user_sessions: [], warehouses, suppliers,
    product_categories, products, inventory_stocks, purchase_orders, stock_movements, stock_opnames, audit_logs: [],
  };

  appendAuditInternal(db, { actorId: uidAdmin, action: "SYSTEM_INIT", tableName: "database", recordId: "freshstock-food-wms", newData: { tables: 14, roles: 5 } });
  return db;
}

export function getDb(): LocalDatabase {
  if (globalStore.__wmsDb) return globalStore.__wmsDb;
  try {
    if (fs.existsSync(DB_FILE)) {
      globalStore.__wmsDb = JSON.parse(fs.readFileSync(DB_FILE, "utf8")) as LocalDatabase;
      return globalStore.__wmsDb;
    }
  } catch {}
  const seeded = createSeedDatabase();
  globalStore.__wmsDb = seeded;
  saveDb(seeded);
  return seeded;
}

export function saveDb(db: LocalDatabase) {
  try {
    fs.mkdirSync(DB_DIR, { recursive: true });
    fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2), "utf8");
  } catch {}
}

export function addAuditLog(entry: { actorId: string | null; action: string; tableName: string; recordId: string; oldData?: unknown; newData?: unknown; ipAddress?: string | null }): DbAuditLog {
  const db = getDb();
  const log = appendAuditInternal(db, entry);
  saveDb(db);
  return log;
}

export function spApproveStockMovement(movementId: string, approverId: string, decision: "approved" | "rejected", notes?: string | null, ipAddress?: string | null): DbStockMovement {
  const db = getDb();
  const approver = db.users.find((u) => u.id === approverId && u.isActive && !u.deletedAt);
  const role = approver ? db.roles.find((r) => r.id === approver.roleId) : null;
  if (!role || !["warehouse_supervisor", "admin"].includes(role.code)) throw new Error("FORBIDDEN_APPROVER");

  const mov = db.stock_movements.find((m) => m.id === movementId);
  if (!mov) throw new Error("MOVEMENT_NOT_FOUND");
  if (mov.status !== "pending") throw new Error("INVALID_STATE");
  if (mov.requestedById === approverId) throw new Error("SOD_VIOLATION");

  const now = new Date().toISOString();
  if (decision === "rejected") {
    mov.status = "rejected"; mov.approvedById = approverId; if (notes) mov.notes = notes; mov.decidedAt = now;
    appendAuditInternal(db, { actorId: approverId, action: "REJECT_MOVEMENT", tableName: "stock_movements", recordId: mov.id, oldData: { status: "pending" }, newData: { status: "rejected" }, ipAddress });
    saveDb(db);
    return mov;
  }

  if (mov.movementType === "outbound" && mov.sourceWarehouseId) {
    const src = db.inventory_stocks.find((s) => s.warehouseId === mov.sourceWarehouseId && s.productId === mov.productId && s.batchNumber === mov.batchNumber);
    if (!src || src.quantity < mov.quantity) throw new Error("INSUFFICIENT_STOCK");
    src.quantity -= mov.quantity; src.updatedAt = now;
  } else if (mov.movementType === "transfer" && mov.sourceWarehouseId && mov.targetWarehouseId) {
    const src = db.inventory_stocks.find((s) => s.warehouseId === mov.sourceWarehouseId && s.productId === mov.productId && s.batchNumber === mov.batchNumber);
    if (!src || src.quantity < mov.quantity) throw new Error("INSUFFICIENT_STOCK");
    src.quantity -= mov.quantity; src.updatedAt = now;
    const dst = db.inventory_stocks.find((s) => s.warehouseId === mov.targetWarehouseId && s.productId === mov.productId && s.batchNumber === mov.batchNumber);
    if (dst) { dst.quantity += mov.quantity; dst.updatedAt = now; }
    else db.inventory_stocks.push({ id: crypto.randomUUID(), warehouseId: mov.targetWarehouseId, productId: mov.productId, batchNumber: mov.batchNumber, rackLocation: src.rackLocation, quantity: mov.quantity, expiredAt: src.expiredAt, updatedAt: now });
  }

  mov.status = "approved"; mov.approvedById = approverId; if (notes) mov.notes = notes; mov.decidedAt = now;
  appendAuditInternal(db, { actorId: approverId, action: "APPROVE_MOVEMENT", tableName: "stock_movements", recordId: mov.id, oldData: { status: "pending" }, newData: { status: "approved", quantity: mov.quantity }, ipAddress });
  saveDb(db);
  return mov;
}

export function spApproveStockOpname(opnameId: string, approverId: string, decision: "approved" | "rejected", ipAddress?: string | null): DbStockOpname {
  const db = getDb();
  const approver = db.users.find((u) => u.id === approverId && u.isActive && !u.deletedAt);
  const role = approver ? db.roles.find((r) => r.id === approver.roleId) : null;
  if (!role || !["warehouse_supervisor", "admin"].includes(role.code)) throw new Error("FORBIDDEN_APPROVER");

  const op = db.stock_opnames.find((o) => o.id === opnameId);
  if (!op) throw new Error("OPNAME_NOT_FOUND");
  if (op.status !== "submitted") throw new Error("INVALID_STATE");
  if (op.countedById === approverId) throw new Error("SOD_VIOLATION");

  const now = new Date().toISOString();
  if (decision === "approved") {
    const existing = db.inventory_stocks.find((s) => s.warehouseId === op.warehouseId && s.productId === op.productId && s.batchNumber === op.batchNumber);
    if (existing) { existing.quantity = op.physicalQty; existing.updatedAt = now; }
  }
  op.status = decision; op.approvedById = approverId; op.decidedAt = now;
  appendAuditInternal(db, { actorId: approverId, action: decision === "approved" ? "APPROVE_OPNAME" : "REJECT_OPNAME", tableName: "stock_opnames", recordId: op.id, oldData: { status: "submitted" }, newData: { status: decision, variance_qty: op.varianceQty }, ipAddress });
  saveDb(db);
  return op;
}
