import { createPublicKey, generateKeyPairSync } from "node:crypto";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  cabutKunci,
  bacaDaftar,
  daftarKunciPublik,
  kunciAktif,
  musnahkanKunciPrivat,
  rotasiKunci,
} from "@/lib/kripto/gudang-kunci";
import { dekripsiHibrida, enkripsiHibrida } from "@/lib/kripto/hibrida";
import {
  bukaCadangan,
  daftarKunciCadangan,
  musnahkanKunciCadangan,
  rotasiKunciCadangan,
} from "@/lib/kripto/kunci-cadangan";
import { kanonis, tandaTangani, verifikasi } from "@/lib/kripto/tanda-tangan";

let direktori = "";
const sandi = "sandi-khusus-pengujian";
const isi = { kas: { id: 1, nama: "Kas Uji" }, saldoAkhir: "150000.00" };

beforeEach(() => {
  direktori = mkdtempSync(join(tmpdir(), "kasvault-kunci-"));
});

afterEach(() => {
  rmSync(direktori, { recursive: true, force: true });
});

const terbitkan = () => tandaTangani(isi, kunciAktif({ direktori, sandi }));
const periksa = (dokumen: ReturnType<typeof terbitkan>) =>
  verifikasi(dokumen, daftarKunciPublik(bacaDaftar(direktori)));

describe("tanda tangan laporan (Ed25519)", () => {
  beforeEach(() => {
    rotasiKunci({ direktori, sandi });
  });

  it("menerima laporan asli, walau urutan kunci JSON berubah", () => {
    const dokumen = terbitkan();

    expect(periksa(dokumen)).toMatchObject({ sah: true, statusKunci: "aktif" });
    expect(
      periksa({
        ...dokumen,
        isi: { saldoAkhir: "150000.00", kas: { nama: "Kas Uji", id: 1 } },
      })
    ).toMatchObject({ sah: true });
  });

  it("menolak isi yang diubah", () => {
    expect(
      periksa({ ...terbitkan(), isi: { ...isi, saldoAkhir: "950000.00" } })
    ).toEqual({ sah: false, alasan: "tanda-tangan-salah" });
  });

  it("menolak tanda tangan yang diubah", () => {
    const dokumen = terbitkan();
    const rusak = Buffer.from(dokumen.tandaTangan, "base64");
    rusak[0] ^= 1;

    expect(
      periksa({ ...dokumen, tandaTangan: rusak.toString("base64") })
    ).toEqual({ sah: false, alasan: "tanda-tangan-salah" });
  });

  it("menolak laporan dari kunci yang tidak terdaftar", () => {
    const { privateKey } = generateKeyPairSync("ed25519");
    const palsu = tandaTangani(isi, { kid: "0".repeat(16), privat: privateKey });

    expect(periksa(palsu)).toEqual({
      sah: false,
      alasan: "kunci-tidak-dikenal",
    });
  });

  it("menolak penyerang yang memakai kid asli dengan kunci lain", () => {
    const { privateKey } = generateKeyPairSync("ed25519");
    const palsu = tandaTangani(isi, {
      kid: terbitkan().kid,
      privat: privateKey,
    });

    expect(periksa(palsu)).toEqual({
      sah: false,
      alasan: "tanda-tangan-salah",
    });
  });
});

describe("siklus hidup kunci", () => {
  it("rotasi membuat kunci baru, laporan lama tetap sah", () => {
    const lama = rotasiKunci({ direktori, sandi });
    const dokumenLama = terbitkan();
    const baru = rotasiKunci({ direktori, sandi });

    expect(baru).not.toBe(lama);
    expect(terbitkan().kid).toBe(baru);
    expect(periksa(dokumenLama)).toEqual({
      sah: true,
      kid: lama,
      statusKunci: "pensiun",
    });
  });

  it("pencabutan menolak semua laporan dari kunci itu", () => {
    const kid = rotasiKunci({ direktori, sandi });
    const dokumen = terbitkan();
    cabutKunci(direktori, kid);

    expect(periksa(dokumen)).toEqual({ sah: false, alasan: "kunci-dicabut" });
    expect(() => kunciAktif({ direktori, sandi })).toThrow(
      "Tidak ada kunci aktif."
    );
  });

  it("pemusnahan hanya untuk kunci yang tidak aktif", () => {
    const lama = rotasiKunci({ direktori, sandi });
    const dokumen = terbitkan();
    expect(() => musnahkanKunciPrivat(direktori, lama)).toThrow("Rotasi");

    rotasiKunci({ direktori, sandi });
    musnahkanKunciPrivat(direktori, lama);

    expect(existsSync(join(direktori, `${lama}.pem`))).toBe(false);
    expect(periksa(dokumen)).toMatchObject({ sah: true });
  });

  it("kunci privat tersimpan terenkripsi dan menolak sandi yang salah", () => {
    const kid = rotasiKunci({ direktori, sandi });

    expect(readFileSync(join(direktori, `${kid}.pem`), "utf8")).toContain(
      "BEGIN ENCRYPTED PRIVATE KEY"
    );
    expect(() =>
      kunciAktif({ direktori, sandi: "sandi-yang-salah-sekali" })
    ).toThrow();
  });
});

