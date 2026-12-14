"use client";
import React, { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Lock, ShieldCheck, KeyRound, UserPlus, ArrowLeft } from "lucide-react";

const DEMO = [
  { label: "Admin", email: "admin@freshstock.id" },
  { label: "Supervisor", email: "supervisor@freshstock.id" },
  { label: "Staf Gudang", email: "staff@freshstock.id" },
  { label: "Pembelian", email: "procurement@freshstock.id" },
  { label: "Auditor", email: "auditor@freshstock.id" },
];

export default function LoginPage() {
  const router = useRouter();
  const [tab, setTab] = useState<"login" | "register" | "reset">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("admin@freshstock.id");
  const [password, setPassword] = useState("Wms@2026!");
  const [mfaCode, setMfaCode] = useState("");
  const [mfaRequired, setMfaRequired] = useState(false);
  const [resetToken, setResetToken] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault(); setLoading(true); setError(null); setInfo(null);
    const res = await fetch("/api/v1/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, password, ...(mfaRequired ? { mfaCode } : {}) }) }).then((r) => r.json());
    setLoading(false);
    if (!res.success) return setError(res.error?.message || "Login gagal.");
    if (res.data?.mfaRequired) { setMfaRequired(true); setInfo("Masukkan kode 6 digit 2FA."); return; }
    router.push("/dashboard");
  }

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault(); setLoading(true); setError(null);
    const res = await fetch("/api/v1/auth/register", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, email, password }) }).then((r) => r.json());
    setLoading(false);
    if (!res.success) return setError(res.error?.message || "Registrasi gagal.");
    setInfo("Registrasi berhasil. Silakan login."); setTab("login");
  }

  async function handleReset(e: React.FormEvent) {
    e.preventDefault(); setLoading(true); setError(null);
    const res = await fetch("/api/v1/auth/reset-password", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(resetToken && newPassword ? { token: resetToken, newPassword } : { email }) }).then((r) => r.json());
    setLoading(false);
    if (!res.success) return setError(res.error?.message || "Gagal.");
    if (res.data?.demoResetToken) { setResetToken(res.data.demoResetToken); setInfo("Token dibuat. Masukkan sandi baru."); }
    else { setInfo(res.data?.message); setTab("login"); }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-950 px-4 py-10">
      <div className="mb-6 w-full max-w-md"><Link href="/" className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-white"><ArrowLeft className="h-3.5 w-3.5" /> Kembali ke Beranda</Link></div>
      <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl sm:p-8">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-600 font-bold text-white">FS</div>
          <div><h1 className="text-lg font-bold text-white">FreshStock</h1><p className="text-xs text-slate-400">Sistem Manajemen Gudang Makanan</p></div>
        </div>
        <div className="mt-6 grid grid-cols-3 gap-1 rounded-xl bg-slate-950 p-1 text-xs font-medium">
          {[{ id: "login", label: "Masuk", icon: Lock }, { id: "register", label: "Daftar", icon: UserPlus }, { id: "reset", label: "Reset", icon: KeyRound }].map((it) => {
            const Icon = it.icon;
            return <button key={it.id} type="button" onClick={() => { setTab(it.id as "login" | "register" | "reset"); setError(null); setInfo(null); }} className={`flex items-center justify-center gap-1.5 rounded-lg py-2 ${tab === it.id ? "bg-indigo-600 text-white" : "text-slate-400 hover:text-white"}`}><Icon className="h-3.5 w-3.5" /> {it.label}</button>;
          })}
        </div>
        {error && <div className="mt-4 rounded-lg border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-300">{error}</div>}
        {info && <div className="mt-4 rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-3 text-xs text-emerald-300">{info}</div>}

        {tab === "login" && (
          <form onSubmit={handleLogin} className="mt-5 space-y-4">
            <div><label className="block text-xs text-slate-300">Email</label><input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white" /></div>
            <div><label className="block text-xs text-slate-300">Kata Sandi</label><input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white" /></div>
            {mfaRequired && <div><label className="block text-xs text-amber-300">Kode 2FA (6 Digit)</label><input required maxLength={6} value={mfaCode} onChange={(e) => setMfaCode(e.target.value)} className="mt-1 w-full rounded-lg border border-amber-500/50 bg-slate-950 px-3 py-2 text-center font-mono text-white" /></div>}
            <button type="submit" disabled={loading} className="w-full rounded-lg bg-indigo-600 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500">{loading ? "Memverifikasi..." : "Masuk ke SmartStock"}</button>
            <div className="border-t border-slate-800 pt-4">
              <div className="flex items-center gap-1.5 text-[11px] text-slate-400"><ShieldCheck className="h-3.5 w-3.5 text-indigo-400" /> Akun Demo (Sandi: <code className="text-slate-200">Wms@2026!</code>)</div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {DEMO.map((acc) => <button key={acc.email} type="button" onClick={() => { setEmail(acc.email); setPassword("Wms@2026!"); setMfaRequired(false); }} className="rounded-md border border-slate-700 bg-slate-800 px-2.5 py-1 text-[11px] text-slate-300 hover:border-indigo-500 hover:text-white">{acc.label}</button>)}
              </div>
            </div>
          </form>
        )}
        {tab === "register" && (
          <form onSubmit={handleRegister} className="mt-5 space-y-4">
            <input required placeholder="Nama Lengkap" value={name} onChange={(e) => setName(e.target.value)} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white" />
            <input type="email" required placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white" />
            <input type="password" required placeholder="Kata Sandi (min. 8 karakter)" value={password} onChange={(e) => setPassword(e.target.value)} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white" />
            <button type="submit" disabled={loading} className="w-full rounded-lg bg-indigo-600 py-2.5 text-sm font-semibold text-white">Buat Akun Staf Gudang</button>
          </form>
        )}
        {tab === "reset" && (
          <form onSubmit={handleReset} className="mt-5 space-y-4">
            <input type="email" required placeholder="Email Terdaftar" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white" />
            {resetToken && <><input value={resetToken} onChange={(e) => setResetToken(e.target.value)} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-emerald-300" /><input type="password" required placeholder="Kata Sandi Baru" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white" /></>}
            <button type="submit" disabled={loading} className="w-full rounded-lg bg-indigo-600 py-2.5 text-sm font-semibold text-white">{resetToken ? "Simpan Sandi Baru" : "Minta Token Pemulihan"}</button>
          </form>
        )}
      </div>
    </div>
  );
}
