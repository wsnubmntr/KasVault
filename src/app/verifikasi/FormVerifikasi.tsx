"use client";

import { useState, type ChangeEvent } from "react";

import type { HasilVerifikasi } from "@/lib/kripto/tanda-tangan";

const UKURAN_MAKS = 1_000_000;

const PENJELASAN = {
  "kunci-tidak-dikenal": "Laporan ini tidak ditandatangani oleh KasVault.",
  "kunci-dicabut":
    "Kunci laporan ini sudah dicabut. Minta laporan baru dari KasVault.",
  "tanda-tangan-salah": "Isi laporan sudah berubah sejak diterbitkan.",
} as const;

type Hasil = { sah: boolean; judul: string; pesan: string };

const gagal = (pesan: string): Hasil => ({
  sah: false,
  judul: "Laporan tidak dapat diperiksa",
  pesan,
});

async function periksa(berkas: File): Promise<Hasil> {
  if (berkas.size > UKURAN_MAKS) {
    return gagal("Ukuran berkas maksimal 1 MB.");
  }

  const response = await fetch("/api/v1/laporan/verifikasi", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: await berkas.text(),
  });
  const body = await response.json();

  if (response.status === 400 || response.status === 422) {
    return gagal("Berkas ini bukan laporan KasVault yang lengkap.");
  }

  if (!response.ok) {
    return gagal(body.detail ?? "Silakan coba lagi.");
  }

  const data: HasilVerifikasi = body.data;

  return data.sah
    ? {
        sah: true,
        judul: "Laporan asli",
        pesan: `Tanda tangan cocok dengan kunci ${data.kid}.`,
      }
    : {
        sah: false,
        judul: "Laporan tidak sah",
        pesan: PENJELASAN[data.alasan],
      };
}

export default function FormVerifikasi() {
  const [memuat, setMemuat] = useState(false);
  const [hasil, setHasil] = useState<Hasil | null>(null);

  async function pilih(event: ChangeEvent<HTMLInputElement>) {
    const berkas = event.target.files?.[0];

    if (!berkas) return;

    setMemuat(true);
    setHasil(null);

    try {
      setHasil(await periksa(berkas));
    } catch {
      setHasil(gagal("Server tidak dapat dihubungi. Silakan coba lagi."));
    } finally {
      setMemuat(false);
    }
  }

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <label
        htmlFor="laporan"
        className="block text-sm font-medium text-slate-700"
      >
        Berkas laporan (.json)
      </label>

      <input
        id="laporan"
        type="file"
        accept="application/json,.json"
        onChange={pilih}
        disabled={memuat}
        className="mt-2 block w-full rounded-xl border border-slate-300 px-4 py-3 text-sm"
      />

      <div role="status" className="mt-4">
        {memuat && <p className="text-sm text-slate-600">Memeriksa...</p>}

        {hasil && (
          <div
            className={`rounded-xl border p-4 ${hasil.sah ? "border-emerald-200 bg-emerald-50 text-emerald-900" : "border-red-200 bg-red-50 text-red-800"}`}
          >
            <p className="font-semibold">{hasil.judul}</p>
            <p className="mt-1 text-sm">{hasil.pesan}</p>
          </div>
        )}
      </div>
    </section>
  );
}
