import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/server", () => ({ connection: vi.fn() }));
vi.mock("@/lib/dal", () => ({ ambilSesi: vi.fn() }));
vi.mock("../../lib/prisma", () => ({
  prisma: { kas: { findFirst: vi.fn() } },
}));

import { ambilSesi } from "@/lib/dal";
import { buatBundel, rotasiKunci } from "@/lib/kripto/gudang-kunci";
import { Prisma } from "../../generated/prisma/client";
import { prisma } from "../../lib/prisma";
import { GET as ambilLaporan } from "../../src/app/api/v1/kas/[id]/laporan/route";
import { GET as ambilKunciPublik } from "../../src/app/api/v1/kunci-publik/route";
import { GET as ambilKurs } from "../../src/app/api/v1/kurs/route";
import { POST as periksaLaporan } from "../../src/app/api/v1/laporan/verifikasi/route";

const sandi = "sandi-khusus-pengujian";
let direktori = "";

const rupiah = (nilai: number) => new Prisma.Decimal(nilai);
const transaksi = (jenis: "PEMASUKAN" | "PENGELUARAN", jumlah: number) => ({
  id: jumlah,
  tanggal: new Date("2026-12-01T00:00:00Z"),
  jenis,
  deskripsi: "Iuran uji",
  kategori: "Iuran",
  jumlah: rupiah(jumlah),
  nomorBukti: `TRX-${jumlah}`,
  kasId: 1,
  createdById: null,
});

const unduh = (id = "1") =>
  ambilLaporan(new Request("http://localhost/"), {
    params: Promise.resolve({ id }),
  });
const periksa = (dokumen: unknown) =>
  periksaLaporan(
    new Request("http://localhost/", {
      method: "POST",
      body: JSON.stringify(dokumen),
    })
  );
const kurs = (kueri: string) =>
  ambilKurs(new Request(`http://localhost/api/v1/kurs?${kueri}`));
const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  direktori = mkdtempSync(join(tmpdir(), "kasvault-laporan-"));
  rotasiKunci({ direktori, sandi });
  vi.stubEnv("KUNCI_BUNDEL", "");
  vi.stubEnv("KUNCI_DIR", direktori);
  vi.stubEnv("KUNCI_SANDI", sandi);
  vi.stubGlobal("fetch", fetchMock);
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.mocked(ambilSesi).mockResolvedValue({
    session: { id: "sesi", userId: "u-ani" },
    user: {
      id: "u-ani",
      email: "ani@contoh.test",
      name: "Ani",
      role: "PENGGUNA",
    },
  });
  // Tiruan mengembalikan relasi yang diminta rute lewat include.
  vi.mocked(prisma.kas.findFirst).mockResolvedValue({
    id: 1,
    nama: "Kas Uji",
    periode: "2026/2027",
    saldoAwal: rupiah(100000),
    dibuatPada: new Date(),
    transaksi: [transaksi("PEMASUKAN", 50000), transaksi("PENGELUARAN", 20000)],
  } as never);
});

