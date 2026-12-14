"use client";
import React, { useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { formatDate, formatIDR } from "@/lib/format";

interface Row { id: string; quantity: number; expiredAt: string | null; isCritical: boolean; isNearExpiry: boolean; valuation: number; warehouse: { name: string }; product: { name: string; unit: string; minStockLevel: number }; }

export default function InventoryPage() {
  const [rows, setRows] = useState<Row[]>([]);
  const [filter, setFilter] = useState("all");
  const [q, setQ] = useState("");

  async function load(s = q, f = filter) {
    const j = await fetch(`/api/v1/inventory?q=${encodeURIComponent(s)}&filter=${f}`).then((r) => r.json());
    if (j.success) setRows(j.data);
  }
  useEffect(() => { load("", "all"); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);

  return (
    <AppShell title="Monitoring Stok Real-Time" subtitle="Pantau jumlah stok barang di setiap gudang">
      <div className="rounded-xl border bg-white p-5">
        <div className="mb-4 flex flex-wrap justify-between gap-2">
          <div className="flex gap-1.5">
            {[{ id: "all", label: "Semua" }, { id: "critical", label: "Stok Menipis" }, { id: "expiring", label: "Mendekati Kedaluwarsa" }].map((f) => (
              <button key={f.id} onClick={() => { setFilter(f.id); load(q, f.id); }} className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${filter === f.id ? "bg-indigo-600 text-white" : "border text-slate-600"}`}>{f.label}</button>
            ))}
          </div>
          <input placeholder="Cari nama barang..." value={q} onChange={(e) => { setQ(e.target.value); load(e.target.value, filter); }} className="rounded-lg border px-3 py-1.5 text-xs" />
        </div>
        <table className="w-full text-left text-xs">
          <thead><tr className="border-b text-slate-500"><th className="pb-2">Gudang</th><th className="pb-2">Nama Barang</th><th className="pb-2">Stok</th><th className="pb-2">Nilai Stok</th><th className="pb-2">Kedaluwarsa</th></tr></thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((r) => <tr key={r.id}><td className="py-2.5 text-slate-700">{r.warehouse.name}</td><td className="py-2.5 font-semibold text-slate-900">{r.product.name}</td><td className="py-2.5 font-bold">{r.quantity} {r.product.unit}</td><td className="py-2.5">{formatIDR(r.valuation)}</td><td className="py-2.5">{formatDate(r.expiredAt)}</td></tr>)}
          </tbody>
        </table>
      </div>
    </AppShell>
  );
}
