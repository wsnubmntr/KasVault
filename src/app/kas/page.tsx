import { Suspense } from "react";
import { connection } from "next/server";

import { prisma } from "../../../lib/prisma";
import { sesiWajib } from "@/lib/dal";
import {
  boleh,
  cakupanKas,
  type PenggunaAplikasi,
} from "@/lib/otorisasi";

import AppNavigation from "../components/AppNavigation";
import PageHeader from "../components/PageHeader";
import KasForm from "./KasForm";
import EditKasForm from "./EditKasForm";
import HapusKasButton from "./HapusKasButton";
import AnggotaKas from "./AnggotaKas";

function formatRupiah(amount: number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount);
}

export default function KasPage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-slate-50 p-8">
          <div className="mx-auto max-w-6xl rounded-2xl bg-white p-6 text-slate-500">
            Memuat halaman kas...
          </div>
        </main>
      }
    >
      <KasPageContent />
    </Suspense>
  );
}

async function KasPageContent() {
  await connection();

  const sesi = await sesiWajib();
  const bolehBuat = boleh(sesi.user, "kas:buat");

  return (
    <main className="min-h-screen bg-slate-50 p-4 text-slate-800 sm:p-6 lg:p-8">
      <div className="mx-auto max-w-6xl">
        <AppNavigation role={sesi.user.role} />

        <div className="mb-8 mt-5">
          <p className="mb-3 text-sm text-slate-500">
            KasVault / Kas
          </p>

          <PageHeader
            title="Pengelolaan Kas"
            description="Kelola data kas dan pantau jumlah transaksi setiap kas."
          />

          <p className="mt-2 text-sm text-slate-500">
            Login sebagai: <span className="font-semibold">{sesi.user.role}</span>
          </p>
        </div>

        {bolehBuat && <KasForm />}

        {!bolehBuat && (
          <p className="mb-5 rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-800">
            Anda masuk sebagai Pengguna. Akses Anda hanya untuk melihat kas yang diikuti.
          </p>
        )}

        <Suspense
          fallback={
            <div
              role="status"
              className="rounded-2xl border border-slate-200 bg-white p-6 text-slate-500"
            >
              Memuat data kas...
            </div>
          }
        >
          <DaftarKas pengguna={sesi.user} />
        </Suspense>
      </div>
    </main>
  );
}

async function DaftarKas({ pengguna }: { pengguna: PenggunaAplikasi }) {
  const bolehUbah = boleh(pengguna, "kas:ubah");
  const bolehHapus = boleh(pengguna, "kas:hapus");
  const bolehKelolaAnggota = boleh(pengguna, "kas:kelola-anggota");
  const adaAksi = bolehUbah || bolehHapus || bolehKelolaAnggota;

  const dataKas = await prisma.kas.findMany({
    where: cakupanKas(pengguna),
    orderBy: {
      id: "asc",
    },
    include: {
      _count: {
        select: {
          transaksi: true,
        },
      },
      // Email anggota hanya diambil untuk peran yang boleh mengelolanya.
      anggota: {
        where: bolehKelolaAnggota ? {} : { userId: pengguna.id },
        select: { user: { select: { id: true, name: true, email: true } } },
        orderBy: { user: { email: "asc" } },
      },
    },
  });

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <div className="mb-6">
        <h2 className="text-lg font-bold text-slate-900">
          Daftar Kas
        </h2>

        <p className="mt-1 text-sm text-slate-500">
          Total {dataKas.length} kas terdaftar.
        </p>
      </div>

      {dataKas.length === 0 ? (
        <p className="rounded-xl bg-slate-50 p-6 text-center text-sm text-slate-500">
          Belum ada data kas.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="px-4 py-3 font-semibold">Nama Kas</th>
                <th className="px-4 py-3 font-semibold">Periode</th>
                <th className="px-4 py-3 font-semibold">Saldo Awal</th>
                <th className="px-4 py-3 font-semibold">Jumlah Transaksi</th>
                <th className="px-4 py-3 font-semibold">Laporan</th>
                {adaAksi && (
                  <th className="px-4 py-3 font-semibold">Aksi</th>
                )}
              </tr>
            </thead>

            <tbody>
              {dataKas.map((kas) => (
                <tr
                  key={kas.id}
                  className="border-b border-slate-100 last:border-0"
                >
                  <td className="px-4 py-4 font-semibold text-slate-900">
                    {kas.nama}
                  </td>

                  <td className="px-4 py-4 text-slate-600">
                    {kas.periode}
                  </td>

                  <td className="px-4 py-4 font-semibold text-emerald-700">
                    {formatRupiah(Number(kas.saldoAwal))}
                  </td>

                  <td className="px-4 py-4 text-slate-600">
                    {kas._count.transaksi} transaksi
                  </td>

                  <td className="px-4 py-4">
                    <a
                      href={`/api/v1/kas/${kas.id}/laporan`}
                      download
                      aria-label={`Unduh laporan bertanda tangan ${kas.nama}`}
                      className="font-semibold text-emerald-700 underline hover:text-emerald-900"
                    >
                      Unduh
                    </a>
                  </td>

                  {adaAksi && (
                    <td className="px-4 py-4">
                      <div className="flex flex-wrap items-start gap-2">
                        {bolehUbah && (
                          <EditKasForm
                            id={kas.id}
                            nama={kas.nama}
                            periode={kas.periode}
                            saldoAwal={String(kas.saldoAwal)}
                          />
                        )}

                        {bolehKelolaAnggota && (
                          <AnggotaKas
                            kasId={kas.id}
                            namaKas={kas.nama}
                            anggota={kas.anggota.map(({ user }) => user)}
                          />
                        )}

                        {bolehHapus && (
                          <HapusKasButton
                            id={kas.id}
                            nama={kas.nama}
                          />
                        )}
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
