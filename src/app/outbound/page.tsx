"use client";
import React, { useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { formatDateTime, statusBadgeClass } from "@/lib/format";

interface StockOpt { id: string; warehouseId: number; productId: string; batchNumber: string; quantity: number; warehouse: { name: string }; product: { name: string }; }
interface Mov { id: string; movementType: string; quantity: number; status: string; createdAt: string; product: { name: string; unit: string }; }

export default function OutboundPage() {
  const [stocks, setStocks] = useState<StockOpt[]>([]);
  const [warehouses, setWarehouses] = useState<{ id: number; name: string }[]>([]);
  const [movements, setMovements] = useState<Mov[]>([]);
  const [type, setType] = useState<"outbound" | "transfer">("outbound");
  const [stockId, setStockId] = useState("");
  const [targetWh, setTargetWh] = useState("1");
  const [qty, setQty] = useState("1");
  const [notes, setNotes] = useState("");
  const [msg, setMsg] = useState<string | null>(null);

  async function load() {
    const [st, wh, mv] = await Promise.all([fetch("/api/v1/inventory").then((r) => r.json()), fetch("/api/v1/master/warehouses").then((r) => r.json()), fetch("/api/v1/movements").then((r) => r.json())]);
    if (st.success) { setStocks(st.data); if (!stockId && st.data[0]) setStockId(st.data[0].id); }
    if (wh.success) setWarehouses(wh.data);
    if (mv.success) setMovements(mv.data);
  }
  useEffect(() => { load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const chosen = stocks.find((s) => s.id === stockId);
    if (!chosen) return;
    const j = await fetch("/api/v1/movements", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ movementType: type, productId: chosen.productId, sourceWarehouseId: chosen.warehouseId, targetWarehouseId: type === "transfer" ? Number(targetWh) : null, batchNumber: chosen.batchNumber, quantity: Number(qty), notes }) }).then((r) => r.json());
    setMsg(j.success ? "Permintaan berhasil dikirim ke Antrean Persetujuan." : j.error?.message || "Gagal.");
    load();
  }

  return (
    <AppShell title="Barang Keluar & Transfer Gudang" subtitle="Ajukan pengeluaran barang atau pindah antar-gudang">
      {msg && <div className="mb-4 rounded-lg border border-indigo-200 bg-indigo-50 px-4 py-2 text-xs text-indigo-800">{msg}</div>}
      <div className="grid gap-6 lg:grid-cols-3">
        <form onSubmit={submit} className="space-y-3 rounded-xl border bg-white p-5 h-fit">
          <h2 className="text-sm font-bold">Ajukan Transaksi</h2>
          <div className="grid grid-cols-2 gap-2">
            {(["outbound", "transfer"] as const).map((t) => <button key={t} type="button" onClick={() => setType(t)} className={`rounded-lg py-2 text-xs font-semibold uppercase ${type === t ? "bg-indigo-600 text-white" : "border"}`}>{t === "outbound" ? "Keluar" : "Transfer"}</button>)}
          </div>
          <select value={stockId} onChange={(e) => setStockId(e.target.value)} className="w-full rounded border px-3 py-2 text-xs">{stocks.map((s) => <option key={s.id} value={s.id}>{s.product.name} — {s.warehouse.name} (Stok: {s.quantity})</option>)}</select>
          {type === "transfer" && <select value={targetWh} onChange={(e) => setTargetWh(e.target.value)} className="w-full rounded border px-3 py-2 text-xs">{warehouses.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</select>}
          <input type="number" min={1} value={qty} onChange={(e) => setQty(e.target.value)} className="w-full rounded border px-3 py-2 text-xs" />
          <input placeholder="Catatan" value={notes} onChange={(e) => setNotes(e.target.value)} className="w-full rounded border px-3 py-2 text-xs" />
          <button className="w-full rounded-lg bg-indigo-600 py-2 text-xs font-semibold text-white">Kirim ke Persetujuan</button>
        </form>
        <div className="rounded-xl border bg-white p-5 lg:col-span-2">
          <h2 className="text-sm font-bold">Riwayat Transaksi ({movements.length})</h2>
          <table className="mt-3 w-full text-left text-xs">
            <thead><tr className="border-b text-slate-500"><th className="pb-2">Tipe</th><th className="pb-2">Nama Barang</th><th className="pb-2">Jumlah</th><th className="pb-2">Status</th><th className="pb-2">Waktu</th></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {movements.map((m) => <tr key={m.id}><td className="py-2 uppercase text-slate-600">{m.movementType}</td><td className="py-2 font-semibold">{m.product?.name}</td><td className="py-2 font-semibold">{m.quantity} {m.product?.unit}</td><td className="py-2"><span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase ${statusBadgeClass(m.status)}`}>{m.status}</span></td><td className="py-2 text-slate-500">{formatDateTime(m.createdAt)}</td></tr>)}
            </tbody>
          </table>
        </div>
      </div>
    </AppShell>
  );
}
