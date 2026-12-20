import { createHash, randomUUID } from "node:crypto";

import { prisma } from "../../lib/prisma";

// Batas percobaan login per akun. Melengkapi rateLimit Better Auth, yang hanya
// berlaku untuk endpoint /api/auth dan tidak untuk auth.api pada Server Action.
// Disimpan di tabel RateLimit milik Better Auth, sehingga semua instance server
// memakai hitungan yang sama dan baris lamanya ikut dibersihkan.
export const MAKS_PERCOBAAN = 5;
export const JENDELA_MS = 60_000;

// Email tidak disimpan apa adanya, karena bisa saja bukan milik pengguna.
const kunci = (email: string) =>
  `akun:${createHash("sha256").update(email.trim().toLowerCase()).digest("hex")}`;

// Percobaan dihitung sebelum kata sandi diperiksa dan dalam satu perintah SQL,
// agar permintaan serentak tidak lolos bersama-sama. Mengembalikan false bila
// batas terlampaui. lastRequest berisi awal jendela waktu.
export async function bolehMencobaLogin(email: string, sekarang = Date.now()) {
  const batasLama = sekarang - JENDELA_MS;
  const [{ count }] = await prisma.$queryRaw<{ count: number }[]>`
    INSERT INTO "RateLimit" ("id", "key", "count", "lastRequest")
    VALUES (${randomUUID()}, ${kunci(email)}, 1, ${sekarang}::bigint)
    ON CONFLICT ("key") DO UPDATE SET
      "count" = CASE WHEN "RateLimit"."lastRequest" <= ${batasLama}::bigint
        THEN 1 ELSE "RateLimit"."count" + 1 END,
      "lastRequest" = CASE WHEN "RateLimit"."lastRequest" <= ${batasLama}::bigint
        THEN ${sekarang}::bigint ELSE "RateLimit"."lastRequest" END
    RETURNING "count"`;

  return count <= MAKS_PERCOBAAN;
}

export async function hapusHitunganLogin(email: string) {
  await prisma.rateLimit.deleteMany({ where: { key: kunci(email) } });
}
