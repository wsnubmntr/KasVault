import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Sesi dan Prisma ditiru, sehingga uji ini tidak memerlukan basis data.
vi.mock("server-only", () => ({}));
vi.mock("@/lib/dal", () => ({ ambilSesi: vi.fn() }));
vi.mock("../../lib/prisma", () => ({
  prisma: { kas: { findFirst: vi.fn(), update: vi.fn() } },
}));

import { ambilSesi } from "@/lib/dal";
import type { RoleAplikasi } from "@/lib/otorisasi";
import { prisma } from "../../lib/prisma";
import { GET, PATCH } from "../../src/app/api/v1/kas/[id]/route";

const url = "http://localhost/api/v1/kas/1";
const konteks = () => ({ params: Promise.resolve({ id: "1" }) });
const baca = () => GET(new Request(url), konteks());
const ubah = () =>
  PATCH(
    new Request(url, {
      method: "PATCH",
      body: JSON.stringify({ nama: "Diubah oleh Budi" }),
    }),
    konteks()
  );

function masukSebagai(id: string, role: RoleAplikasi) {
  vi.mocked(ambilSesi).mockResolvedValue({
    session: { id: "sesi-rahasia", userId: id },
    user: { id, email: `${id}@contoh.test`, name: id, role },
  });
}

const log = vi.spyOn(console, "warn");

beforeEach(() => {
  log.mockImplementation(() => {});
  vi.mocked(prisma.kas.findFirst).mockResolvedValue(null);
});

afterEach(() => {
  vi.clearAllMocks();
});

describe("IDOR pada /api/v1/kas/[id]", () => {
  it("tanpa sesi menghasilkan 401 dan tidak menyentuh data", async () => {
    vi.mocked(ambilSesi).mockResolvedValue(null);

    expect((await baca()).status).toBe(401);
    expect((await ubah()).status).toBe(401);
    expect(prisma.kas.findFirst).not.toHaveBeenCalled();
    expect(prisma.kas.update).not.toHaveBeenCalled();
  });

  it("Budi tidak dapat membaca Kas Ani: kueri dibatasi keanggotaan", async () => {
    masukSebagai("u-budi", "PENGGUNA");

    expect((await baca()).status).toBe(404);
    expect(prisma.kas.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 1, anggota: { some: { userId: "u-budi" } } },
      })
    );
  });

  it("Budi tidak dapat mengubah Kas Ani: ditolak sebelum kueri", async () => {
    masukSebagai("u-budi", "PENGGUNA");

    expect((await ubah()).status).toBe(403);
    expect(prisma.kas.update).not.toHaveBeenCalled();
  });

  it("penolakan tercatat tanpa email atau ID sesi", async () => {
    masukSebagai("u-budi", "PENGGUNA");
    await baca();
    await ubah();

    const baris = log.mock.calls.map(([teks]) => String(teks));

    expect(baris.map((teks) => JSON.parse(teks))).toEqual([
      expect.objectContaining({
        jenis: "akses_ditolak",
        userId: "u-budi",
        kasId: 1,
        rute: "GET /api/v1/kas/[id]",
      }),
      expect.objectContaining({
        jenis: "akses_ditolak",
        userId: "u-budi",
        rute: "PATCH /api/v1/kas/[id]",
      }),
    ]);
    expect(baris.join()).not.toMatch(/contoh\.test|sesi-rahasia/);
  });
});
