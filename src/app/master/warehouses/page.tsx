"use client";
import React, { useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";

interface Wh { id: number; code: string; name: string; city: string; address: string; capacityUnits: number; }
interface Sup { id: number; code: string; name: string; contactName: string | null; phone: string | null; leadTimeDays: number; }

export default function MasterWarehousesPage() {
  const [warehouses, setWarehouses] = useState<Wh[]>([]);
  const [suppliers, setSuppliers] = useState<Sup[]>([]);
  const [whForm, setWhForm] = useState({ name: "", city: "", address: "", capacityUnits: "10000" });
  const [supForm, setSupForm] = useState({ name: "", contactName: "", phone: "", leadTimeDays: "3" });

  async function load() {
    const [w, s] = await Promise.all([fetch("/api/v1/master/warehouses").then((r) => r.json()), fetch("/api/v1/master/suppliers").then((r) => r.json())]);
    if (w.success) setWarehouses(w.data);
    if (s.success) setSuppliers(s.data);
  }
  useEffect(() => { load(); }, []);

  async function addWh(e: React.FormEvent) { e.preventDefault(); await fetch("/api/v1/master/warehouses", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(whForm) }); setWhForm({ name: "", city: "", address: "", capacityUnits: "10000" }); load(); }
  async function addSup(e: React.FormEvent) { e.preventDefault(); await fetch("/api/v1/master/suppliers", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(supForm) }); setSupForm({ name: "", contactName: "", phone: "", leadTimeDays: "3" }); load(); }

  return (
    <AppShell title="Data Gudang & Supplier" subtitle="Kelola lokasi gudang penyimpanan dan pemasok">
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-4">
          <form onSubmit={addWh} className="space-y-2.5 rounded-xl border bg-white p-5">
            <h2 className="text-sm font-bold">Tambah Gudang</h2>
            <input required placeholder="Nama Gudang" value={whForm.name} onChange={(e) => setWhForm({ ...whForm, name: e.target.value })} className="w-full rounded border px-3 py-2 text-xs" />
            <div className="grid grid-cols-2 gap-2">
              <input required placeholder="Kota" value={whForm.city} onChange={(e) => setWhForm({ ...whForm, city: e.target.value })} className="rounded border px-3 py-2 text-xs" />
              <input type="number" required placeholder="Kapasitas Unit" value={whForm.capacityUnits} onChange={(e) => setWhForm({ ...whForm, capacityUnits: e.target.value })} className="rounded border px-3 py-2 text-xs" />
            </div>
            <input required placeholder="Alamat Lengkap" value={whForm.address} onChange={(e) => setWhForm({ ...whForm, address: e.target.value })} className="w-full rounded border px-3 py-2 text-xs" />
            <button className="w-full rounded-lg bg-indigo-600 py-2 text-xs font-semibold text-white">Simpan Gudang</button>
          </form>
          <div className="rounded-xl border bg-white p-5 space-y-2">{warehouses.map((w) => <div key={w.id} className="rounded-lg bg-slate-50 p-3 text-xs"><strong className="text-slate-900">{w.name}</strong> — {w.city}</div>)}</div>
        </div>
        <div className="space-y-4">
          <form onSubmit={addSup} className="space-y-2.5 rounded-xl border bg-white p-5">
            <h2 className="text-sm font-bold">Tambah Supplier</h2>
            <input required placeholder="Nama Perusahaan Supplier" value={supForm.name} onChange={(e) => setSupForm({ ...supForm, name: e.target.value })} className="w-full rounded border px-3 py-2 text-xs" />
            <div className="grid grid-cols-2 gap-2">
              <input placeholder="Nama Kontak (PIC)" value={supForm.contactName} onChange={(e) => setSupForm({ ...supForm, contactName: e.target.value })} className="rounded border px-3 py-2 text-xs" />
              <input type="number" required placeholder="Estimasi Kirim (Hari)" value={supForm.leadTimeDays} onChange={(e) => setSupForm({ ...supForm, leadTimeDays: e.target.value })} className="rounded border px-3 py-2 text-xs" />
            </div>
            <button className="w-full rounded-lg bg-slate-900 py-2 text-xs font-semibold text-white">Simpan Supplier</button>
          </form>
          <div className="rounded-xl border bg-white p-5 space-y-2">{suppliers.map((s) => <div key={s.id} className="rounded-lg bg-slate-50 p-3 text-xs"><strong className="text-slate-900">{s.name}</strong> · Estimasi kirim {s.leadTimeDays} hari</div>)}</div>
        </div>
      </div>
    </AppShell>
  );
}
