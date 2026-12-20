// Latihan pekan 9: satu alur tanda tangan digital dengan node:crypto.
//   node security/crypto/latihan-tanda-tangan.mjs
import { generateKeyPairSync, sign, verify } from "node:crypto";

// Bendahara (pemilik) membuat pasangan kunci.
const { publicKey, privateKey } = generateKeyPairSync("ed25519");
const laporan = Buffer.from("Kas HIMA: saldo akhir Rp150000");

// Kunci privat menandatangani. Hanya pemiliknya yang dapat melakukan ini.
const tandaTangan = sign(null, laporan, privateKey);

// Kunci publik memeriksa. Siapa pun boleh memilikinya.
console.log("Laporan asli      :", verify(null, laporan, publicKey, tandaTangan));
console.log(
  "Laporan diubah    :",
  verify(null, Buffer.from("Kas HIMA: saldo akhir Rp950000"), publicKey, tandaTangan)
);
console.log(
  "Kunci publik lain :",
  verify(null, laporan, generateKeyPairSync("ed25519").publicKey, tandaTangan)
);
