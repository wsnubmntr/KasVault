import { beforeEach, describe, expect, it, vi } from "vitest";

// Sesi, Prisma, dan Next.js ditiru, sehingga tidak perlu login atau basis data.
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("@/lib/dal", () => ({ ambilSesi: vi.fn() }));
vi.mock("../../lib/prisma", () => ({
  prisma: { kas: { findFirst: vi.fn() }, transaksi: { create: vi.fn() } },
}));

import { ambilSesi } from "@/lib/dal";
import { prisma } from "../../lib/prisma";
import { tambahTransaksiAction } from "../../src/app/transaksi/actions";

const isi = {
  kasId: "1",
  description: "Iuran anggota",
  amount: "50000",
  type: "Pemasukan",
  category: "Iuran",
};

function kirim(ubahan: Record<string, string> = {}) {
  const formulir = new FormData();
  for (const [kunci, nilai] of Object.entries({ ...isi, ...ubahan })) {
    formulir.set(kunci, nilai);
  }
  return tambahTransaksiAction({}, formulir);
}

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.mocked(ambilSesi).mockResolvedValue({
    session: { id: "s-1", userId: "u-1" },
    user: { id: "u-1", email: "u1@uji.local", name: "U1", role: "PENGGUNA" },
  });
  vi.mocked(prisma.kas.findFirst).mockResolvedValue({ id: 1 } as never);
});

describe("tambahTransaksiAction", () => {
  it("tanpa sesi: ditolak dan basis data tidak disentuh", async () => {
    vi.mocked(ambilSesi).mockResolvedValue(null);

    expect((await kirim()).pesan).toBe("Silakan masuk terlebih dahulu.");
    expect(prisma.kas.findFirst).not.toHaveBeenCalled();
    expect(prisma.transaksi.create).not.toHaveBeenCalled();
  });

  it("pencatat diambil dari sesi, bukan dari formulir", async () => {
    await kirim({ createdById: "u-2" });

    expect(prisma.transaksi.create).toHaveBeenCalledExactlyOnceWith({
      data: expect.objectContaining({ kasId: 1, createdById: "u-1" }),
    });
  });

  it("Kas yang tidak diikuti: dicari dengan filter keanggotaan, lalu ditolak", async () => {
    vi.mocked(prisma.kas.findFirst).mockResolvedValue(null);

    expect((await kirim({ kasId: "2" })).pesan).toBe("Kas tidak ditemukan.");
    expect(prisma.kas.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 2, anggota: { some: { userId: "u-1" } } },
      })
    );
    expect(prisma.transaksi.create).not.toHaveBeenCalled();
  });

  it("isian tidak valid: galat pada field yang salah, tidak disimpan", async () => {
    const status = await kirim({ amount: "0" });

    expect(Object.keys(status.galat ?? {})).toEqual(["amount"]);
    expect(prisma.transaksi.create).not.toHaveBeenCalled();
  });
});
