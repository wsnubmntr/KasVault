// Siklus hidup kunci tanda tangan laporan.
//   npx tsx scripts/kunci.ts daftar
//   npx tsx scripts/kunci.ts rotasi            (juga untuk membuat kunci pertama)
//   npx tsx scripts/kunci.ts cabut <kid>
//   npx tsx scripts/kunci.ts musnahkan <kid>
//   npx tsx scripts/kunci.ts bundel <berkas>   (isi KUNCI_BUNDEL untuk Vercel)
import "dotenv/config";
import { writeFileSync } from "node:fs";

import {
  bacaDaftar,
  buatBundel,
  cabutKunci,
  lokasiDariEnv,
  musnahkanKunciPrivat,
  rotasiKunci,
} from "../src/lib/kripto/gudang-kunci";

// Argumen kedua adalah kid, atau nama berkas untuk perintah bundel.
const [perintah, kid = ""] = process.argv.slice(2);

try {
  const lokasi = lokasiDariEnv();

  switch (perintah) {
    case "daftar":
      break;
    case "rotasi":
      console.log(`Kunci aktif baru: ${rotasiKunci(lokasi)}`);
      break;
    case "cabut":
      cabutKunci(lokasi.direktori, kid);
      console.log(`Kunci dicabut: ${kid}`);
      break;
    case "musnahkan":
      musnahkanKunciPrivat(lokasi.direktori, kid);
      console.log(`Kunci privat dimusnahkan: ${kid}`);
      break;
    case "bundel":
      if (!kid) throw new Error("Sebutkan berkas tujuan di luar repositori.");
      writeFileSync(kid, buatBundel(lokasi.direktori), { mode: 0o600 });
      console.log(`Bundel ditulis ke ${kid}`);
      break;
    default:
      throw new Error("Perintah: daftar | rotasi | cabut <kid> | musnahkan <kid> | bundel <berkas>");
  }

  console.table(
    bacaDaftar(lokasi.direktori).map((catatan) => ({
      kid: catatan.kid,
      status: catatan.status,
      dibuat: catatan.dibuat,
      privat: catatan.privatDimusnahkan ? "dimusnahkan" : "tersimpan",
    }))
  );
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
