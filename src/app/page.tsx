import Link from "next/link";
import { ShieldCheck, Database, Sparkles, Lock, ArrowRight, Boxes, CheckCircle2, Warehouse, ArrowDownToLine, ArrowUpFromLine, ClipboardCheck, BarChart3 } from "lucide-react";

const FEATURES = [
  { icon: Database, title: "Kontrol Stok Pangan & Anti-Minus", desc: "Setiap barang masuk, keluar, dan pindah antar gudang kering maupun dingin diproses secara atomik agar stok selalu akurat." },
  { icon: ShieldCheck, title: "Jejak Audit Anti-Pemalsuan (SHA-256)", desc: "Seluruh perubahan stok bahan makanan dan persetujuan tercatat permanen dengan rantai hash SHA-256 yang dapat diverifikasi auditor." },
  { icon: Sparkles, title: "AI Restock & Peringatan Kedaluwarsa (FEFO)", desc: "Memprediksi kapan bahan makanan akan habis serta memberi peringatan barang mendekati kedaluwarsa agar diprioritaskan keluar lebih dulu." },
  { icon: Lock, title: "5 Peran Akses & Keamanan 2FA", desc: "Pemisahan tugas antara Staf Gudang, Supervisor, Pembelian, Admin, dan Auditor dilengkapi verifikasi 2FA TOTP." },
];

const MODULES = [
  { icon: Boxes, title: "Monitoring Stok Makanan", desc: "Pantau stok bahan pangan di Gudang Kering & Cold Storage beserta tanggal kedaluwarsa.", href: "/inventory" },
  { icon: ArrowDownToLine, title: "Pesanan & Barang Masuk", desc: "Pesan bahan pangan ke pemasok dan terima barang masuk langsung ke stok gudang.", href: "/inbound" },
  { icon: ArrowUpFromLine, title: "Barang Keluar & Transfer", desc: "Ajukan pengiriman ke cabang/dapur atau pemindahan antar gudang.", href: "/outbound" },
  { icon: CheckCircle2, title: "Persetujuan Supervisor", desc: "Validasi berjenjang untuk setiap pengeluaran bahan makanan dan penyesuaian stok.", href: "/approvals" },
  { icon: ClipboardCheck, title: "Stock Opname Pangan", desc: "Catat hasil hitung fisik untuk mendeteksi kemasan bocor, susut, atau kedaluwarsa.", href: "/opname" },
  { icon: BarChart3, title: "Laporan, Nilai Stok & AI", desc: "Kartu stok, nilai inventori per gudang, ekspor CSV/PDF, dan saran restock AI.", href: "/reports" },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <header className="border-b border-slate-800/80 bg-slate-950/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-600 font-bold text-white">FS</div>
            <div><span className="text-sm font-bold text-white">FreshStock</span><span className="ml-2 hidden rounded bg-emerald-500/20 px-2 py-0.5 text-[10px] font-medium text-emerald-300 sm:inline">Gudang Makanan</span></div>
          </div>
          <div className="flex items-center gap-3">
            <Link href="/api/v1/docs" className="text-xs font-medium text-slate-400 hover:text-white">API Docs</Link>
            <Link href="/login" className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500">Masuk Sistem <ArrowRight className="h-3.5 w-3.5" /></Link>
          </div>
        </div>
      </header>
      <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
        <div className="max-w-3xl">
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300"><Warehouse className="h-3.5 w-3.5" /> Sistem Manajemen Gudang Makanan &amp; Distribusi Pangan</div>
          <h1 className="mt-6 text-4xl font-extrabold tracking-tight text-white sm:text-5xl">Kelola Stok Bahan Makanan yang <span className="text-emerald-400">Segar, Akurat, dan Bebas Selisih</span></h1>
          <p className="mt-5 text-base leading-relaxed text-slate-300 sm:text-lg">FreshStock membantu tim gudang makanan memantau stok di Gudang Kering &amp; Cold Storage secara real-time, mencegah barang kedaluwarsa dengan peringatan FEFO, mengontrol barang keluar lewat persetujuan supervisor, serta memprediksi kebutuhan restock berbasis AI.</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/login" className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-emerald-500/25 hover:bg-emerald-500">Masuk ke Aplikasi <ArrowRight className="h-4 w-4" /></Link>
            <Link href="/dashboard" className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-6 py-3 text-sm font-semibold text-slate-200 hover:bg-slate-800">Buka Dashboard KPI</Link>
          </div>
        </div>
        <div className="mt-16 grid gap-6 sm:grid-cols-2">
          {FEATURES.map((f) => { const Icon = f.icon; return (
            <div key={f.title} className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-400"><Icon className="h-5 w-5" /></div>
              <h2 className="mt-4 text-lg font-bold text-white">{f.title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-400">{f.desc}</p>
            </div>
          ); })}
        </div>
        <div className="mt-16 rounded-2xl border border-slate-800 bg-slate-900/60 p-6 sm:p-8">
          <h2 className="text-base font-bold text-white">Modul Operasional Gudang Makanan</h2>
          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {MODULES.map((mod) => { const Icon = mod.icon; return (
              <Link key={mod.title} href={mod.href} className="rounded-xl border border-slate-800 bg-slate-950/70 p-4 transition hover:border-emerald-500/50">
                <div className="flex items-center gap-2 text-xs font-bold text-white"><Icon className="h-4 w-4 text-emerald-400" /><span>{mod.title}</span></div>
                <p className="mt-1.5 text-xs text-slate-400">{mod.desc}</p>
              </Link>
            ); })}
          </div>
        </div>
      </section>
      <footer className="border-t border-slate-800 py-8 text-center text-xs text-slate-500">&copy; {new Date().getFullYear()} FreshStock · Sistem Manajemen Gudang Makanan &amp; Distribusi Pangan</footer>
    </div>
  );
}
