import type { Metadata } from "next";
import Link from "next/link";

import FormRegistrasi from "./FormRegistrasi";

export const metadata: Metadata = {
  title: "Registrasi | KasVault",
  description: "Buat akun KasVault.",
};

export default function HalamanRegistrasi() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
      <section className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <p className="text-sm font-semibold text-emerald-700">
          KasVault
        </p>
        <h1 className="mt-3 text-2xl font-bold text-slate-900">
          Buat akun baru
        </h1>
        <p className="mt-2 text-sm text-slate-500">
          Daftarkan akun untuk mengakses KasVault.
        </p>

        <FormRegistrasi />

        <p className="mt-5 text-center text-xs text-slate-500">
          Sudah memiliki akun?{" "}
          <Link
            href="/masuk"
            className="font-semibold text-emerald-700 hover:text-emerald-800"
          >
            Masuk
          </Link>
        </p>
      </section>
    </main>
  );
}
