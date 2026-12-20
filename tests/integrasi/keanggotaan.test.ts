import { beforeEach, describe, expect, it } from "vitest";

import { auth } from "@/lib/auth";
import { cakupanKas, cakupanTransaksi } from "@/lib/otorisasi";
import { prisma } from "../../lib/prisma";
import { isiDataUji } from "../fixture";

let akun: Awaited<ReturnType<typeof isiDataUji>>;
type Akun = { id: string; role: string };
const sebagai = ({ id, role }: Akun) => ({
  id,
  role: role as "PENGGUNA" | "ADMIN",
});

beforeEach(async () => {
  akun = await isiDataUji();
});

describe("filter keanggotaan pada PostgreSQL", () => {
  const namaKas = async (pengguna: Akun) =>
    (
      await prisma.kas.findMany({
        where: cakupanKas(sebagai(pengguna)),
        orderBy: { id: "asc" },
      })
    ).map(({ nama }) => nama);

  it("pengguna hanya melihat Kas yang diikuti, ADMIN melihat semua", async () => {
    expect(await namaKas(akun.pengguna1)).toEqual(["Kas Uji Himpunan"]);
    expect(await namaKas(akun.pengguna2)).toEqual(["Kas Uji Panitia"]);
    expect(await namaKas(akun.admin)).toEqual([
      "Kas Uji Himpunan",
      "Kas Uji Panitia",
    ]);
  });

  it("Kas milik pengguna lain menghasilkan null walau ID-nya benar", async () => {
    const cari = (pengguna: Akun) =>
      prisma.kas.findFirst({
        where: { id: 9002, ...cakupanKas(sebagai(pengguna)) },
      });

    expect(await cari(akun.pengguna1)).toBeNull();
    expect((await cari(akun.pengguna2))?.nama).toBe("Kas Uji Panitia");
  });

  it("transaksi mengikuti keanggotaan Kas induknya", async () => {
    const transaksi = await prisma.transaksi.findMany({
      where: cakupanTransaksi(sebagai(akun.pengguna1)),
    });

    expect(transaksi.map(({ id }) => id)).toEqual([9101]);
  });
});

describe("masuk dengan Better Auth", () => {
  const masuk = (password: string) =>
    auth.api.signInEmail({
      body: { email: "admin@uji.local", password },
      returnHeaders: true,
    });

  it("sesi yang dibuat membawa peran dari basis data", async () => {
    const { headers } = await masuk(process.env.SANDI_UJI!);
    const cookie = headers.getSetCookie()[0].split(";")[0];
    const sesi = await auth.api.getSession({
      headers: new Headers({ cookie }),
    });

    expect(sesi?.user).toMatchObject({
      email: "admin@uji.local",
      role: "ADMIN",
    });
  });

  it("kata sandi salah ditolak 401 dan tidak membuat sesi", async () => {
    const sebelum = await prisma.session.count();

    await expect(masuk("kata-sandi-yang-salah")).rejects.toMatchObject({
      statusCode: 401,
    });
    expect(await prisma.session.count()).toBe(sebelum);
  });

  it("pendaftar tidak dapat memilih peran ADMIN", async () => {
    const daftar = () =>
      auth.api.signUpEmail({
        body: {
          name: "penyusup",
          email: "penyusup@uji.local",
          password: process.env.SANDI_UJI!,
          role: "ADMIN",
        } as never,
      });

    await daftar().catch(() => {});
    expect(
      await prisma.user.count({
        where: { email: "penyusup@uji.local", role: "ADMIN" },
      })
    ).toBe(0);
  });
});
