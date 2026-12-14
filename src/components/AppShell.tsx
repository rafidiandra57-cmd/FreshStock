"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard, Package, Warehouse, Boxes, ArrowDownToLine,
  ArrowUpFromLine, CheckSquare, ClipboardCheck, BarChart3, ShieldCheck,
  LogOut, Menu, X, Lock,
} from "lucide-react";

export interface CurrentUser {
  id: string; name: string; email: string; roleCode: string; roleName: string;
  mfaEnabled: boolean; permissions: string[];
}

const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard KPI", icon: LayoutDashboard },
  { href: "/master/products", label: "Produk & Kategori", icon: Package, roles: ["admin", "procurement", "warehouse_supervisor"] },
  { href: "/master/warehouses", label: "Gudang & Supplier", icon: Warehouse, roles: ["admin", "procurement"] },
  { href: "/inventory", label: "Monitoring Stok", icon: Boxes },
  { href: "/inbound", label: "PO & Barang Masuk", icon: ArrowDownToLine, roles: ["procurement", "warehouse_staff", "admin"] },
  { href: "/outbound", label: "Barang Keluar & Transfer", icon: ArrowUpFromLine, roles: ["warehouse_staff", "warehouse_supervisor", "admin"] },
  { href: "/approvals", label: "Antrean Persetujuan", icon: CheckSquare, roles: ["warehouse_supervisor", "admin"] },
  { href: "/opname", label: "Stock Opname", icon: ClipboardCheck, roles: ["warehouse_staff", "warehouse_supervisor", "auditor", "admin"] },
  { href: "/reports", label: "Laporan & AI Restock", icon: BarChart3, roles: ["admin", "procurement", "warehouse_supervisor", "auditor"] },
  { href: "/audit-ops", label: "Audit, RBAC & Ops", icon: ShieldCheck, roles: ["auditor", "admin"] },
];

export function AppShell({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/v1/auth/me")
      .then((r) => r.json())
      .then((res) => {
        if (!active) return;
        if (res.success) setUser(res.data);
        else router.replace(`/login?next=${encodeURIComponent(pathname)}`);
      })
      .catch(() => { if (active) router.replace("/login"); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [pathname, router]);

  async function handleLogout() {
    await fetch("/api/v1/auth/logout", { method: "POST" });
    router.replace("/login");
  }

  const visibleNav = NAV_ITEMS.filter((item) => !item.roles || (user && item.roles.includes(user.roleCode)));

  return (
    <div className="flex min-h-screen bg-slate-50">
      <aside className="no-print hidden w-64 shrink-0 flex-col border-r border-slate-200 bg-slate-900 text-slate-100 lg:flex">
        <div className="flex h-16 items-center gap-2.5 border-b border-slate-800 px-5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-600 font-bold text-white">FS</div>
          <div>
            <div className="text-sm font-bold tracking-tight">FreshStock</div>
            <div className="text-[11px] text-slate-400">Gudang Makanan &amp; Pangan</div>
          </div>
        </div>
        <nav className="flex-1 space-y-1 overflow-y-auto p-3">
          {visibleNav.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link key={item.href} href={item.href} className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition ${active ? "bg-indigo-600 text-white shadow-sm" : "text-slate-300 hover:bg-slate-800 hover:text-white"}`}>
                <Icon className="h-4 w-4 shrink-0" /><span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
        <div className="border-t border-slate-800 p-4">
          {user && (
            <div className="mb-3 rounded-lg bg-slate-800/80 p-3">
              <div className="truncate text-xs font-semibold text-white">{user.name}</div>
              <div className="truncate text-[11px] text-slate-400">{user.email}</div>
              <div className="mt-2 flex items-center gap-1.5">
                <span className="inline-flex rounded bg-indigo-500/20 px-2 py-0.5 text-[10px] font-medium text-indigo-300">{user.roleName}</span>
                {user.mfaEnabled && <span className="inline-flex items-center gap-0.5 rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-medium text-emerald-300"><Lock className="h-2.5 w-2.5" /> 2FA</span>}
              </div>
            </div>
          )}
          <button onClick={handleLogout} className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-700 px-3 py-2 text-xs font-medium text-slate-300 transition hover:bg-slate-800 hover:text-white">
            <LogOut className="h-3.5 w-3.5" /> Keluar Sesi
          </button>
        </div>
      </aside>

      {mobileOpen && (
        <div className="no-print fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-slate-900/60" onClick={() => setMobileOpen(false)} />
          <aside className="relative z-10 flex w-64 flex-col bg-slate-900 text-slate-100">
            <div className="flex h-16 items-center justify-between border-b border-slate-800 px-4">
              <span className="text-sm font-bold">SmartStock WMS</span>
              <button onClick={() => setMobileOpen(false)} className="rounded p-1 text-slate-400 hover:text-white"><X className="h-5 w-5" /></button>
            </div>
            <nav className="flex-1 space-y-1 p-3">
              {visibleNav.map((item) => {
                const Icon = item.icon;
                return (
                  <Link key={item.href} href={item.href} onClick={() => setMobileOpen(false)} className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium ${pathname === item.href ? "bg-indigo-600 text-white" : "text-slate-300 hover:bg-slate-800"}`}>
                    <Icon className="h-4 w-4" /><span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>
            <div className="border-t border-slate-800 p-3">
              <button onClick={handleLogout} className="flex w-full items-center justify-center gap-2 rounded-lg bg-slate-800 px-3 py-2 text-xs font-medium text-slate-200"><LogOut className="h-3.5 w-3.5" /> Keluar</button>
            </div>
          </aside>
        </div>
      )}

      <div className="flex flex-1 flex-col min-w-0">
        <header className="no-print sticky top-0 z-20 flex h-16 items-center justify-between border-b border-slate-200 bg-white/90 px-4 backdrop-blur lg:px-8">
          <div className="flex items-center gap-3">
            <button onClick={() => setMobileOpen(true)} className="rounded-lg border border-slate-200 p-2 text-slate-600 lg:hidden"><Menu className="h-5 w-5" /></button>
            <div>
              <h1 className="text-base font-bold text-slate-900 sm:text-lg">{title}</h1>
              {subtitle && <p className="hidden text-xs text-slate-500 sm:block">{subtitle}</p>}
            </div>
          </div>
          {user && <span className="hidden rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-medium text-indigo-700 sm:inline-flex">{user.roleName}</span>}
        </header>
        <main className="flex-1 p-4 lg:p-8">
          {loading ? <div className="space-y-4"><div className="h-24 animate-pulse rounded-xl bg-slate-200" /><div className="h-64 animate-pulse rounded-xl bg-slate-200" /></div> : children}
        </main>
      </div>
    </div>
  );
}
