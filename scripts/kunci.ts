// Siklus hidup kunci tanda tangan laporan.
//   npx tsx scripts/kunci.ts daftar
//   npx tsx scripts/kunci.ts rotasi            (juga untuk membuat kunci pertama)
//   npx tsx scripts/kunci.ts cabut <kid>
//   npx tsx scripts/kunci.ts musnahkan <kid>
import "dotenv/config";

import {
  bacaDaftar,
  cabutKunci,
  lokasiDariEnv,
  musnahkanKunciPrivat,
  rotasiKunci,
} from "../src/lib/kripto/gudang-kunci";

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
    default:
      throw new Error("Perintah: daftar | rotasi | cabut <kid> | musnahkan <kid>");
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
