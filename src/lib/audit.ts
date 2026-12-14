import { addAuditLog, computeAuditHash, getDb } from "./local-store";

export async function writeAuditLog(params: {
  actorId: string | null; action: string; tableName: string; recordId: string;
  oldData?: unknown; newData?: unknown; ipAddress?: string | null;
}) {
  addAuditLog(params);
}

export async function verifyAuditHashChain() {
  const db = getDb();
  const logs = [...db.audit_logs].sort((a, b) => a.id - b.id);
  let expectedPrev = "0".repeat(64);
  for (const row of logs) {
    if (row.prevHash !== expectedPrev) {
      return { valid: false, totalChecked: logs.length, brokenAtId: String(row.id), reason: `Rantai prev_hash terputus pada id=${row.id}`, verifiedAt: new Date().toISOString() };
    }
    const recomputed = computeAuditHash(row.prevHash, row.actorId, row.action, row.tableName, row.recordId, row.oldData, row.newData);
    if (recomputed !== row.rowHash) {
      return { valid: false, totalChecked: logs.length, brokenAtId: String(row.id), reason: `Hash payload tidak cocok pada id=${row.id}`, verifiedAt: new Date().toISOString() };
    }
    expectedPrev = row.rowHash;
  }
  return { valid: true, totalChecked: logs.length, brokenAtId: null, reason: null, verifiedAt: new Date().toISOString() };
}
