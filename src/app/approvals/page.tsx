"use client";
import React, { useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";

interface Mov { id: string; movementType: string; quantity: number; product: { name: string; unit: string }; requestedBy: { name: string }; }
interface Op { id: string; systemQty: number; physicalQty: number; varianceQty: number; warehouse: { name: string }; product: { name: string }; countedBy: { name: string }; }

export default function ApprovalsPage() {
  const [movements, setMovements] = useState<Mov[]>([]);
  const [opnames, setOpnames] = useState<Op[]>([]);
  const [msg, setMsg] = useState<string | null>(null);

  async function load() {
    const [m, o] = await Promise.all([fetch("/api/v1/movements?status=pending").then((r) => r.json()), fetch("/api/v1/opnames?status=submitted").then((r) => r.json())]);
    if (m.success) setMovements(m.data);
    if (o.success) setOpnames(o.data);
  }
  useEffect(() => { load(); }, []);

  async function decideMov(id: string, decision: "approved" | "rejected") {
    const j = await fetch(`/api/v1/movements/${id}/decision`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ decision }) }).then((r) => r.json());
    setMsg(j.success ? `Transaksi berhasil ${decision === "approved" ? "disetujui" : "ditolak"}.` : j.error?.message || "Gagal."); load();
  }
  async function decideOp(id: string, decision: "approved" | "rejected") {
    const j = await fetch(`/api/v1/opnames/${id}/decision`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ decision }) }).then((r) => r.json());
    setMsg(j.success ? `Opname berhasil ${decision === "approved" ? "disetujui" : "ditolak"}.` : j.error?.message || "Gagal."); load();
  }

  return (
    <AppShell title="Antrean Persetujuan" subtitle="Persetujuan barang keluar, transfer, dan penyesuaian stok opname">
      {msg && <div className="mb-4 rounded-lg border border-indigo-200 bg-indigo-50 px-4 py-2 text-xs text-indigo-800">{msg}</div>}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border bg-white p-5 space-y-3">
          <h2 className="text-sm font-bold">Permintaan Barang Menunggu ({movements.length})</h2>
          {movements.map((m) => (
            <div key={m.id} className="rounded-lg border p-3.5 text-xs">
              <div className="font-bold text-slate-900">{m.product?.name} ({m.quantity} {m.product?.unit})</div>
              <div className="text-slate-600">Tipe: {m.movementType.toUpperCase()} · Pengaju: {m.requestedBy?.name}</div>
              <div className="mt-2 flex gap-2"><button onClick={() => decideMov(m.id, "approved")} className="rounded bg-emerald-600 px-3 py-1 text-white">Setujui</button><button onClick={() => decideMov(m.id, "rejected")} className="rounded bg-rose-100 px-3 py-1 text-rose-700">Tolak</button></div>
            </div>
          ))}
        </div>
        <div className="rounded-xl border bg-white p-5 space-y-3">
          <h2 className="text-sm font-bold">Penyesuaian Opname Menunggu ({opnames.length})</h2>
          {opnames.map((o) => (
            <div key={o.id} className="rounded-lg border p-3.5 text-xs">
              <div className="font-bold text-slate-900">{o.product?.name} — {o.warehouse?.name}</div>
              <div className="text-slate-600">Stok Sistem {o.systemQty} → Fisik {o.physicalQty} (Selisih: {o.varianceQty})</div>
              <div className="mt-2 flex gap-2"><button onClick={() => decideOp(o.id, "approved")} className="rounded bg-emerald-600 px-3 py-1 text-white">Setujui</button><button onClick={() => decideOp(o.id, "rejected")} className="rounded bg-rose-100 px-3 py-1 text-rose-700">Tolak</button></div>
            </div>
          ))}
        </div>
      </div>
    </AppShell>
  );
}
