import { expect, it } from "vitest";

import { boleh, type Izin, type RoleAplikasi } from "@/lib/otorisasi";

// Satu baris matriks akses di docs/keamanan.md = satu kasus uji per peran.
const MATRIKS: [Izin, PENGGUNA: boolean, ADMIN: boolean][] = [
  ["kas:lihat", true, true],
  ["kas:kelola-semua", false, true],
  ["kas:buat", false, true],
  ["kas:ubah", false, true],
  ["kas:hapus", false, true],
  ["kas:kelola-anggota", false, true],
  ["transaksi:lihat", true, true],
  ["transaksi:buat", true, true],
  ["transaksi:ubah", false, true],
  ["transaksi:hapus", false, true],
  ["tujuan:buat", false, true],
  ["pengguna:lihat", false, true],
];

it.each(
  MATRIKS.flatMap(([izin, pengguna, admin]): [RoleAplikasi, Izin, boolean][] => [
    ["PENGGUNA", izin, pengguna],
    ["ADMIN", izin, admin],
  ])
)("%s, izin %s: %s", (role, izin, hasil) => {
  expect(boleh({ role }, izin)).toBe(hasil);
});

it("izin yang tidak terdaftar ditolak, termasuk untuk ADMIN", () => {
  expect(boleh({ role: "ADMIN" }, "kas:bakar" as Izin)).toBe(false);
});
