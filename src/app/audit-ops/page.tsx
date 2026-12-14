"use client";
import React, { useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { formatDateTime } from "@/lib/format";

interface Log { id: string; action: string; tableName: string; rowHash: string; createdAt: string; actor?: { name: string } | null; }
interface Chain { valid: boolean; totalChecked: number; }
interface Health { status: string; database: { latencyMs: number; publicTables: number }; }

export default function AuditOpsPage() {
  const [logs, setLogs] = useState<Log[]>([]);
  const [chain, setChain] = useState<Chain | null>(null);
  const [health, setHealth] = useState<Health | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  async function load() {
    const [l, c, h] = await Promise.all([fetch("/api/v1/audit-logs").then((r) => r.json()), fetch("/api/v1/audit-logs/verify-chain").then((r) => r.json()), fetch("/api/v1/health").then((r) => r.json())]);
    if (l.success) setLogs(l.data);
    if (c.success) setChain(c.data);
    if (h.success) setHealth(h.data);
  }
  useEffect(() => { load(); }, []);

  async function backup() {
    const j = await fetch("/api/v1/ops/backup", { method: "POST" }).then((r) => r.json());
    setMsg(j.success ? `Backup tersimpan: ${j.data.fileName}` : j.error?.message || "Gagal."); load();
  }

  return (
    <AppShell title="Audit Trail, RBAC & Operasional" subtitle="Verifikasi SHA-256 hash chain, health check, dan backup snapshot">
      {msg && <div className="mb-4 rounded-lg border border-indigo-200 bg-indigo-50 px-4 py-2 text-xs text-indigo-800">{msg}</div>}
      <div className="mb-6 grid gap-4 lg:grid-cols-3">
        <div className="rounded-xl border bg-white p-5"><div className="text-xs font-bold text-slate-500">SHA-256 HASH CHAIN</div><div className="mt-2 text-lg font-extrabold text-emerald-700">{chain?.valid ? "VALID" : "TERPUTUS"}</div><div className="text-xs text-slate-500">{chain?.totalChecked ?? 0} log diperiksa</div></div>
        <div className="rounded-xl border bg-white p-5"><div className="text-xs font-bold text-slate-500">HEALTH CHECK</div><div className="mt-2 text-lg font-extrabold uppercase">{health?.status ?? "-"}</div><div className="text-xs text-slate-500">{health?.database.publicTables ?? 14} tabel · {health?.database.latencyMs ?? 0} ms</div></div>
        <div className="rounded-xl border bg-white p-5"><div className="text-xs font-bold text-slate-500">BACKUP &amp; DRP</div><button onClick={backup} className="mt-3 w-full rounded-lg bg-slate-900 py-2 text-xs font-semibold text-white">Jalankan Backup Snapshot</button></div>
      </div>
      <div className="rounded-xl border bg-white p-5">
        <h2 className="text-sm font-bold">Jejak Audit Immutable ({logs.length})</h2>
        <table className="mt-3 w-full text-left text-xs">
          <thead><tr className="border-b text-slate-500"><th className="pb-2">ID</th><th className="pb-2">Waktu</th><th className="pb-2">Pelaku</th><th className="pb-2">Aksi &amp; Tabel</th><th className="pb-2">SHA-256</th></tr></thead>
          <tbody className="divide-y divide-slate-100">
            {logs.map((l) => <tr key={l.id}><td className="py-2 font-mono">#{l.id}</td><td className="py-2 text-slate-500">{formatDateTime(l.createdAt)}</td><td className="py-2">{l.actor?.name || "SYSTEM"}</td><td className="py-2 font-mono">{l.action} · {l.tableName}</td><td className="py-2 font-mono text-[10px] text-slate-500">{l.rowHash.slice(0, 20)}...</td></tr>)}
          </tbody>
        </table>
      </div>
    </AppShell>
  );
}