afterEach(() => {
  rmSync(direktori, { recursive: true, force: true });
  fetchMock.mockReset();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("alur laporan bertanda tangan", () => {
  it("laporan yang diunduh lolos verifikasi dan saldonya benar", async () => {
    const response = await unduh();
    const dokumen = await response.json();

    expect(response.status).toBe(200);
    expect(dokumen.isi).toMatchObject({
      totalPemasukan: "50000.00",
      totalPengeluaran: "20000.00",
      saldoAkhir: "130000.00",
    });

    const hasil = await periksa(dokumen);
    expect(hasil.status).toBe(200);
    expect((await hasil.json()).data.sah).toBe(true);
  });

  it("laporan yang saldonya diubah dinyatakan tidak sah", async () => {
    const dokumen = await (await unduh()).json();
    dokumen.isi.saldoAkhir = "930000.00";

    expect((await (await periksa(dokumen)).json()).data).toEqual({
      sah: false,
      alasan: "tanda-tangan-salah",
    });
  });

  it("tanpa sesi menghasilkan 401 pada unduhan dan verifikasi", async () => {
    vi.mocked(ambilSesi).mockResolvedValue(null);

    expect((await unduh()).status).toBe(401);
    expect((await periksa({})).status).toBe(401);
  });

  it("Kas di luar keanggotaan menghasilkan 404", async () => {
    vi.mocked(prisma.kas.findFirst).mockResolvedValue(null);

    expect((await unduh()).status).toBe(404);
    expect(prisma.kas.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 1, anggota: { some: { userId: "u-ani" } } },
      })
    );
  });

  it("tanpa kunci aktif, laporan tidak dikirim (503)", async () => {
    vi.stubEnv("KUNCI_DIR", join(direktori, "kosong"));
    const response = await unduh();

    expect(response.status).toBe(503);
    expect(response.headers.get("content-type")).toBe(
      "application/problem+json"
    );
    expect(await response.text()).not.toContain(direktori);
  });

  it("KUNCI_BUNDEL bekerja tanpa folder kunci dan privatnya terenkripsi", async () => {
    const bundel = buatBundel(direktori);
    vi.stubEnv("KUNCI_BUNDEL", bundel);
    vi.stubEnv("KUNCI_DIR", "");

    const dokumen = await (await unduh()).json();
    expect((await (await periksa(dokumen)).json()).data.sah).toBe(true);
    expect(Buffer.from(bundel, "base64").toString()).toContain(
      "BEGIN ENCRYPTED PRIVATE KEY"
    );

    const publik = await (await ambilKunciPublik()).text();
    expect(publik).not.toContain("PRIVATE");
  });

  it("KUNCI_BUNDEL yang rusak atau sandinya salah menghasilkan 503", async () => {
    vi.stubEnv("KUNCI_BUNDEL", "bukan-bundel");
    expect((await unduh()).status).toBe(503);

    vi.stubEnv("KUNCI_BUNDEL", buatBundel(direktori));
    vi.stubEnv("KUNCI_SANDI", "sandi-yang-salah-sekali");
    expect((await unduh()).status).toBe(503);
  });

  it("dokumen yang tidak lengkap menghasilkan 422", async () => {
    expect((await periksa({ versi: 1 })).status).toBe(422);
  });

  it("endpoint kunci publik tidak memuat kunci privat", async () => {
    const teks = await (await ambilKunciPublik()).text();

    expect(teks).toContain("BEGIN PUBLIC KEY");
    expect(teks).not.toContain("PRIVATE");
  });
});

describe("GET /api/v1/kurs", () => {
  it("mengembalikan kurs dari layanan", async () => {
    fetchMock.mockResolvedValue(
      Response.json({ date: "2026-12-18", rates: { IDR: 18420 } })
    );
    const response = await kurs("dari=USD");

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      data: { dari: "USD", ke: "IDR", kurs: 18420, tanggal: "2026-12-18" },
    });
  });

  it("menolak mata uang yang tidak didukung tanpa memanggil layanan", async () => {
    expect((await kurs("dari=XYZ")).status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("tanpa sesi menghasilkan 401", async () => {
    vi.mocked(ambilSesi).mockResolvedValue(null);
    expect((await kurs("dari=USD")).status).toBe(401);
  });

  it.each([
    ["layanan galat", () => Promise.resolve(new Response("", { status: 500 }))],
    ["isi tidak sesuai", () => Promise.resolve(Response.json({ rates: {} }))],
    ["waktu habis", () => Promise.reject(new DOMException("", "TimeoutError"))],
  ])("%s menghasilkan 503", async (_nama, jawab) => {
    fetchMock.mockImplementation(jawab);
    const response = await kurs("dari=USD");

    expect(response.status).toBe(503);
    expect((await response.json()).title).toBe("Layanan kurs tidak tersedia");
  });
});
