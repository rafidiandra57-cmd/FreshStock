"use client";
import React, { useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { formatIDR } from "@/lib/format";
import { Plus, Trash2 } from "lucide-react";

interface Cat { id: number; slug: string; name: string; }
interface Prod { id: string; sku: string; name: string; unit: string; unitCost: number; minStockLevel: number; totalStock: number; category: Cat; }

export default function MasterProductsPage() {
  const [products, setProducts] = useState<Prod[]>([]);
  const [categories, setCategories] = useState<Cat[]>([]);
  const [q, setQ] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [form, setForm] = useState({ categoryId: "1", name: "", unit: "pcs", unitCost: "", minStockLevel: "10" });

  async function load(s = q) {
    const [pRes, cRes] = await Promise.all([fetch(`/api/v1/master/products?q=${encodeURIComponent(s)}`).then((r) => r.json()), fetch("/api/v1/master/categories").then((r) => r.json())]);
    if (pRes.success) setProducts(pRes.data);
    if (cRes.success) setCategories(cRes.data);
  }
  useEffect(() => { load(""); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);

  async function addProd(e: React.FormEvent) {
    e.preventDefault();
    const j = await fetch("/api/v1/master/products", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) }).then((r) => r.json());
    setMsg(j.success ? `Barang "${j.data.name}" berhasil ditambahkan.` : j.error?.message || "Gagal.");
    if (j.success) { setForm({ ...form, name: "", unitCost: "" }); load(); }
  }
  async function delProd(id: string) {
    await fetch(`/api/v1/master/products?id=${id}`, { method: "DELETE" }); load();
  }

  return (
    <AppShell title="Data Barang & Kategori" subtitle="Kelola daftar barang, harga satuan, dan batas stok minimum">
      {msg && <div className="mb-4 rounded-lg border border-indigo-200 bg-indigo-50 px-4 py-2 text-xs text-indigo-800">{msg}</div>}
      <div className="grid gap-6 lg:grid-cols-3">
        <form onSubmit={addProd} className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 h-fit">
          <h2 className="flex items-center gap-1.5 text-sm font-bold"><Plus className="h-4 w-4 text-indigo-600" /> Tambah Barang</h2>
          <select value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })} className="w-full rounded-lg border px-3 py-2 text-xs">{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
          <input required placeholder="Nama Barang" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full rounded-lg border px-3 py-2 text-xs" />
          <div className="grid grid-cols-2 gap-2">
            <select value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} className="rounded-lg border px-3 py-2 text-xs"><option value="pcs">pcs</option><option value="box">box</option><option value="kg">kg</option><option value="liter">liter</option><option value="pallet">pallet</option></select>
            <input type="number" required placeholder="Batas Min Stok" value={form.minStockLevel} onChange={(e) => setForm({ ...form, minStockLevel: e.target.value })} className="rounded-lg border px-3 py-2 text-xs" />
          </div>
          <input type="number" required placeholder="Harga Satuan (IDR)" value={form.unitCost} onChange={(e) => setForm({ ...form, unitCost: e.target.value })} className="w-full rounded-lg border px-3 py-2 text-xs" />
          <button className="w-full rounded-lg bg-indigo-600 py-2 text-xs font-semibold text-white">Simpan Barang</button>
        </form>
        <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-2">
          <div className="mb-4 flex justify-between"><h2 className="text-sm font-bold">Daftar Barang ({products.length})</h2><input placeholder="Cari nama barang..." value={q} onChange={(e) => { setQ(e.target.value); load(e.target.value); }} className="rounded-lg border px-3 py-1.5 text-xs" /></div>
          <table className="w-full text-left text-xs">
            <thead><tr className="border-b text-slate-500"><th className="pb-2">Nama Barang</th><th className="pb-2">Kategori</th><th className="pb-2">Harga</th><th className="pb-2">Stok</th><th className="pb-2 text-right">Aksi</th></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {products.map((p) => <tr key={p.id}><td className="py-2.5 font-semibold text-slate-900">{p.name}</td><td className="py-2.5 text-slate-600">{p.category.name}</td><td className="py-2.5">{formatIDR(p.unitCost)}</td><td className="py-2.5 font-semibold">{p.totalStock} {p.unit}</td><td className="py-2.5 text-right"><button onClick={() => delProd(p.id)} className="text-rose-600"><Trash2 className="h-3.5 w-3.5" /></button></td></tr>)}
            </tbody>
          </table>
        </div>
      </div>
    </AppShell>
  );
}
