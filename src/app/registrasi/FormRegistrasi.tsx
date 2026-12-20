"use client";

import { useActionState, useState } from "react";

import type { StatusForm } from "@/lib/status-form";
import { registrasi } from "./actions";

const statusAwal: StatusForm = {};

export default function FormRegistrasi() {
  const [status, aksi, pending] = useActionState(registrasi, statusAwal);
  const [lihatPassword, setLihatPassword] = useState(false);
  const [lihatKonfirmasi, setLihatKonfirmasi] = useState(false);
  const galat = status.galat;

  const fieldClass =
    "w-full rounded-xl border border-slate-300 px-4 py-3 text-black placeholder:text-slate-400 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100";

  return (
    <form action={aksi} noValidate className="mt-6 space-y-5">
      <div>
        <label
          htmlFor="name"
          className="mb-2 block text-sm font-medium text-slate-700"
        >
          Nama lengkap
        </label>
        <input
          id="name"
          name="name"
          type="text"
          autoComplete="name"
          required
          aria-invalid={Boolean(galat?.name)}
          aria-describedby={galat?.name ? "name-error" : undefined}
          className={fieldClass}
          placeholder="Nama lengkap"
        />
        {galat?.name && (
          <p id="name-error" className="mt-1 text-sm text-red-600">
            {galat.name[0]}
          </p>
        )}
      </div>

      <div>
        <label
          htmlFor="email"
          className="mb-2 block text-sm font-medium text-slate-700"
        >
          Email
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          aria-invalid={Boolean(galat?.email)}
          aria-describedby={galat?.email ? "email-error" : undefined}
          className={fieldClass}
          placeholder="pengguna@contoh.ac.id"
        />
        {galat?.email && (
          <p id="email-error" className="mt-1 text-sm text-red-600">
            {galat.email[0]}
          </p>
        )}
      </div>

      <div>
        <label
          htmlFor="password"
          className="mb-2 block text-sm font-medium text-slate-700"
        >
          Password
        </label>
        <div className="relative">
          <input
            id="password"
            name="password"
            type={lihatPassword ? "text" : "password"}
            autoComplete="new-password"
            required
            aria-invalid={Boolean(galat?.password)}
            aria-describedby={galat?.password ? "password-error" : undefined}
            className={`${fieldClass} pr-12`}
            placeholder="Minimal 8 karakter"
          />
          <button
            type="button"
            onClick={() => setLihatPassword((sebelumnya) => !sebelumnya)}
            aria-label={lihatPassword ? "Sembunyikan password" : "Tampilkan password"}
            aria-pressed={lihatPassword}
            className="absolute inset-y-0 right-0 flex items-center rounded-r-xl px-3 text-slate-500 hover:text-emerald-700"
          >
            {lihatPassword ? "Sembunyikan" : "Tampilkan"}
          </button>
        </div>
        {galat?.password && (
          <p id="password-error" className="mt-1 text-sm text-red-600">
            {galat.password[0]}
          </p>
        )}
      </div>

      <div>
        <label
          htmlFor="confirmPassword"
          className="mb-2 block text-sm font-medium text-slate-700"
        >
          Konfirmasi password
        </label>
        <div className="relative">
          <input
            id="confirmPassword"
            name="confirmPassword"
            type={lihatKonfirmasi ? "text" : "password"}
            autoComplete="new-password"
            required
            aria-invalid={Boolean(galat?.confirmPassword)}
            aria-describedby={
              galat?.confirmPassword ? "confirm-password-error" : undefined
            }
            className={`${fieldClass} pr-12`}
            placeholder="Ulangi password"
          />
          <button
            type="button"
            onClick={() => setLihatKonfirmasi((sebelumnya) => !sebelumnya)}
            aria-label={
              lihatKonfirmasi
                ? "Sembunyikan konfirmasi password"
                : "Tampilkan konfirmasi password"
            }
            aria-pressed={lihatKonfirmasi}
            className="absolute inset-y-0 right-0 flex items-center rounded-r-xl px-3 text-slate-500 hover:text-emerald-700"
          >
            {lihatKonfirmasi ? "Sembunyikan" : "Tampilkan"}
          </button>
        </div>
        {galat?.confirmPassword && (
          <p
            id="confirm-password-error"
            className="mt-1 text-sm text-red-600"
          >
            {galat.confirmPassword[0]}
          </p>
        )}
      </div>

      {status.pesan && (
        <p
          role="alert"
          className="rounded-lg bg-red-50 p-3 text-sm text-red-700"
        >
          {status.pesan}
        </p>
      )}

      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-xl bg-emerald-700 px-5 py-3 font-semibold text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {pending ? "Mendaftarkan..." : "Buat akun"}
      </button>
    </form>
  );
}
