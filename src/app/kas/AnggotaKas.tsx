"use client";

import { useActionState, useState } from "react";

import { hapusAnggotaKasAction, tambahAnggotaKasAction } from "./actions";

type Anggota = {
  id: string;
  name: string;
  email: string;
};

type AnggotaKasProps = {
  kasId: number;
  namaKas: string;
  anggota: Anggota[];
};

export default function AnggotaKas({
  kasId,
  namaKas,
  anggota,
}: AnggotaKasProps) {
  const [terbuka, setTerbuka] = useState(false);
  const [tambah, aksiTambah, sedangTambah] = useActionState(
    tambahAnggotaKasAction,
    {}
  );
  const [hapus, aksiHapus, sedangHapus] = useActionState(
    hapusAnggotaKasAction,
    {}
  );
  const pesan = tambah.pesan ?? hapus.pesan;

  if (!terbuka) {
    return (
      <button
        type="button"
        onClick={() => setTerbuka(true)}
        className="rounded-lg border border-blue-200 px-3 py-2 text-sm font-semibold text-blue-700 transition hover:bg-blue-50"
      >
        Anggota ({anggota.length})
      </button>
    );
  }

  return (
    <section
      aria-label={`Anggota ${namaKas}`}
      className="rounded-xl border border-blue-200 bg-blue-50/40 p-4"
    >
      <h3 className="mb-3 font-bold text-slate-900">Anggota Kas</h3>

      {anggota.length === 0 ? (
        <p className="text-sm text-slate-500">Belum ada anggota.</p>
      ) : (
        <ul className="space-y-2">
          {anggota.map((item) => (
            <li
              key={item.id}
              className="flex items-center justify-between gap-3 text-sm"
            >
              <span>
                <span className="block font-semibold text-slate-800">
                  {item.name}
                </span>
                <span className="text-xs text-slate-500">{item.email}</span>
              </span>

              <form action={aksiHapus}>
                <input type="hidden" name="kasId" value={kasId} />
                <input type="hidden" name="userId" value={item.id} />
                <button
                  type="submit"
                  disabled={sedangHapus}
                  aria-label={`Keluarkan ${item.email}`}
                  className="rounded-lg px-2 py-1 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-60"
                >
                  Keluarkan
                </button>
              </form>
            </li>
          ))}
        </ul>
      )}

      <form action={aksiTambah} noValidate className="mt-4 space-y-2">
        <input type="hidden" name="kasId" value={kasId} />
        <label
          htmlFor={`anggota-${kasId}`}
          className="block text-sm font-medium text-slate-700"
        >
          Email akun terdaftar
        </label>
        <input
          id={`anggota-${kasId}`}
          name="email"
          type="email"
          defaultValue={tambah.nilai?.email ?? ""}
          className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2 outline-none focus:border-emerald-600"
        />

        {pesan && (
          <p role="alert" className="text-sm text-red-600">
            {pesan}
          </p>
        )}

        <div className="flex flex-wrap gap-2">
          <button
            type="submit"
            disabled={sedangTambah}
            className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
          >
            {sedangTambah ? "Menambahkan..." : "Tambah Anggota"}
          </button>

          <button
            type="button"
            onClick={() => setTerbuka(false)}
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100"
          >
            Tutup
          </button>
        </div>
      </form>
    </section>
  );
}
