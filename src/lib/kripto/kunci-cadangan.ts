import {
  createPrivateKey,
  createPublicKey,
  generateKeyPairSync,
  type KeyObject,
} from "node:crypto";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";

import { dekripsiHibrida } from "./hibrida";
import { hitungKid } from "./tanda-tangan";

// Susunan folder:
//   publik.pem        kunci aktif untuk membuat cadangan
//   privat.pem        pasangannya, PKCS#8 terenkripsi
//   arsip/<kid>.pem   kunci privat lama, untuk membuka cadangan lama
const aktif = (folder: string) => join(folder, "privat.pem");
const arsip = (folder: string) => join(folder, "arsip");

function bacaPrivat(berkas: string, sandi: string): KeyObject {
  return createPrivateKey({ key: readFileSync(berkas), passphrase: sandi });
}

const kidDari = (privat: KeyObject) => hitungKid(createPublicKey(privat));

// Berkas ditulis lengkap dulu, lalu diganti sekaligus.
function ganti(berkas: string, isi: string | Buffer) {
  const sementara = `${berkas}.tmp`;
  writeFileSync(sementara, isi, { mode: 0o600 });
  renameSync(sementara, berkas);
}

export function daftarKunciCadangan(
  folder: string,
  sandi: string
): { kid: string; status: "aktif" | "arsip" }[] {
  const lama = existsSync(arsip(folder))
    ? readdirSync(arsip(folder))
        .filter((nama) => nama.endsWith(".pem"))
        .map((nama) => ({
          kid: nama.slice(0, -4),
          status: "arsip" as const,
        }))
    : [];

  return existsSync(aktif(folder))
    ? [
        {
          kid: kidDari(bacaPrivat(aktif(folder), sandi)),
          status: "aktif",
        },
        ...lama,
      ]
    : lama;
}

// Membuat pasangan baru. Kunci privat lama diarsipkan lebih dulu, sehingga
// cadangan lama tetap dapat dibuka walau rotasi terhenti di tengah jalan.
export function rotasiKunciCadangan(folder: string, sandi: string): string {
  mkdirSync(arsip(folder), { recursive: true, mode: 0o700 });

  if (existsSync(aktif(folder))) {
    const kidLama = kidDari(bacaPrivat(aktif(folder), sandi));
    copyFileSync(aktif(folder), join(arsip(folder), `${kidLama}.pem`));
  }

  const { publicKey, privateKey } = generateKeyPairSync("x25519");
  ganti(
    aktif(folder),
    privateKey.export({
      type: "pkcs8",
      format: "pem",
      cipher: "aes-256-cbc",
      passphrase: sandi,
    })
  );
  ganti(
    join(folder, "publik.pem"),
    publicKey.export({ type: "spki", format: "pem" })
  );

  return hitungKid(publicKey);
}

// Setelah ini, cadangan yang dibuat dengan kunci itu tidak dapat dibuka lagi.
export function musnahkanKunciCadangan(folder: string, kid: string) {
  const berkas = join(arsip(folder), `${kid}.pem`);

  if (!/^[0-9a-f]{16}$/.test(kid) || !existsSync(berkas)) {
    throw new Error("Kunci tidak ada di arsip. Kunci aktif harus dirotasi dulu.");
  }

  rmSync(berkas);
}

// Mencoba kunci aktif, lalu arsip. Tag AES-GCM memastikan hanya kunci yang
// benar yang menghasilkan isi cadangan.
export function bukaCadangan(
  folder: string,
  sandi: string,
  paket: Buffer
): { kid: string; isi: Buffer } {
  for (const { kid, status } of daftarKunciCadangan(folder, sandi)) {
    const berkas =
      status === "aktif" ? aktif(folder) : join(arsip(folder), `${kid}.pem`);
    const privat = bacaPrivat(berkas, sandi);

    try {
      return { kid, isi: dekripsiHibrida(paket, privat) };
    } catch {
      // Bukan kunci untuk cadangan ini, atau cadangannya rusak.
    }
  }

  throw new Error(
    "Cadangan tidak dapat dibuka: berkasnya rusak atau kuncinya sudah dimusnahkan."
  );
}
