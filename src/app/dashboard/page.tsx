"use client";
import React, { useEffect, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { formatDateTime, formatIDR, statusBadgeClass } from "@/lib/format";
import { Package, DollarSign, AlertTriangle, CheckSquare, ShieldCheck, Lock } from "lucide-react";

interface DashData {
  kpis: { totalProducts: number; totalWarehouses: number; totalUnits: number; totalValuation: number; criticalStockCount: number; nearExpiryCount: number; pendingApprovalsCount: number; openPOs: number; auditChainValid: boolean; auditTotalLogs: number };
  criticalItems: { sku: string; productName: string; warehouseCode: string; quantity: number; minStockLevel: number }[];
  recentMovements: { id: string; referenceNo: string; movementType: string; quantity: number; status: string; createdAt: string; product: { sku: string; name: string; unit: string } }[];
}

export default function DashboardPage() {
  const [data, setData] = useState<DashData | null>(null);
  const [mfaQr, setMfaQr] = useState<string | null>(null);
  const [mfaCode, setMfaCode] = useState("");
  const [mfaMsg, setMfaMsg] = useState<string | null>(null);

  useEffect(() => { fetch("/api/v1/dashboard").then((r) => r.json()).then((j) => { if (j.success) setData(j.data); }); }, []);

  async function setupMfa() {
    const j = await fetch("/api/v1/auth/mfa", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "setup" }) }).then((r) => r.json());
    if (j.success) setMfaQr(j.data.qrDataUrl);
  }
  async function enableMfa(e: React.FormEvent) {
    e.preventDefault();
    const j = await fetch("/api/v1/auth/mfa", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "enable", code: mfaCode }) }).then((r) => r.json());
    setMfaMsg(j.success ? "2FA berhasil diaktifkan!" : j.error?.message || "Gagal.");
    if (j.success) { setMfaQr(null); setMfaCode(""); }
  }

  return (
    <AppShell title="Dashboard KPI Gudang" subtitle="Ringkasan real-time barang, stok, gudang, dan persetujuan">
      {!data ? <div className="h-40 animate-pulse rounded-xl bg-slate-200" /> : (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-white p-5"><div className="flex justify-between text-xs text-slate-500"><span>Total Barang</span><Package className="h-4 w-4 text-indigo-600" /></div><div className="mt-2 text-2xl font-bold">{data.kpis.totalProducts}</div><div className="mt-1 text-xs text-slate-500">{data.kpis.totalUnits} unit di {data.kpis.totalWarehouses} gudang</div></div>
            <div className="rounded-xl border border-slate-200 bg-white p-5"><div className="flex justify-between text-xs text-slate-500"><span>Nilai Stok</span><DollarSign className="h-4 w-4 text-emerald-600" /></div><div className="mt-2 text-2xl font-bold">{formatIDR(data.kpis.totalValuation)}</div><div className="mt-1 text-xs text-slate-500">{data.kpis.openPOs} pesanan aktif</div></div>
            <div className="rounded-xl border border-slate-200 bg-white p-5"><div className="flex justify-between text-xs text-slate-500"><span>Stok Menipis</span><AlertTriangle className="h-4 w-4 text-rose-600" /></div><div className="mt-2 text-2xl font-bold text-rose-600">{data.kpis.criticalStockCount} Barang</div><div className="mt-1 text-xs text-amber-600">{data.kpis.nearExpiryCount} mendekati kedaluwarsa</div></div>
            <div className="rounded-xl border border-slate-200 bg-white p-5"><div className="flex justify-between text-xs text-slate-500"><span>Persetujuan &amp; Audit</span><CheckSquare className="h-4 w-4 text-amber-600" /></div><div className="mt-2 text-2xl font-bold">{data.kpis.pendingApprovalsCount} Menunggu</div><div className="mt-1 flex items-center gap-1 text-xs text-emerald-700"><ShieldCheck className="h-3.5 w-3.5" /> Audit {data.kpis.auditChainValid ? "Valid" : "Rusak"} ({data.kpis.auditTotalLogs} log)</div></div>
          </div>
          <div className="grid gap-6 lg:grid-cols-3">
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex justify-between"><h2 className="text-sm font-bold">Barang Stok Menipis</h2><Link href="/reports" className="text-xs text-indigo-600">AI Restock →</Link></div>
              <div className="mt-4 space-y-2.5">
                {data.criticalItems.map((c, i) => <div key={i} className="flex justify-between rounded-lg border border-rose-100 bg-rose-50/50 p-3 text-xs"><div><div className="font-bold text-slate-900">{c.productName}</div><div className="text-slate-500">Stok minimum: {c.minStockLevel}</div></div><div className="text-right font-bold text-rose-600">{c.quantity}</div></div>)}
              </div>
              <div className="mt-6 border-t border-slate-100 pt-4">
                <div className="flex items-center justify-between"><span className="flex items-center gap-1.5 text-xs font-semibold"><Lock className="h-3.5 w-3.5 text-indigo-600" /> Keamanan 2FA</span><button onClick={setupMfa} className="rounded bg-slate-900 px-2.5 py-1 text-[11px] text-white">Setup QR</button></div>
                {mfaMsg && <p className="mt-2 text-xs text-emerald-700">{mfaMsg}</p>}
                {mfaQr && <form onSubmit={enableMfa} className="mt-3 space-y-2"><img src={mfaQr} alt="QR 2FA" className="mx-auto h-32 w-32 rounded border" /><input required maxLength={6} placeholder="Kode 6 digit" value={mfaCode} onChange={(e) => setMfaCode(e.target.value)} className="w-full rounded border px-3 py-1 text-center font-mono text-xs" /><button className="w-full rounded bg-indigo-600 py-1.5 text-xs font-semibold text-white">Aktifkan 2FA</button></form>}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-2">
              <h2 className="text-sm font-bold">Aktivitas Barang Terbaru</h2>
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead><tr className="border-b text-slate-500"><th className="pb-2">Tipe</th><th className="pb-2">Nama Barang</th><th className="pb-2">Jumlah</th><th className="pb-2">Status</th><th className="pb-2">Waktu</th></tr></thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.recentMovements.map((m) => <tr key={m.id}><td className="py-2.5 uppercase font-medium text-slate-600">{m.movementType}</td><td className="py-2.5 font-semibold text-slate-900">{m.product.name}</td><td className="py-2.5 font-semibold">{m.quantity} {m.product.unit}</td><td className="py-2.5"><span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase ${statusBadgeClass(m.status)}`}>{m.status}</span></td><td className="py-2.5 text-slate-500">{formatDateTime(m.createdAt)}</td></tr>)}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
