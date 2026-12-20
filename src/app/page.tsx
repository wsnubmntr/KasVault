
import { Suspense } from "react";
import { connection } from "next/server";

import Link from "next/link";

import PanelCuaca, { PanelCuacaLoading } from "./components/PanelCuaca";
import GoalCard from "./components/GoalCard";
import {
  mulaiQueryTransaksiDashboard,
  RingkasanKeuanganLoading,
  RingkasanKeuanganPanel,
  TransaksiTerbaruLoading,
  TransaksiTerbaruPanel,
} from "./components/DashboardKeuangan";
import TombolKeluar from "./components/TombolKeluar";
import { keluar } from "./masuk/actions";
import { sesiWajib } from "@/lib/dal";
import { cakupanTransaksi } from "@/lib/otorisasi";

export default function Home() {
  return (
    <Suspense
      fallback={
        <main
          role="status"
          className="flex min-h-screen items-center justify-center bg-slate-50 text-slate-600"
        >
          Memuat Dashboard KasVault...
        </main>
      }
    >
      <DashboardContent />
    </Suspense>
  );
}

async function DashboardContent() {
  // Menunggu request agar tidak dijalankan saat prerendering
  await connection();

  // Memeriksa sesi dan role pengguna
  const sesi = await sesiWajib();

  const dataTransaksi = mulaiQueryTransaksiDashboard(
    cakupanTransaksi(sesi.user)
  );

  // Data tujuan keuangan masih berupa simulasi
  const goals = [
    {
      name: "Liburan Akhir Semester",
      description: "Target dana untuk liburan bersama",
      target: 5000000,
      collected: 3250000,
      deadline: "20 Desember 2026",
      color: "bg-emerald-500",
    },
    {
      name: "Makrab Organisasi",
      description: "Dana kegiatan malam keakraban",
      target: 3000000,
      collected: 1200000,
      deadline: "15 Januari 2027",
      color: "bg-blue-500",
    },
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800">
      <div className="mx-auto flex min-h-screen max-w-[1600px]">
        <aside className="hidden w-64 shrink-0 flex-col border-r border-slate-200 bg-white p-6 md:flex">
          <a href="#beranda" className="flex items-center gap-3">
            <span
              aria-hidden="true"
              className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-600 text-xl font-bold text-white"
            >
              K
            </span>

            <span>
              <span className="block text-xl font-bold text-slate-900">
                KasVault
              </span>
              <span className="text-xs text-slate-600">
                Keuangan organisasi
              </span>
            </span>
          </a>

          <p className="mb-3 mt-10 text-xs font-semibold uppercase tracking-wider text-slate-600">
            Menu utama
          </p>

          <nav aria-label="Navigasi utama" className="space-y-2">
            <a
              href="#beranda"
              aria-current="page"
              className="flex items-center gap-3 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700"
            >
              <span aria-hidden="true">⌂</span>
              Dashboard
            </a>

            <Link
              href="/kas"
              className="flex items-center gap-3 rounded-xl px-4 py-3 text-sm text-slate-600 transition hover:bg-slate-100"
            >
              <span aria-hidden="true">▤</span>
              Kas
            </Link>

            <Link
              href="/transaksi"
              className="flex items-center gap-3 rounded-xl px-4 py-3 text-sm text-slate-600 transition hover:bg-slate-100"
            >
              <span aria-hidden="true">↔</span>
              Transaksi
            </Link>

            <Link
              href="/tujuan"
              className="flex items-center gap-3 rounded-xl px-4 py-3 text-sm text-slate-600 transition hover:bg-slate-100"
            >
              <span aria-hidden="true">◎</span>
              Tujuan Keuangan
            </Link>

            <Link
              href="/verifikasi"
              className="flex items-center gap-3 rounded-xl px-4 py-3 text-sm text-slate-600 transition hover:bg-slate-100"
            >
              <span aria-hidden="true">✓</span>
              Verifikasi Laporan
            </Link>

            <a
              href="#riwayat"
              className="flex items-center gap-3 rounded-xl px-4 py-3 text-sm text-slate-600 transition hover:bg-slate-100"
            >
              <span aria-hidden="true">◷</span>
              Riwayat Aktivitas
            </a>
          </nav>

          <form action={keluar} className="mb-4 mt-auto">
            <button
              type="submit"
              className="flex w-full items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold text-red-600 transition hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
            >
              <span aria-hidden="true">↪</span>
              Keluar
            </button>
          </form>

          <div className="rounded-2xl bg-emerald-50 p-4">
            <p className="text-sm font-semibold text-emerald-900">
              Kas Terjaga,
              <br />
              Organisasi Terpercaya.
            </p>

            <p className="mt-2 text-xs leading-5 text-emerald-800">
              Kelola keuangan bersama dengan lebih transparan.
            </p>
          </div>
        </aside>

        <main
          id="beranda"
          className="min-w-0 flex-1 p-4 sm:p-6 lg:p-8"
        >
          <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-sm text-slate-600">
                Organisasi Mahasiswa
              </p>

              <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                Dashboard KasVault
              </h1>

              <p className="mt-2 text-sm text-slate-600">
                Pantau kas dan capai tujuan organisasi bersama.
              </p>
            </div>

            <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3">
              <span
                aria-hidden="true"
                className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-100 font-bold text-emerald-700"
              >
                {sesi.user.role === "ADMIN" ? "A" : "P"}
              </span>

              <div>
                <p className="text-sm font-semibold text-slate-800">
                  {sesi.user.role === "ADMIN" ? "Admin" : "Pengguna"}
                </p>
                <p className="text-xs text-slate-600">
                  {sesi.user.email}
                </p>
              </div>

              <div className="md:hidden">
                <TombolKeluar />
              </div>
            </div>
          </header>

          <Suspense fallback={<PanelCuacaLoading />}>
            <PanelCuaca />
          </Suspense>

          <Suspense fallback={<RingkasanKeuanganLoading />}>
            <RingkasanKeuanganPanel dataTransaksi={dataTransaksi} />
          </Suspense>

          <section
            id="tujuan"
            aria-labelledby="tujuan-title"
            className="mb-8"
          >
            <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2
                  id="tujuan-title"
                  className="text-lg font-bold text-slate-900"
                >
                  Tujuan Keuangan
                </h2>

                <p className="mt-1 text-sm text-slate-600">
                  Lihat progres pengumpulan dana untuk kegiatan bersama.
                </p>
                <p className="mt-1 text-xs text-amber-700">
                  Data tujuan berikut bersifat simulasi.
                </p>
              </div>

              <span className="rounded-lg bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700">
                Data tujuan simulasi
              </span>
            </div>

            <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
              {goals.map((goal) => (
                <GoalCard key={goal.name} {...goal} />
              ))}
            </div>
          </section>

          <Suspense fallback={<TransaksiTerbaruLoading />}>
            <TransaksiTerbaruPanel dataTransaksi={dataTransaksi} />
          </Suspense>

          <footer className="py-8 text-center text-xs text-slate-600">
            KasVault © 2026 · Kas Terjaga, Organisasi Terpercaya.
          </footer>
        </main>
      </div>
    </div>
  );
}
