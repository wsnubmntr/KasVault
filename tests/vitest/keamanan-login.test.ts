import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { catatKejadian, samarkanEmail } from "@/lib/log-keamanan";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("log keamanan", () => {
  it("menyamarkan email dan masukan yang bukan email", () => {
    expect(samarkanEmail("ani@contoh.test")).toBe("a***@contoh.test");
    expect(samarkanEmail("KataSandiSaya!")).toBe("***");
    expect(samarkanEmail("a@b\n{palsu}@c")).toBe("***");
  });

  it("menulis satu baris walau masukan memuat baris baru", () => {
    const log = vi.spyOn(console, "warn").mockImplementation(() => {});
    catatKejadian("akses_ditolak", { rute: 'x\n{"jenis":"palsu"}' });

    const teks = String(log.mock.calls[0][0]);
    expect(teks).not.toContain("\n");
    expect(JSON.parse(teks)).toMatchObject({ jenis: "akses_ditolak" });
  });
});
