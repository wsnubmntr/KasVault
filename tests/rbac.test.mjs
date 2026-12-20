import test from "node:test";
import assert from "node:assert/strict";

import {
  boleh,
  cakupanKas,
  cakupanTransaksi,
  normalisasiIdentitasBetterAuth,
} from "../src/lib/otorisasi.ts";
import {
  skemaAnggotaKas,
  skemaKasIdTransaksi,
} from "../src/lib/skema.ts";

const ADMIN = { id: "admin-1", role: "ADMIN" };
const PENGGUNA = { id: "pengguna-1", role: "PENGGUNA" };

// Salinan harapan matriks akses: [izin, PENGGUNA, ADMIN]
const MATRIKS = [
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

for (const [izin, pengguna, admin] of MATRIKS) {
  test(`matriks ${izin}: PENGGUNA=${pengguna}, ADMIN=${admin}`, () => {
    assert.equal(boleh(PENGGUNA, izin), pengguna);
    assert.equal(boleh(ADMIN, izin), admin);
  });
}

test("deny by default: peran dan izin tak dikenal ditolak", () => {
  for (const role of ["BENDAHARA", "admin", "", null, undefined]) {
    assert.equal(boleh({ role }, "kas:lihat"), false);
  }
  assert.equal(boleh(ADMIN, "kas:hapuss"), false);
  assert.equal(boleh(ADMIN, "toString"), false);
});

test("cakupan: ADMIN semua Kas, selain itu hanya Kas yang diikuti", () => {
  const milikPengguna = { anggota: { some: { userId: "pengguna-1" } } };

  assert.deepEqual(cakupanKas(ADMIN), {});
  assert.deepEqual(cakupanKas(PENGGUNA), milikPengguna);
  assert.deepEqual(cakupanTransaksi(PENGGUNA), { kas: milikPengguna });
  assert.deepEqual(cakupanKas({ id: "x", role: "tidak-dikenal" }), {
    anggota: { some: { userId: "x" } },
  });
});

test("kasId transaksi hanya menerima digit positif canonical", () => {
  for (const invalid of ["", "0", "-1", "1.0", "1e2", "abc", "9007199254740992"]) {
    assert.equal(skemaKasIdTransaksi.safeParse(invalid).success, false);
  }
  assert.equal(skemaKasIdTransaksi.parse("123"), 123);
});

test("email anggota dinormalkan ke huruf kecil dan divalidasi", () => {
  assert.equal(
    skemaAnggotaKas.parse({ kasId: "1", email: " A@Contoh.Test " }).email,
    "a@contoh.test"
  );
  assert.equal(
    skemaAnggotaKas.safeParse({ kasId: "1", email: "bukan-email" }).success,
    false
  );
});

test("session tidak tersedia ditolak", () => {
  assert.equal(normalisasiIdentitasBetterAuth(null), null);
  assert.equal(normalisasiIdentitasBetterAuth(undefined), null);
});

test("session valid dinormalisasi, peran tak dikenal ditolak", () => {
  const sesi = (role) => ({
    session: { id: "session-1", userId: "user-1" },
    user: { id: "user-1", email: "user@contoh.test", name: "Uji", role },
  });

  assert.equal(normalisasiIdentitasBetterAuth(sesi("ADMIN"))?.user.role, "ADMIN");
  assert.equal(
    normalisasiIdentitasBetterAuth(sesi("PENGGUNA"))?.user.role,
    "PENGGUNA"
  );
  assert.equal(normalisasiIdentitasBetterAuth(sesi("BENDAHARA")), null);
  assert.equal(normalisasiIdentitasBetterAuth(sesi(undefined)), null);
});

test("identitas session lama tanpa userId ditolak", () => {
  assert.equal(
    normalisasiIdentitasBetterAuth({
      session: { id: "cookie-sesi-lama" },
      user: { id: "1", email: "a@contoh.test", name: "A", role: "PENGGUNA" },
    }),
    null
  );
});
