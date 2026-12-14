"use client";
import React, { useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { formatIDR, statusBadgeClass } from "@/lib/format";

interface PO { id: string; poNumber: string; status: string; totalAmount: number; supplier: { name: string }; warehouse: { name: string }; }
interface Opt { id: string | number; name: string; }

export default function InboundPage() {
  const [orders, setOrders] = useState<PO[]>([]);
  const [suppliers, setSuppliers] = useState<Opt[]>([]);
  const [warehouses, setWarehouses] = useState<Opt[]>([]);
  const [products, setProducts] = useState<Opt[]>([]);
  const [form, setForm] = useState({ supplierId: "1", warehouseId: "1", productId: "", qtyOrdered: "20" });
  const [msg, setMsg] = useState<string | null>(null);

  async function load() {
    const [po, s, w, p] = await Promise.all([fetch("/api/v1/purchase-orders").then((r) => r.json()), fetch("/api/v1/master/suppliers").then((r) => r.json()), fetch("/api/v1/master/warehouses").then((r) => r.json()), fetch("/api/v1/master/products").then((r) => r.json())]);
    if (po.success) setOrders(po.data);
    if (s.success) setSuppliers(s.data);
    if (w.success) setWarehouses(w.data);
    if (p.success) { setProducts(p.data); if (!form.productId && p.data[0]) setForm((prev) => ({ ...prev, productId: p.data[0].id })); }
  }
  useEffect(() => { load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);

  async function createPo(e: React.FormEvent) {
    e.preventDefault();
    const j = await fetch("/api/v1/purchase-orders", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ supplierId: Number(form.supplierId), warehouseId: Number(form.warehouseId), items: [{ productId: form.productId, qtyOrdered: Number(form.qtyOrdered) }] }) }).then((r) => r.json());
    setMsg(j.success ? "Pesanan barang berhasil dibuat." : j.error?.message || "Gagal."); load();
  }
  async function receivePo(id: string) {
    const j = await fetch(`/api/v1/purchase-orders/${id}/receive`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ batchNumber: `BATCH-2026-${Math.floor(10 + Math.random() * 89)}`, rackLocation: "RCV-01" }) }).then((r) => r.json());
    setMsg(j.success ? "Barang berhasil diterima dan ditambahkan ke stok!" : j.error?.message || "Gagal."); load();
  }

  return (
    <AppShell title="Pesanan & Barang Masuk" subtitle="Pemesanan ke supplier dan penerimaan barang ke gudang">
      {msg && <div className="mb-4 rounded-lg border border-indigo-200 bg-indigo-50 px-4 py-2 text-xs text-indigo-800">{msg}</div>}
      <div className="grid gap-6 lg:grid-cols-3">
        <form onSubmit={createPo} className="space-y-3 rounded-xl border bg-white p-5 h-fit">
          <h2 className="text-sm font-bold">Buat Pesanan Baru</h2>
          <select value={form.supplierId} onChange={(e) => setForm({ ...form, supplierId: e.target.value })} className="w-full rounded border px-3 py-2 text-xs">{suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
          <select value={form.warehouseId} onChange={(e) => setForm({ ...form, warehouseId: e.target.value })} className="w-full rounded border px-3 py-2 text-xs">{warehouses.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</select>
          <select value={form.productId} onChange={(e) => setForm({ ...form, productId: e.target.value })} className="w-full rounded border px-3 py-2 text-xs">{products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
          <input type="number" min={1} value={form.qtyOrdered} onChange={(e) => setForm({ ...form, qtyOrdered: e.target.value })} className="w-full rounded border px-3 py-2 text-xs" />
          <button className="w-full rounded-lg bg-indigo-600 py-2 text-xs font-semibold text-white">Simpan Pesanan</button>
        </form>
        <div className="rounded-xl border bg-white p-5 lg:col-span-2 space-y-3">
          <h2 className="text-sm font-bold">Daftar Pesanan ({orders.length})</h2>
          {orders.map((po) => (
            <div key={po.id} className="rounded-lg border p-3.5 text-xs">
              <div className="flex justify-between"><strong className="text-slate-900">{po.supplier?.name}</strong><span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase ${statusBadgeClass(po.status)}`}>{po.status}</span></div>
              <div className="mt-1 text-slate-600">Tujuan: {po.warehouse?.name} · Total: <strong>{formatIDR(po.totalAmount)}</strong></div>
              {po.status !== "received" && <button onClick={() => receivePo(po.id)} className="mt-2 rounded bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white">Terima Barang Masuk</button>}
            </div>
          ))}
        </div>
      </div>
    </AppShell>
  );
}
