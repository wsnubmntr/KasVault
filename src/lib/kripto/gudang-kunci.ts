import {
  createPrivateKey,
  createPublicKey,
  generateKeyPairSync,
  KeyObject,
} from "node:crypto";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { z } from "zod";

import { hitungKid, type KunciPublik } from "./tanda-tangan";

// Gudang kunci berada di luar repositori:
//   daftar.json  kunci publik dan statusnya
//   <kid>.pem    kunci privat PKCS#8, terenkripsi dengan KUNCI_SANDI
const skemaDaftar = z.array(
  z.strictObject({
    kid: z.string().regex(/^[0-9a-f]{16}$/),
    status: z.enum(["aktif", "pensiun", "dicabut"]),
    publik: z.string(),
    dibuat: z.string(),
    diubah: z.string(),
    privatDimusnahkan: z.boolean(),
  })
);

type Catatan = z.infer<typeof skemaDaftar>[number];

export type LokasiKunci = { direktori: string; sandi: string };

export function lokasiDariEnv(): LokasiKunci {
  const direktori = process.env.KUNCI_DIR;
  const sandi = process.env.KUNCI_SANDI;

  if (!direktori || !sandi || sandi.length < 16) {
    throw new Error(
      "KUNCI_DIR dan KUNCI_SANDI (minimal 16 karakter) wajib diisi."
    );
  }

  return { direktori, sandi };
}

const berkasDaftar = (direktori: string) => join(direktori, "daftar.json");
const berkasPrivat = (direktori: string, kid: string) =>
  join(direktori, `${kid}.pem`);

export function bacaDaftar(direktori: string): Catatan[] {
  const berkas = berkasDaftar(direktori);

  return existsSync(berkas)
    ? skemaDaftar.parse(JSON.parse(readFileSync(berkas, "utf8")))
    : [];
}

function simpanDaftar(direktori: string, daftar: Catatan[]) {
  const sementara = `${berkasDaftar(direktori)}.tmp`;
  writeFileSync(sementara, `${JSON.stringify(daftar, null, 2)}\n`);
  renameSync(sementara, berkasDaftar(direktori));
}

export function daftarKunciPublik(direktori: string): KunciPublik[] {
  return bacaDaftar(direktori).map(({ kid, status, publik }) => ({
    kid,
    status,
    publik: createPublicKey(publik),
  }));
}

export function kunciAktif({ direktori, sandi }: LokasiKunci): {
  kid: string;
  privat: KeyObject;
} {
  const aktif = bacaDaftar(direktori).find(({ status }) => status === "aktif");

  if (!aktif) {
    throw new Error("Tidak ada kunci aktif.");
  }

  return {
    kid: aktif.kid,
    privat: createPrivateKey({
      key: readFileSync(berkasPrivat(direktori, aktif.kid)),
      passphrase: sandi,
    }),
  };
}

// Membuat kunci aktif baru. Kunci aktif sebelumnya menjadi pensiun: tidak lagi
// menandatangani, tetapi laporan lamanya tetap dapat diverifikasi.
export function rotasiKunci({ direktori, sandi }: LokasiKunci): string {
  mkdirSync(direktori, { recursive: true, mode: 0o700 });

  const { publicKey, privateKey } = generateKeyPairSync("ed25519");
  const kid = hitungKid(publicKey);
  const sekarang = new Date().toISOString();

  writeFileSync(
    berkasPrivat(direktori, kid),
    privateKey.export({
      type: "pkcs8",
      format: "pem",
      cipher: "aes-256-cbc",
      passphrase: sandi,
    }),
    { mode: 0o600, flag: "wx" }
  );

  simpanDaftar(direktori, [
    ...bacaDaftar(direktori).map((catatan) =>
      catatan.status === "aktif"
        ? { ...catatan, status: "pensiun" as const, diubah: sekarang }
        : catatan
    ),
    {
      kid,
      status: "aktif",
      publik: publicKey.export({ type: "spki", format: "pem" }).toString(),
      dibuat: sekarang,
      diubah: sekarang,
      privatDimusnahkan: false,
    },
  ]);

  return kid;
}

function ubahCatatan(
  direktori: string,
  kid: string,
  perubahan: Partial<Catatan>
) {
  const daftar = bacaDaftar(direktori);

  if (!daftar.some((catatan) => catatan.kid === kid)) {
    throw new Error(`Kunci ${kid} tidak ditemukan.`);
  }

  simpanDaftar(
    direktori,
    daftar.map((catatan) =>
      catatan.kid === kid
        ? { ...catatan, ...perubahan, diubah: new Date().toISOString() }
        : catatan
    )
  );
}

// Untuk kunci yang bocor: semua laporan dengan kunci ini langsung ditolak.
export function cabutKunci(direktori: string, kid: string) {
  ubahCatatan(direktori, kid, { status: "dicabut" });
}

// Menghapus kunci privat. Kunci publik disimpan untuk memeriksa laporan lama.
export function musnahkanKunciPrivat(direktori: string, kid: string) {
  const catatan = bacaDaftar(direktori).find((item) => item.kid === kid);

  if (catatan?.status === "aktif") {
    throw new Error("Kunci aktif tidak boleh dimusnahkan. Rotasi lebih dulu.");
  }

  ubahCatatan(direktori, kid, { privatDimusnahkan: true });
  rmSync(berkasPrivat(direktori, kid), { force: true });
}
