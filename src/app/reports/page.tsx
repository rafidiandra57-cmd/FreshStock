"use client";
import React, { useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { formatDateTime, formatIDR, statusBadgeClass } from "@/lib/format";
import type { AiRestockForecastOutput } from "@/lib/ai";

interface Rep { warehouseValuations: { warehouseId: number; name: string; totalUnits: number; totalValue: number }[]; stockCard: { date: string; type: string; productName: string; unit: string; quantity: number; status: string }[]; }

export default function ReportsPage() {
  const [rep, setRep] = useState<Rep | null>(null);
  const [ai, setAi] = useState<AiRestockForecastOutput | null>(null);

  useEffect(() => { fetch("/api/v1/reports?format=json").then((r) => r.json()).then((j) => { if (j.success) setRep(j.data); }); }, []);

  async function runAi() {
    const j = await fetch("/api/v1/ai/restock-forecast", { method: "POST" }).then((r) => r.json());
    if (j.success) setAi(j.data);
  }

  return (
    <AppShell title="Laporan, Valuasi & AI Restock" subtitle="Kartu stok, nilai stok per gudang, ekspor CSV/PDF, dan prediksi AI">
      <div className="no-print mb-5 flex flex-wrap justify-between gap-2">
        <div className="flex gap-2">
          <a href="/api/v1/reports?format=csv" className="rounded-lg border bg-white px-3 py-2 text-xs font-semibold">Ekspor CSV</a>
          <button onClick={() => window.print()} className="rounded-lg border bg-white px-3 py-2 text-xs font-semibold">Cetak PDF</button>
        </div>
        <button onClick={runAi} className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white">Jalankan AI Restock Advisor</button>
      </div>
      {ai && (
        <div className="mb-6 rounded-xl border border-indigo-200 bg-indigo-50/50 p-5 text-xs">
          <div className="font-bold text-indigo-950">Rekomendasi AI Restock</div>
          <p className="mt-1 text-slate-700">{ai.summary}</p>
          <div className="mt-3 space-y-1.5">
            {ai.restockRecommendations.map((r, i) => <div key={i} className="rounded bg-white p-2.5 border"><strong>{r.productName}</strong> — Saran Order: <strong className="text-indigo-700">+{r.recommendedOrderQty}</strong> ({r.priority})</div>)}
          </div>
        </div>
      )}
      {rep && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2">{rep.warehouseValuations.map((w) => <div key={w.warehouseId} className="rounded-xl border bg-white p-4"><div className="font-bold text-slate-900">{w.name}</div><div className="mt-1 text-lg font-extrabold text-emerald-700">{formatIDR(w.totalValue)}</div><div className="text-xs text-slate-500">{w.totalUnits} unit tersimpan</div></div>)}</div>
          <div className="rounded-xl border bg-white p-5">
            <h2 className="text-sm font-bold">Kartu Stok</h2>
            <table className="mt-3 w-full text-left text-xs">
              <thead><tr className="border-b text-slate-500"><th className="pb-2">Tanggal</th><th className="pb-2">Tipe</th><th className="pb-2">Nama Barang</th><th className="pb-2">Jumlah</th><th className="pb-2">Status</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {rep.stockCard.map((r, i) => <tr key={i}><td className="py-2 text-slate-500">{formatDateTime(r.date)}</td><td className="py-2 uppercase text-slate-600">{r.type}</td><td className="py-2 font-semibold">{r.productName}</td><td className="py-2 font-semibold">{r.quantity} {r.unit}</td><td className="py-2"><span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase ${statusBadgeClass(r.status)}`}>{r.status}</span></td></tr>)}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </AppShell>
  );
}
