import { getDb } from "@/lib/local-store";
import { apiSuccess } from "@/lib/api";

export async function GET() {
  const started = Date.now();
  const db = getDb();
  return apiSuccess({ service: "SmartStock WMS API v1", status: "healthy", database: { status: "ok", latencyMs: Date.now() - started, publicTables: 14, auditLogsCount: db.audit_logs.length }, runtime: { nodeVersion: process.version, uptimeSeconds: Math.round(process.uptime()), timestamp: new Date().toISOString() } });
}
