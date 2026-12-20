import {
  createCipheriv,
  createDecipheriv,
  createPublicKey,
  diffieHellman,
  generateKeyPairSync,
  hkdfSync,
  KeyObject,
  randomBytes,
} from "node:crypto";

// Enkripsi hibrida: X25519 (kunci sementara) -> HKDF-SHA-256 -> AES-256-GCM.
// Format: MAGIC | panjang kunci (2) | kunci publik sementara | iv (12) | tag (16) | ciphertext
const MAGIC = Buffer.from("KVH1", "ascii");
const INFO = "KasVault:Cadangan:v1";

function turunkanKunci(
  privateKey: KeyObject,
  publicKey: KeyObject,
  sementara: Buffer
): Buffer {
  const rahasia = diffieHellman({ privateKey, publicKey });

  return Buffer.from(hkdfSync("sha256", rahasia, sementara, INFO, 32));
}

export function enkripsiHibrida(data: Buffer, penerima: KeyObject): Buffer {
  const pasangan = generateKeyPairSync("x25519");
  const sementara = pasangan.publicKey.export({ type: "spki", format: "der" });
  const panjang = Buffer.alloc(2);
  panjang.writeUInt16BE(sementara.length);

  const kepala = Buffer.concat([MAGIC, panjang, sementara]);
  const iv = randomBytes(12);
  const sandi = createCipheriv(
    "aes-256-gcm",
    turunkanKunci(pasangan.privateKey, penerima, sementara),
    iv
  );
  sandi.setAAD(kepala);
  const ciphertext = Buffer.concat([sandi.update(data), sandi.final()]);

  return Buffer.concat([kepala, iv, sandi.getAuthTag(), ciphertext]);
}

export function dekripsiHibrida(paket: Buffer, privat: KeyObject): Buffer {
  if (paket.length < 6 || !paket.subarray(0, 4).equals(MAGIC)) {
    throw new Error("Format cadangan tidak dikenal.");
  }

  const akhirKepala = 6 + paket.readUInt16BE(4);

  if (paket.length < akhirKepala + 28) {
    throw new Error("Berkas cadangan tidak lengkap.");
  }

  const kepala = paket.subarray(0, akhirKepala);
  const sementara = paket.subarray(6, akhirKepala);
  const iv = paket.subarray(akhirKepala, akhirKepala + 12);
  const tag = paket.subarray(akhirKepala + 12, akhirKepala + 28);
  const publik = createPublicKey({
    key: sementara,
    type: "spki",
    format: "der",
  });

  const sandi = createDecipheriv(
    "aes-256-gcm",
    turunkanKunci(privat, publik, sementara),
    iv,
    { authTagLength: 16 }
  );
  sandi.setAAD(kepala);
  sandi.setAuthTag(tag);

  // final() melempar galat bila data berubah, sehingga isi tidak dikembalikan.
  return Buffer.concat([
    sandi.update(paket.subarray(akhirKepala + 28)),
    sandi.final(),
  ]);
}
