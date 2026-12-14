export const formatIDR = (v: number) => new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(v);
export const formatDateTime = (iso: string | Date | null | undefined) => iso ? new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short" }).format(new Date(iso)) : "-";
export const formatDate = (iso: string | Date | null | undefined) => iso ? new Intl.DateTimeFormat("id-ID", { dateStyle: "medium" }).format(new Date(iso)) : "-";
export function statusBadgeClass(status: string): string {
  if (["approved", "received", "healthy", "low"].includes(status)) return "bg-emerald-50 text-emerald-700 border-emerald-200";
  if (["pending", "pending_approval", "submitted", "medium"].includes(status)) return "bg-amber-50 text-amber-700 border-amber-200";
  if (["rejected", "cancelled", "high", "degraded"].includes(status)) return "bg-rose-50 text-rose-700 border-rose-200";
  return "bg-slate-100 text-slate-700 border-slate-200";
}
