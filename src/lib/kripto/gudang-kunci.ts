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

// Untuk platform tanpa penyimpanan berkas: daftar kunci dan kunci privat aktif,
// yang tetap terenkripsi dengan KUNCI_SANDI, dalam satu environment variable.
const skemaBundel = z.strictObject({ daftar: skemaDaftar, privat: z.string() });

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

export function daftarKunciPublik(daftar: Catatan[]): KunciPublik[] {
  return daftar.map(({ kid, status, publik }) => ({
    kid,
    status,
    publik: createPublicKey(publik),
  }));
}

export type KunciAktif = { kid: string; privat: KeyObject };

function cariAktif(daftar: Catatan[]): Catatan {
  const aktif = daftar.find(({ status }) => status === "aktif");

  if (!aktif) {
    throw new Error("Tidak ada kunci aktif.");
  }

  return aktif;
}

export function kunciAktif({ direktori, sandi }: LokasiKunci): KunciAktif {
  const { kid } = cariAktif(bacaDaftar(direktori));

  return {
    kid,
    privat: createPrivateKey({
      key: readFileSync(berkasPrivat(direktori, kid)),
      passphrase: sandi,
    }),
  };
}

export function buatBundel(direktori: string): string {
  const daftar = bacaDaftar(direktori);
  const privat = readFileSync(
    berkasPrivat(direktori, cariAktif(daftar).kid),
    "utf8"
  );

  return Buffer.from(JSON.stringify({ daftar, privat })).toString("base64");
}

function bacaBundel() {
  const bundel = process.env.KUNCI_BUNDEL;

  return bundel
    ? skemaBundel.parse(
        JSON.parse(Buffer.from(bundel, "base64").toString("utf8"))
      )
    : null;
}

// Dipakai aplikasi: KUNCI_BUNDEL bila diisi, selain itu berkas di KUNCI_DIR.
export const daftarAplikasi = (): Catatan[] =>
  bacaBundel()?.daftar ?? bacaDaftar(lokasiDariEnv().direktori);

export function kunciAktifAplikasi(): KunciAktif {
  const bundel = bacaBundel();

  if (!bundel) {
    return kunciAktif(lokasiDariEnv());
  }

  return {
    kid: cariAktif(bundel.daftar).kid,
    privat: createPrivateKey({
      key: bundel.privat,
      passphrase: process.env.KUNCI_SANDI ?? "",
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
