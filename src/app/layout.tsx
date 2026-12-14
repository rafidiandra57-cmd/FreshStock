import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "FreshStock — Sistem Manajemen Gudang Makanan",
  description: "Sistem Manajemen Gudang Makanan, Bahan Pangan, dan Distribusi Rantai Dingin (Dry & Cold Storage).",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="id"><body className="min-h-screen antialiased">{children}</body></html>;
}
