import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";

import { sesiWajib } from "@/lib/dal";
import AppNavigation from "../components/AppNavigation";
import PageHeader from "../components/PageHeader";
import FormVerifikasi from "./FormVerifikasi";

export const metadata: Metadata = {
  title: "Verifikasi Laporan | KasVault",
};

export default function VerifikasiPage() {
  return (
    <main className="min-h-screen bg-slate-50 p-4 text-slate-800 sm:p-6 lg:p-8">
      <div className="mx-auto max-w-6xl">
        <Suspense
          fallback={
            <p role="status" className="text-slate-600">
              Memuat halaman verifikasi...
            </p>
          }
        >
          <Isi />
        </Suspense>
      </div>
    </main>
  );
}

async function Isi() {
  await connection();
  const sesi = await sesiWajib();

  return (
    <>
      <AppNavigation role={sesi.user.role} />
      <PageHeader
        title="Verifikasi Laporan"
        description="Periksa apakah laporan Kas asli dan belum diubah sejak diterbitkan."
      />
      <FormVerifikasi />
    </>
  );
}
