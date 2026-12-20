import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import {
  bolehMencobaLogin,
  hapusHitunganLogin,
  JENDELA_MS,
  MAKS_PERCOBAAN,
} from "@/lib/batas-login";
import { catatKejadian, samarkanEmail } from "@/lib/log-keamanan";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("batas percobaan login per akun", () => {
  const habiskan = (email: string, waktu: number) =>
    Array.from({ length: MAKS_PERCOBAAN }, () =>
      bolehMencobaLogin(email, waktu)
    );

  it("menolak percobaan keenam, termasuk dengan huruf besar", () => {
    expect(habiskan("a@contoh.test", 0)).toEqual(Array(5).fill(true));
    expect(bolehMencobaLogin("A@Contoh.test ", 1)).toBe(false);
    expect(bolehMencobaLogin("lain@contoh.test", 1)).toBe(true);
  });

  it("terbuka lagi setelah jendela waktu berakhir", () => {
    habiskan("b@contoh.test", 0);
    expect(bolehMencobaLogin("b@contoh.test", JENDELA_MS - 1)).toBe(false);
    expect(bolehMencobaLogin("b@contoh.test", JENDELA_MS)).toBe(true);
  });

  it("login berhasil menghapus hitungan", () => {
    habiskan("c@contoh.test", 0);
    hapusHitunganLogin("c@contoh.test");
    expect(bolehMencobaLogin("c@contoh.test", 1)).toBe(true);
  });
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
