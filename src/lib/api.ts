import { NextRequest, NextResponse } from "next/server";
import { ZodError } from "zod";

export function apiSuccess<T>(data: T, meta: Record<string, unknown> | null = null, status = 200) {
  return NextResponse.json({ success: true, data, meta, error: null }, { status });
}

export function apiError(code: string, message: string, status = 400, details?: unknown) {
  return NextResponse.json(
    { success: false, data: null, meta: null, error: { code, message, ...(details !== undefined ? { details } : {}) } },
    { status }
  );
}

export function getClientIp(req: NextRequest): string | null {
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "127.0.0.1";
}

const rateBuckets = new Map<string, { count: number; resetAt: number }>();
export function checkRateLimit(key: string, limit = 60, windowMs = 60_000) {
  const now = Date.now();
  const entry = rateBuckets.get(key);
  if (!entry || entry.resetAt <= now) {
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true };
  }
  entry.count += 1;
  return { allowed: entry.count <= limit };
}

export function handleRouteError(err: unknown) {
  if (err instanceof ZodError) return apiError("VALIDATION_ERROR", "Input tidak valid.", 400, err.flatten().fieldErrors);
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes("SOD_VIOLATION")) return apiError("SOD_VIOLATION", "Pelanggaran Segregation of Duties: Pengaju tidak boleh menyetujui transaksinya sendiri.", 403);
  if (msg.includes("FORBIDDEN_APPROVER")) return apiError("FORBIDDEN_APPROVER", "Hanya Supervisor atau Administrator yang berwenang.", 403);
  if (msg.includes("INSUFFICIENT_STOCK")) return apiError("INSUFFICIENT_STOCK", "Stok tidak mencukupi.", 409);
  if (msg.includes("INVALID_STATE")) return apiError("INVALID_STATE", "Transaksi sudah diproses sebelumnya.", 409);
  return apiError("INTERNAL_ERROR", "Terjadi kesalahan internal pada server.", 500);
}
