// Enkripsi cadangan basis data. Server hanya memerlukan kunci publik;
// kunci privat disimpan terpisah dan hanya dipakai saat pemulihan.
//   npx tsx scripts/cadangan.ts buat-kunci <privat.pem> <publik.pem>   (KUNCI_CADANGAN_SANDI)
//   npx tsx scripts/cadangan.ts enkripsi <publik.pem> < dump > cadangan.kvh
//   npx tsx scripts/cadangan.ts dekripsi <privat.pem> < cadangan.kvh > dump
import {
  createPrivateKey,
  createPublicKey,
  generateKeyPairSync,
} from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";

import { dekripsiHibrida, enkripsiHibrida } from "../src/lib/kripto/hibrida";

const [perintah, satu, dua] = process.argv.slice(2);

function sandi(): string {
  const nilai = process.env.KUNCI_CADANGAN_SANDI;

  if (!nilai || nilai.length < 16) {
    throw new Error("KUNCI_CADANGAN_SANDI minimal 16 karakter wajib diisi.");
  }

  return nilai;
}

try {
  if (perintah === "buat-kunci" && satu && dua) {
    const { publicKey, privateKey } = generateKeyPairSync("x25519");
    writeFileSync(
      satu,
      privateKey.export({
        type: "pkcs8",
        format: "pem",
        cipher: "aes-256-cbc",
        passphrase: sandi(),
      }),
      { mode: 0o600, flag: "wx" }
    );
    writeFileSync(dua, publicKey.export({ type: "spki", format: "pem" }));
  } else if (perintah === "enkripsi" && satu) {
    const data = readFileSync(0);

    if (data.length === 0) {
      throw new Error("Masukan kosong, cadangan tidak dibuat.");
    }

    process.stdout.write(
      enkripsiHibrida(data, createPublicKey(readFileSync(satu)))
    );
  } else if (perintah === "dekripsi" && satu) {
    const privat = createPrivateKey({
      key: readFileSync(satu),
      passphrase: sandi(),
    });
    process.stdout.write(dekripsiHibrida(readFileSync(0), privat));
  } else {
    throw new Error("Perintah: buat-kunci | enkripsi | dekripsi");
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
