// node deteksi.mjs <log> [--versi=1|2]        memeriksa seluruh log sekali
// node deteksi.mjs <log> --ikuti <keluaran>   terus memantau log
import { appendFileSync, closeSync, openSync, readFileSync, readSync, statSync } from "node:fs";

import { bacaKejadian, buatDetektor } from "./aturan.mjs";

const [berkas, ...opsi] = process.argv.slice(2);
const versi = Number(opsi.find((o) => o.startsWith("--versi="))?.slice(8) ?? 2);
const periksa = buatDetektor(versi);
const posisiIkuti = opsi.indexOf("--ikuti");

function proses(baris) {
  const kejadian = baris ? bacaKejadian(baris) : null;
  return kejadian ? periksa(kejadian) : [];
}

if (posisiIkuti < 0) {
  for (const baris of readFileSync(berkas, "utf8").split("\n")) {
    for (const peringatan of proses(baris)) {
      console.log(JSON.stringify(peringatan));
    }
  }
} else {
  const keluaran = opsi[posisiIkuti + 1];
  let posisi = 0;
  let sisa = Buffer.alloc(0);

  // Saat dinyalakan ulang, log lama dibaca tanpa mengirim ulang peringatan.
  const mulai = Date.now();

  setInterval(() => {
    let ukuran;

    try {
      ukuran = statSync(berkas).size;
    } catch {
      return;
    }

    if (ukuran < posisi) {
      posisi = 0;
      sisa = Buffer.alloc(0);
    }

    if (ukuran === posisi) return;

    const potongan = Buffer.alloc(ukuran - posisi);
    const fd = openSync(berkas, "r");
    const terbaca = readSync(fd, potongan, 0, potongan.length, posisi);
    closeSync(fd);
    posisi += terbaca;

    const data = Buffer.concat([sisa, potongan.subarray(0, terbaca)]);
    const akhir = data.lastIndexOf(10) + 1;
    sisa = data.subarray(akhir);

    for (const baris of data.subarray(0, akhir).toString("utf8").split("\n")) {
      for (const peringatan of proses(baris)) {
        if (Date.parse(peringatan.waktu) < mulai) continue;

        const teks = JSON.stringify({
          ...peringatan,
          terdeteksi: new Date().toISOString(),
        });
        appendFileSync(keluaran, `${teks}\n`);
        console.log(teks);
      }
    }
  }, 1000);
}
