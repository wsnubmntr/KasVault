import Link from "next/link";

import StatCard from "./StatCard";
import { prisma } from "../../../lib/prisma";
import type { Prisma } from "../../../generated/prisma/client";

async function queryTransaksiDashboard(where: Prisma.TransaksiWhereInput) {
  return prisma.transaksi.findMany({
    where,
    orderBy: {
      tanggal: "desc",
    },
  });
}

export type PromiseTransaksiDashboard = ReturnType<
  typeof queryTransaksiDashboard
>;

export function mulaiQueryTransaksiDashboard(
  where: Prisma.TransaksiWhereInput
): PromiseTransaksiDashboard {
  return queryTransaksiDashboard(where);
}

function formatRupiah(amount: number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount);
}

type PanelKeuanganProps = {
  dataTransaksi: PromiseTransaksiDashboard;
};

export async function RingkasanKeuanganPanel({
  dataTransaksi,
}: PanelKeuanganProps) {
  const transaksi = await dataTransaksi;
  const totalIncome = transaksi
    .filter((item) => item.jenis === "PEMASUKAN")
    .reduce((total, item) => total + Number(item.jumlah), 0);
  const totalExpense = transaksi
    .filter((item) => item.jenis === "PENGELUARAN")
    .reduce((total, item) => total + Number(item.jumlah), 0);
  const balance = totalIncome - totalExpense;

  return (
    <section aria-labelledby="ringkasan-title" className="mb-8">
      <div className="mb-4">
        <h2
          id="ringkasan-title"
          className="text-lg font-bold text-slate-900"
        >
          Ringkasan Keuangan
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Ringkasan berdasarkan data transaksi PostgreSQL.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Saldo Kas"
          value={formatRupiah(balance)}
          description="Selisih pemasukan dan pengeluaran"
          icon="◇"
          color="bg-emerald-100 text-emerald-700"
        />
        <StatCard
          title="Total Pemasukan"
          value={formatRupiah(totalIncome)}
          description="Dari seluruh transaksi pemasukan"
          icon="↓"
          color="bg-blue-100 text-blue-700"
        />
        <StatCard
          title="Total Pengeluaran"
          value={formatRupiah(totalExpense)}
          description="Dari seluruh transaksi pengeluaran"
          icon="↑"
          color="bg-orange-100 text-orange-700"
        />
        <StatCard
          title="Anggota Organisasi"
          value="Belum tersedia"
          description="Data anggota belum tersedia"
          icon="♧"
          color="bg-violet-100 text-violet-700"
        />
      </div>
    </section>
  );
}

export function RingkasanKeuanganLoading() {
  return (
    <section
      role="status"
      aria-label="Memuat ringkasan keuangan"
      aria-busy="true"
      className="mb-8"
    >
      <div className="mb-4 h-14 animate-pulse rounded-lg bg-slate-200" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <div
            key={index}
            className="h-36 animate-pulse rounded-2xl border border-slate-200 bg-white"
          />
        ))}
      </div>
    </section>
  );
}

export async function TransaksiTerbaruPanel({
  dataTransaksi,
}: PanelKeuanganProps) {
  const transaksiTerbaru = (await dataTransaksi).slice(0, 5).map((transaksi) => ({
    id: transaksi.id,
    description: transaksi.deskripsi,
    category: transaksi.kategori,
    date: new Intl.DateTimeFormat("id-ID", {
      day: "numeric",
      month: "short",
      year: "numeric",
    }).format(transaksi.tanggal),
    amount: Number(transaksi.jumlah),
    type:
      transaksi.jenis === "PEMASUKAN"
        ? "Pemasukan"
        : "Pengeluaran",
  }));

  return (
    <section
      id="transaksi"
      aria-labelledby="transaksi-title"
      className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-5">
        <div>
          <h2
            id="transaksi-title"
            className="text-lg font-bold text-slate-900"
          >
            Transaksi Terbaru
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Catatan pemasukan dan pengeluaran organisasi.
          </p>
        </div>
        <Link
          href="/transaksi"
          className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
        >
          Lihat transaksi
        </Link>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[600px] text-left text-sm">
          <caption className="sr-only">
            Daftar transaksi keuangan terbaru
          </caption>
          <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-600">
            <tr>
              <th scope="col" className="px-5 py-4 font-semibold">
                Transaksi
              </th>
              <th scope="col" className="px-5 py-4 font-semibold">
                Kategori
              </th>
              <th scope="col" className="px-5 py-4 font-semibold">
                Tanggal
              </th>
              <th
                scope="col"
                className="px-5 py-4 text-right font-semibold"
              >
                Jumlah
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {transaksiTerbaru.length > 0 ? (
              transaksiTerbaru.map((transaksi) => (
                <tr key={transaksi.id} className="hover:bg-slate-50">
                  <th
                    scope="row"
                    className="px-5 py-4 font-medium text-slate-800"
                  >
                    {transaksi.description}
                  </th>
                  <td className="px-5 py-4 text-slate-600">
                    {transaksi.category}
                  </td>
                  <td className="whitespace-nowrap px-5 py-4 text-slate-600">
                    {transaksi.date}
                  </td>
                  <td
                    className={`whitespace-nowrap px-5 py-4 text-right font-semibold ${
                      transaksi.type === "Pemasukan"
                        ? "text-emerald-700"
                        : "text-red-600"
                    }`}
                  >
                    {transaksi.type === "Pemasukan" ? "+" : "−"}
                    {formatRupiah(transaksi.amount)}
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td
                  colSpan={4}
                  className="px-5 py-8 text-center text-slate-500"
                >
                  Belum ada transaksi yang tercatat.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div
        id="riwayat"
        className="border-t border-slate-100 bg-slate-50 px-5 py-4"
      >
        <p className="text-xs leading-5 text-slate-600">
          <span className="font-semibold text-slate-700">
            Transparansi kas:
          </span>{" "}
          Riwayat aktivitas dan verifikasi perubahan transaksi akan
          dikembangkan pada tahap berikutnya. Data transaksi pada Dashboard
          diambil langsung dari database PostgreSQL.
        </p>
      </div>
    </section>
  );
}

export function TransaksiTerbaruLoading() {
  return (
    <section
      role="status"
      aria-label="Memuat transaksi terbaru"
      aria-busy="true"
      className="overflow-hidden rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
    >
      <div className="mb-6 h-8 w-48 animate-pulse rounded-lg bg-slate-200" />
      <div className="space-y-4">
        {Array.from({ length: 3 }, (_, index) => (
          <div
            key={index}
            className="h-10 animate-pulse rounded-xl bg-slate-100"
          />
        ))}
      </div>
    </section>
  );
}
