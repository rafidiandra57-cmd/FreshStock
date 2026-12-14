"use client";
import React, { useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { statusBadgeClass } from "@/lib/format";

interface StockOpt { id: string; warehouseId: number; productId: string; batchNumber: string; quantity: number; warehouse: { name: string }; product: { name: string }; }
interface Op { id: string; systemQty: number; physicalQty: number; varianceQty: number; status: string; warehouse: { name: string }; product: { name: string }; }

export default function OpnamePage() {
  const [stocks, setStocks] = useState<StockOpt[]>([]);
  const [opnames, setOpnames] = useState<Op[]>([]);
  const [stockId, setStockId] = useState("");
  const [physicalQty, setPhysicalQty] = useState("0");
  const [reason, setReason] = useState("");

  async function load() {
    const [st, op] = await Promise.all([fetch("/api/v1/inventory").then((r) => r.json()), fetch("/api/v1/opnames").then((r) => r.json())]);
    if (st.success) { setStocks(st.data); if (!stockId && st.data[0]) setStockId(st.data[0].id); }
    if (op.success) setOpnames(op.data);
  }
  useEffect(() => { load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const chosen = stocks.find((s) => s.id === stockId);
    if (!chosen) return;
    await fetch("/api/v1/opnames", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ warehouseId: chosen.warehouseId, productId: chosen.productId, batchNumber: chosen.batchNumber, physicalQty: Number(physicalQty), reason }) });
    setReason(""); load();
  }

  return (
    <AppShell title="Stock Opname & Rekonsiliasi" subtitle="Input stok fisik lapangan dan kalkulasi selisih otomatis">
      <div className="grid gap-6 lg:grid-cols-3">
        <form onSubmit={submit} className="space-y-3 rounded-xl border bg-white p-5 h-fit">
          <h2 className="text-sm font-bold">Input Hitung Fisik</h2>
          <select value={stockId} onChange={(e) => setStockId(e.target.value)} className="w-full rounded border px-3 py-2 text-xs">{stocks.map((s) => <option key={s.id} value={s.id}>{s.product.name} — {s.warehouse.name} (Sistem: {s.quantity})</option>)}</select>
          <input type="number" min={0} value={physicalQty} onChange={(e) => setPhysicalQty(e.target.value)} className="w-full rounded border px-3 py-2 text-xs" />
          <input placeholder="Alasan selisih" value={reason} onChange={(e) => setReason(e.target.value)} className="w-full rounded border px-3 py-2 text-xs" />
          <button className="w-full rounded-lg bg-indigo-600 py-2 text-xs font-semibold text-white">Ajukan Opname</button>
        </form>
        <div className="rounded-xl border bg-white p-5 lg:col-span-2">
          <h2 className="text-sm font-bold">Riwayat Stock Opname ({opnames.length})</h2>
          <table className="mt-3 w-full text-left text-xs">
            <thead><tr className="border-b text-slate-500"><th className="pb-2">Gudang &amp; Barang</th><th className="pb-2">Sistem → Fisik</th><th className="pb-2">Selisih</th><th className="pb-2">Status</th></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {opnames.map((o) => <tr key={o.id}><td className="py-2"><div className="font-semibold">{o.product?.name}</div><div className="text-[11px] text-slate-500">{o.warehouse?.name}</div></td><td className="py-2">{o.systemQty} → <strong>{o.physicalQty}</strong></td><td className="py-2 font-mono font-bold">{o.varianceQty}</td><td className="py-2"><span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase ${statusBadgeClass(o.status)}`}>{o.status}</span></td></tr>)}
            </tbody>
          </table>
        </div>
      </div>
    </AppShell>
  );
}
