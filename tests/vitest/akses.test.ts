import { randomUUID } from "node:crypto";
import {
  afterAll,
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

// Hanya sesi yang ditiru. Matriks izin, cakupan, validasi, dan kueri tetap asli.
vi.mock("server-only", () => ({}));
vi.mock("@/lib/dal", () => ({ ambilSesi: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: (path: string) => {
    throw new Error(`REDIRECT:${path}`);
  },
}));

import { ambilSesi } from "@/lib/dal";
import type { RoleAplikasi } from "@/lib/otorisasi";
import type { StatusForm } from "@/lib/status-form";
import { prisma } from "../../lib/prisma";
import { GET as daftarKas, POST as buatKas } from "../../src/app/api/v1/kas/route";
import {
  DELETE as hapusKas,
  GET as detailKas,
  PATCH as ubahKas,
} from "../../src/app/api/v1/kas/[id]/route";
import { GET as daftarTransaksi } from "../../src/app/api/v1/kas/[id]/transaksi/route";
import { GET as daftarPengguna } from "../../src/app/api/v1/pengguna/route";
import {
  hapusAnggotaKasAction,
  hapusKasAction,
  tambahAnggotaKasAction,
  tambahKasAction,
  ubahKasAction,
} from "../../src/app/kas/actions";
import {
  hapusTransaksiAction,
  tambahTransaksiAction,
  ubahTransaksiAction,
} from "../../src/app/transaksi/actions";

// A anggota Kas uji, B bukan anggota, ADMIN mengelola semua Kas.
type Pelaku = "tamu" | "A" | "B" | "ADMIN";

const MASUK_DULU = "Silakan masuk terlebih dahulu.";
const DITOLAK = "Akses ditolak.";

let prefix = "";
let kasId = 0;
let transaksiId = 0;

const idPengguna = (pelaku: Pelaku) => `${prefix}-${pelaku.toLowerCase()}`;
const emailPengguna = (pelaku: Pelaku) => `${idPengguna(pelaku)}@contoh.test`;
const peran = (pelaku: Pelaku): RoleAplikasi =>
  pelaku === "ADMIN" ? "ADMIN" : "PENGGUNA";

function sebagai(pelaku: Pelaku) {
  vi.mocked(ambilSesi).mockResolvedValue(
    pelaku === "tamu"
      ? null
      : {
          session: { id: `sesi-${pelaku}`, userId: idPengguna(pelaku) },
          user: {
            id: idPengguna(pelaku),
            email: emailPengguna(pelaku),
            name: pelaku,
            role: peran(pelaku),
          },
        }
  );
}

const ctx = () => ({ params: Promise.resolve({ id: String(kasId) }) });

function permintaan(method = "GET", body?: unknown) {
  return new Request("http://localhost/api/v1/kas", {
    method,
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
}

function formulir(isi: Record<string, string | number>) {
  const fd = new FormData();
  for (const [kunci, nilai] of Object.entries(isi)) {
    fd.set(kunci, String(nilai));
  }
  return fd;
}

// Server Action yang berhasil memanggil redirect(); samakan jadi satu string.
async function hasilAksi(aksi: Promise<StatusForm>): Promise<string> {
  try {
    return (await aksi).pesan ?? "BERHASIL";
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("REDIRECT:")) {
      return "BERHASIL";
    }
    throw error;
  }
}

const isiTransaksi = {
  description: "Transaksi uji akses",
  amount: "100",
  type: "Pemasukan",
  category: "Iuran",
};

beforeEach(async () => {
  prefix = `uji-akses-${randomUUID()}`;

  await prisma.user.createMany({
    data: (["A", "B", "ADMIN"] as const).map((pelaku) => ({
      id: idPengguna(pelaku),
      name: pelaku,
      email: emailPengguna(pelaku),
      role: peran(pelaku),
    })),
  });

  const kas = await prisma.kas.create({
    data: {
      nama: `${prefix}-kas`,
      periode: "2026/2027",
      saldoAwal: "1000",
      anggota: { create: { userId: idPengguna("A") } },
    },
  });
  kasId = kas.id;

  const transaksi = await prisma.transaksi.create({
    data: {
      jenis: "PEMASUKAN",
      deskripsi: "Transaksi awal",
      jumlah: "500",
      nomorBukti: `${prefix}-trx`,
      kasId,
    },
  });
  transaksiId = transaksi.id;
});

// Hanya menghapus data yang dibuat berkas uji ini.
afterEach(async () => {
  await prisma.transaksi.deleteMany({
    where: { kas: { nama: { startsWith: prefix } } },
  });
  await prisma.kas.deleteMany({ where: { nama: { startsWith: prefix } } });
  await prisma.user.deleteMany({ where: { id: { startsWith: prefix } } });
});

afterAll(() => prisma.$disconnect());

describe("Route Handler: matriks akses", () => {
  it.each<[Pelaku, number]>([
    ["tamu", 401],
    ["B", 404],
    ["A", 200],
    ["ADMIN", 200],
  ])("GET detail dan transaksi Kas (IDOR) sebagai %s: %i", async (p, status) => {
    sebagai(p);
    expect((await detailKas(permintaan(), ctx())).status).toBe(status);
    expect((await daftarTransaksi(permintaan(), ctx())).status).toBe(status);
  });

  it.each<[Pelaku, number]>([
    ["B", 0],
    ["A", 1],
    ["ADMIN", 1],
  ])("GET daftar Kas sebagai %s memuat %i Kas uji", async (p, jumlah) => {
    sebagai(p);
    const url = `http://localhost/api/v1/kas?nama=${prefix}`;
    const body = await (await daftarKas(new Request(url))).json();
    expect(body.data).toHaveLength(jumlah);
    expect(body.meta.total).toBe(jumlah);
  });

  it.each<[Pelaku, number]>([
    ["tamu", 401],
    ["A", 403],
    ["ADMIN", 201],
  ])("POST Kas sebagai %s: %i", async (p, status) => {
    sebagai(p);
    const response = await buatKas(
      permintaan("POST", {
        nama: `${prefix}-baru`,
        periode: "2026/2027",
        saldoAwal: "1",
      })
    );
    expect(response.status).toBe(status);
    expect(
      await prisma.kas.count({ where: { nama: `${prefix}-baru` } })
    ).toBe(status === 201 ? 1 : 0);
  });

  it.each<[Pelaku, number]>([
    ["tamu", 401],
    ["A", 403],
    ["B", 403],
    ["ADMIN", 200],
  ])("PATCH Kas sebagai %s: %i", async (p, status) => {
    sebagai(p);
    const response = await ubahKas(
      permintaan("PATCH", { periode: "2030" }),
      ctx()
    );
    expect(response.status).toBe(status);
    const kas = await prisma.kas.findUniqueOrThrow({ where: { id: kasId } });
    expect(kas.periode).toBe(status === 200 ? "2030" : "2026/2027");
  });

  it.each<[Pelaku, number]>([
    ["tamu", 401],
    ["A", 403],
    ["B", 403],
    ["ADMIN", 204],
  ])("DELETE Kas sebagai %s: %i", async (p, status) => {
    await prisma.transaksi.delete({ where: { id: transaksiId } });
    sebagai(p);
    expect((await hapusKas(permintaan("DELETE"), ctx())).status).toBe(status);
    expect(await prisma.kas.count({ where: { id: kasId } })).toBe(
      status === 204 ? 0 : 1
    );
  });

  it.each<[Pelaku, number]>([
    ["tamu", 401],
    ["A", 403],
    ["ADMIN", 200],
  ])("GET /api/v1/pengguna sebagai %s: %i", async (p, status) => {
    sebagai(p);
    const response = await daftarPengguna();
    const body = await response.json();
    expect(response.status).toBe(status);

    if (status === 200) {
      for (const pengguna of body.data) {
        expect(Object.keys(pengguna).sort()).toEqual([
          "email",
          "id",
          "name",
          "role",
        ]);
      }
    } else {
      expect(response.headers.get("Content-Type")).toContain(
        "application/problem+json"
      );
      expect(body.data).toBeUndefined();
    }
  });
});

describe("Server Action transaksi dipanggil langsung", () => {
  it.each<[Pelaku, string, number]>([
    ["tamu", MASUK_DULU, 1],
    ["B", "Kas tidak ditemukan.", 1],
    ["A", "BERHASIL", 2],
    ["ADMIN", "BERHASIL", 2],
  ])("tambah (IDOR kasId) sebagai %s: %s", async (p, pesan, jumlah) => {
    sebagai(p);
    const fd = formulir({ ...isiTransaksi, kasId });
    expect(await hasilAksi(tambahTransaksiAction({}, fd))).toBe(pesan);
    expect(await prisma.transaksi.count({ where: { kasId } })).toBe(jumlah);
  });

  it("createdById selalu dari sesi, bukan dari formulir", async () => {
    sebagai("A");
    const fd = formulir({
      ...isiTransaksi,
      kasId,
      createdById: idPengguna("B"),
    });
    await hasilAksi(tambahTransaksiAction({}, fd));
    const baru = await prisma.transaksi.findFirstOrThrow({
      where: { kasId, id: { not: transaksiId } },
    });
    expect(baru.createdById).toBe(idPengguna("A"));
  });

  it.each<[Pelaku, string]>([
    ["tamu", MASUK_DULU],
    ["A", DITOLAK],
    ["B", DITOLAK],
    ["ADMIN", "BERHASIL"],
  ])("ubah lalu hapus sebagai %s: %s", async (p, pesan) => {
    sebagai(p);
    const berhasil = pesan === "BERHASIL";
    const fd = formulir({ ...isiTransaksi, id: transaksiId });

    expect(await hasilAksi(ubahTransaksiAction({}, fd))).toBe(pesan);
    const setelahUbah = await prisma.transaksi.findUniqueOrThrow({
      where: { id: transaksiId },
    });
    expect(setelahUbah.deskripsi).toBe(
      berhasil ? isiTransaksi.description : "Transaksi awal"
    );

    expect(await hasilAksi(hapusTransaksiAction({}, fd))).toBe(pesan);
    expect(await prisma.transaksi.count({ where: { id: transaksiId } })).toBe(
      berhasil ? 0 : 1
    );
  });
});

describe("Server Action Kas dan anggota dipanggil langsung", () => {
  it.each<[Pelaku, string]>([
    ["tamu", MASUK_DULU],
    ["A", DITOLAK],
    ["ADMIN", "BERHASIL"],
  ])("tambah, ubah, dan hapus Kas sebagai %s: %s", async (p, pesan) => {
    await prisma.transaksi.delete({ where: { id: transaksiId } });
    sebagai(p);
    const berhasil = pesan === "BERHASIL";
    const isi = { periode: "2031", saldoAwal: "5" };

    expect(
      await hasilAksi(
        tambahKasAction({}, formulir({ ...isi, nama: `${prefix}-aksi` }))
      )
    ).toBe(pesan);
    expect(
      await prisma.kas.count({ where: { nama: `${prefix}-aksi` } })
    ).toBe(berhasil ? 1 : 0);

    expect(
      await hasilAksi(
        ubahKasAction({}, formulir({ ...isi, id: kasId, nama: `${prefix}-kas` }))
      )
    ).toBe(pesan);
    const kas = await prisma.kas.findUniqueOrThrow({ where: { id: kasId } });
    expect(kas.periode).toBe(berhasil ? "2031" : "2026/2027");

    expect(await hasilAksi(hapusKasAction({}, formulir({ id: kasId })))).toBe(
      pesan
    );
    expect(await prisma.kas.count({ where: { id: kasId } })).toBe(
      berhasil ? 0 : 1
    );
  });

  it.each<[Pelaku, string]>([
    ["tamu", MASUK_DULU],
    ["B", DITOLAK],
    ["ADMIN", "BERHASIL"],
  ])("tambah dan keluarkan anggota sebagai %s: %s", async (p, pesan) => {
    sebagai(p);
    const berhasil = pesan === "BERHASIL";
    const anggota = (pelaku: Pelaku) =>
      prisma.kasAnggota.count({
        where: { kasId, userId: idPengguna(pelaku) },
      });

    expect(
      await hasilAksi(
        tambahAnggotaKasAction({}, formulir({ kasId, email: emailPengguna("B") }))
      )
    ).toBe(pesan);
    expect(await anggota("B")).toBe(berhasil ? 1 : 0);

    expect(
      await hasilAksi(
        hapusAnggotaKasAction({}, formulir({ kasId, userId: idPengguna("A") }))
      )
    ).toBe(pesan);
    expect(await anggota("A")).toBe(berhasil ? 0 : 1);
  });

  it("menolak email yang belum terdaftar", async () => {
    sebagai("ADMIN");
    const fd = formulir({ kasId, email: `${prefix}-x@contoh.test` });
    expect(await hasilAksi(tambahAnggotaKasAction({}, fd))).toBe(
      "Akun dengan email tersebut belum terdaftar."
    );
  });
});