describe("enkripsi hibrida cadangan (X25519, HKDF, AES-256-GCM)", () => {
  const penerima = generateKeyPairSync("x25519");
  const data = Buffer.from("isi cadangan basis data");

  it("hanya kunci privat penerima yang dapat membuka cadangan", () => {
    const paket = enkripsiHibrida(data, penerima.publicKey);

    expect(paket.includes(data)).toBe(false);
    expect(dekripsiHibrida(paket, penerima.privateKey)).toEqual(data);
    expect(() =>
      dekripsiHibrida(paket, generateKeyPairSync("x25519").privateKey)
    ).toThrow();
  });

  it("menolak cadangan yang diubah pada byte mana pun", () => {
    const paket = enkripsiHibrida(data, penerima.publicKey);

    for (let posisi = 0; posisi < paket.length; posisi += 1) {
      const rusak = Buffer.from(paket);
      rusak[posisi] ^= 1;
      expect(() => dekripsiHibrida(rusak, penerima.privateKey)).toThrow();
    }
  });

  it("data yang sama menghasilkan cadangan berbeda", () => {
    expect(
      enkripsiHibrida(data, penerima.publicKey).equals(
        enkripsiHibrida(data, penerima.publicKey)
      )
    ).toBe(false);
  });
});

describe("pengelolaan kunci cadangan", () => {
  const data = Buffer.from("isi cadangan basis data");
  const cadangkan = () =>
    enkripsiHibrida(
      data,
      createPublicKey(readFileSync(join(direktori, "publik.pem")))
    );

  it("cadangan lama tetap terbuka setelah rotasi, cadangan baru memakai kunci baru", () => {
    const kidLama = rotasiKunciCadangan(direktori, sandi);
    const lama = cadangkan();
    const kidBaru = rotasiKunciCadangan(direktori, sandi);
    const baru = cadangkan();

    expect(daftarKunciCadangan(direktori, sandi)).toEqual([
      { kid: kidBaru, status: "aktif" },
      { kid: kidLama, status: "arsip" },
    ]);
    expect(bukaCadangan(direktori, sandi, lama)).toEqual({
      kid: kidLama,
      isi: data,
    });
    expect(bukaCadangan(direktori, sandi, baru).kid).toBe(kidBaru);
  });

  it("setelah kunci dimusnahkan, hanya cadangan lamanya yang tidak terbuka", () => {
    const kidLama = rotasiKunciCadangan(direktori, sandi);
    const lama = cadangkan();
    rotasiKunciCadangan(direktori, sandi);
    const baru = cadangkan();
    musnahkanKunciCadangan(direktori, kidLama);

    expect(() => bukaCadangan(direktori, sandi, lama)).toThrow(
      "Cadangan tidak dapat dibuka"
    );
    expect(bukaCadangan(direktori, sandi, baru).isi).toEqual(data);
  });

  it("menolak memusnahkan kunci aktif dan ID yang bukan ID kunci", () => {
    const kid = rotasiKunciCadangan(direktori, sandi);

    expect(() => musnahkanKunciCadangan(direktori, kid)).toThrow("dirotasi");
    expect(() =>
      musnahkanKunciCadangan(direktori, "../privat")
    ).toThrow("dirotasi");
    expect(existsSync(join(direktori, "privat.pem"))).toBe(true);
  });

  it("menolak sandi yang salah dan cadangan yang rusak", () => {
    rotasiKunciCadangan(direktori, sandi);
    const paket = cadangkan();

    expect(() =>
      bukaCadangan(direktori, "sandi-yang-salah-sekali", paket)
    ).toThrow();
    paket[paket.length - 1] ^= 1;
    expect(() => bukaCadangan(direktori, sandi, paket)).toThrow(
      "Cadangan tidak dapat dibuka"
    );
  });
});

it("bentuk kanonis mengurutkan kunci pada semua tingkat", () => {
  expect(kanonis({ b: [{ d: 1, c: null }], a: "x" })).toBe(
    '{"a":"x","b":[{"c":null,"d":1}]}'
  );
});
