import { beforeEach, describe, expect, it } from "vitest";

import { prisma } from "../../lib/prisma";
import {
  bolehMencobaLogin,
  hapusHitunganLogin,
  JENDELA_MS,
  MAKS_PERCOBAAN,
} from "@/lib/batas-login";

beforeEach(async () => {
  await prisma.rateLimit.deleteMany();
});

// Serentak, agar perlombaan antar-permintaan ikut teruji.
const habiskan = (email: string, waktu: number) =>
  Promise.all(
    Array.from({ length: MAKS_PERCOBAAN }, () =>
      bolehMencobaLogin(email, waktu)
    )
  );

describe("batas percobaan login per akun", () => {
  it("menolak percobaan keenam, termasuk dengan huruf besar", async () => {
    expect(await habiskan("a@contoh.test", 0)).toEqual(Array(5).fill(true));
    expect(await bolehMencobaLogin("A@Contoh.test ", 1)).toBe(false);
    expect(await bolehMencobaLogin("lain@contoh.test", 1)).toBe(true);
  });

  it("dua puluh percobaan serentak hanya meloloskan lima", async () => {
    const hasil = await Promise.all(
      Array.from({ length: 20 }, () => bolehMencobaLogin("d@contoh.test"))
    );

    expect(hasil.filter(Boolean)).toHaveLength(MAKS_PERCOBAAN);
  });

  it("terbuka lagi setelah jendela waktu berakhir", async () => {
    await habiskan("b@contoh.test", 0);
    expect(await bolehMencobaLogin("b@contoh.test", JENDELA_MS - 1)).toBe(false);
    expect(await bolehMencobaLogin("b@contoh.test", JENDELA_MS)).toBe(true);
  });

  it("login berhasil menghapus hitungan", async () => {
    await habiskan("c@contoh.test", 0);
    await hapusHitunganLogin("c@contoh.test");
    expect(await bolehMencobaLogin("c@contoh.test", 1)).toBe(true);
  });

  it("email tidak tersimpan di basis data", async () => {
    await bolehMencobaLogin("rahasia@contoh.test");
    const [baris] = await prisma.rateLimit.findMany();

    expect(baris.key).toMatch(/^akun:[0-9a-f]{64}$/);
  });
});
