"use client";

import { useState } from "react";

import { MATA_UANG, type Kurs } from "@/lib/eksternal/kurs.schema";

type Status =
  | { jenis: "diam" }
  | { jenis: "memuat" }
  | { jenis: "berhasil"; pesan: string }
  | { jenis: "gagal"; pesan: string };

const rupiah = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0,
});

// Mengisi kolom Jumlah (Rp) dari nominal mata uang asing, misalnya dana sponsor.
export default function KonversiKurs({
  saatHasil,
}: {
  saatHasil: (rupiah: number) => void;
}) {
  const [mataUang, setMataUang] = useState<string>(MATA_UANG[0]);
  const [nominal, setNominal] = useState("");
  const [status, setStatus] = useState<Status>({ jenis: "diam" });

  async function konversi() {
    const nilai = Number(nominal);

    if (!Number.isFinite(nilai) || nilai <= 0) {
      setStatus({ jenis: "gagal", pesan: "Isi nominal lebih dari 0." });
      return;
    }

    setStatus({ jenis: "memuat" });

    try {
      const response = await fetch(`/api/v1/kurs?dari=${mataUang}`);
      const body = await response.json();

      if (!response.ok) {
        setStatus({
          jenis: "gagal",
          pesan: body.detail ?? "Kurs belum dapat diambil.",
        });
        return;
      }

      const kurs: Kurs = body.data;
      const hasil = Math.round(nilai * kurs.kurs);

      saatHasil(hasil);

      setStatus({
        jenis: "berhasil",
        pesan: `${nominal} ${kurs.dari} = ${rupiah.format(hasil)} (kurs ${rupiah.format(kurs.kurs)}, ${kurs.tanggal}). Kolom jumlah sudah diisi.`,
      });
    } catch {
      setStatus({
        jenis: "gagal",
        pesan: "Kurs belum dapat diambil. Isi jumlah dalam rupiah secara manual.",
      });
    }
  }

  const memuat = status.jenis === "memuat";

  return (
    <fieldset className="rounded-xl border border-slate-200 p-4">
      <legend className="px-1 text-sm font-medium text-slate-700">
        Konversi mata uang asing (opsional)
      </legend>

      <div className="flex flex-wrap items-center gap-2">
        <input
          type="number"
          min="0"
          step="any"
          aria-label="Nominal mata uang asing"
          value={nominal}
          onChange={(event) => setNominal(event.target.value)}
          placeholder="Contoh: 50"
          className="w-36 rounded-xl border border-slate-300 px-4 py-2 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
        />

        <select
          aria-label="Mata uang asal"
          value={mataUang}
          onChange={(event) => setMataUang(event.target.value)}
          className="rounded-xl border border-slate-300 bg-white px-4 py-2 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
        >
          {MATA_UANG.map((kode) => (
            <option key={kode}>{kode}</option>
          ))}
        </select>

        <button
          type="button"
          onClick={konversi}
          disabled={memuat}
          className="rounded-xl border border-emerald-700 px-4 py-2 text-sm font-semibold text-emerald-700 transition hover:bg-emerald-50 disabled:opacity-60"
        >
          {memuat ? "Mengambil kurs..." : "Konversi ke rupiah"}
        </button>
      </div>

      <p
        role="status"
        className={`mt-2 text-sm ${status.jenis === "gagal" ? "text-red-600" : "text-slate-600"}`}
      >
        {"pesan" in status ? status.pesan : ""}
      </p>
    </fieldset>
  );
}
