// Simulasi insiden: akun bendahara diambil alih lalu data Kas diubah.
// Hanya untuk kasvault-aman dengan data sintetis. Jalankan security/detection/uji.ts siapkan lebih dulu.
//   npx tsx deploy/simulasi.ts
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

import { akun, jalankan, masuk, minta, sql } from "../security/detection/uji";

const RAHASIA =
  process.env.KASVAULT_RAHASIA ?? join(homedir(), ".kasvault-secrets", "deploy");
const ADMIN = "bendahara@contoh.test";
const waktu: Record<string, number> = {};

function catat(kode: string, teks: string) {
  waktu[kode] = Date.now();
  console.log(`${new Date(waktu[kode]).toISOString()}  ${kode.padEnd(3)} ${teks}`);
}

function kelola(...args: string[]): string {
  const tsx = join(__dirname, "..", "node_modules", "tsx", "dist", "cli.mjs");
  return execFileSync(process.execPath, [tsx, join(__dirname, "kelola.ts"), ...args], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "inherit"],
  }).trim();
}

const keadaan = () =>
  sql(`SELECT (SELECT count(*) FROM "Kas") || ' Kas, ' || (SELECT count(*) FROM "Transaksi") || ' transaksi, saldo awal Kas pertama ' || (SELECT "saldoAwal" FROM "Kas" ORDER BY id LIMIT 1)`);
const jeda = (ms: number) => new Promise((selesai) => setTimeout(selesai, ms));
const detik = (dari: string, sampai: string) =>
  `${((waktu[sampai] - waktu[dari]) / 1000).toFixed(1)} detik`;

async function utama() {
  const sandi = akun()[ADMIN];
  const kasId = sql(`SELECT min(id) FROM "Kas"`);
  const kasKosong = sql(`SELECT max(id) FROM "Kas"`);

  catat("T0", `Keadaan awal: ${keadaan()}`);
  kelola("cadangkan");
  const cadangan = readdirSync(join(RAHASIA, "cadangan")).filter((n) => n.endsWith(".kvh")).sort().at(-1)!;
  catat("T1", `Cadangan terenkripsi dibuat: ${cadangan}`);

  sql(`INSERT INTO "Transaksi" (jenis, deskripsi, kategori, jumlah, "nomorBukti", "kasId", tanggal)
       VALUES ('PEMASUKAN', 'Iuran setelah cadangan', 'Iuran', 75000, 'SIM-${Date.now()}', ${kasId}, now())`);
  catat("T2", "Transaksi sah dicatat setelah cadangan");
  masuk("kv-warga", ADMIN, sandi);
  const laporan = minta("kv-warga", "GET", `/api/v1/kas/${kasId}/laporan`, { sesi: ADMIN });
  catat("T3", `Laporan bertanda tangan diunduh bendahara (${laporan.status})`);

  const penyerang = jalankan(["inspect", "-f", '{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}', "kv-penyerang"]).trim();
  catat("T4", `Serangan dimulai dari ${penyerang}`);
  const tebakan = [1, 2, 3, 4].map(() => masuk("kv-penyerang", ADMIN, "tebakan-sandi-lemah"));
  if (tebakan.includes(429)) {
    throw new Error("Alamat penyerang masih ditahan pembatas login. Tunggu 60 detik, lalu jalankan lagi.");
  }
  const berhasil = masuk("kv-penyerang", ADMIN, sandi);
  catat("T5", `Tebakan: ${tebakan.join(" ")}, lalu berhasil: ${berhasil}`);
  const ubah = minta("kv-penyerang", "PATCH", `/api/v1/kas/${kasId}`, { sesi: ADMIN, body: { saldoAwal: "9000000.00" } }).status;
  const hapus = minta("kv-penyerang", "DELETE", `/api/v1/kas/${kasKosong}`, { sesi: ADMIN }).status;
  catat("T6", `Saldo diubah (${ubah}), satu Kas dihapus (${hapus}): ${keadaan()}`);

  let peringatan: { terdeteksi: string; aturan: string; sumber: string } | undefined;
  for (let i = 0; i < 30 && !peringatan; i += 1) {
    peringatan = jalankan(["exec", "kv-deteksi", "cat", "/peringatan/peringatan.jsonl"]).trim().split("\n")
      .filter((baris) => baris.startsWith("{")).map((baris) => JSON.parse(baris))
      .find((p) => p.aturan === "D2-ambil-alih-akun" && p.sumber.startsWith(penyerang) && Date.parse(p.terdeteksi) >= waktu.T4);
    if (!peringatan) await jeda(500);
  }
  if (!peringatan) throw new Error("Peringatan tidak muncul.");
  catat("T7", `Peringatan dibaca: ${peringatan.aturan} ${peringatan.sumber} (terdeteksi ${peringatan.terdeteksi})`);
  waktu.D = Date.parse(peringatan.terdeteksi);

  const jejak = jalankan(["exec", "kv-log", "grep", "data_diubah", "/log/kasvault.jsonl"]).trim().split("\n").slice(-2)
    .map((baris) => JSON.parse(JSON.parse(baris).pesan));
  catat("T8", `Triase, perubahan oleh akun itu: ${jejak.map((j) => `${j.aksi} kasId=${j.kasId}`).join(", ")}`);

  kelola("blokir", penyerang);
  kelola("cabut-sesi", ADMIN);
  const terblokir = minta("kv-penyerang", "GET", "/masuk").status;
  const warga = minta("kv-warga", "GET", "/masuk").status;
  catat("T9", `Penahanan: penyerang ${terblokir === 0 ? "tidak dapat tersambung" : terblokir}, pengguna lain ${warga}`);

  kelola("pulihkan", join(RAHASIA, "cadangan", cadangan));
  kelola("ganti-sandi", ADMIN);
  catat("T10", `Data dipulihkan dan sandi diganti: ${keadaan()}`);

  const sandiLama = masuk("kv-warga", ADMIN, sandi);
  const sandiBaru = readFileSync(join(RAHASIA, "sandi-sementara.txt"), "utf8").trim().split(" ")[1];
  const masukBaru = masuk("kv-warga", ADMIN, sandiBaru);
  // Akun uji memakai sandi baru, agar simulasi dapat diulang.
  writeFileSync(join(RAHASIA, "akun-uji.json"), JSON.stringify({ ...akun(), [ADMIN]: sandiBaru }), { mode: 0o600 });
  const verifikasi = minta("kv-warga", "POST", "/api/v1/laporan/verifikasi", { sesi: ADMIN, body: JSON.parse(laporan.isi) });
  const sah = JSON.parse(verifikasi.isi).data.sah;
  const isiLaporan = JSON.parse(laporan.isi).isi;
  const sesudah = JSON.parse(minta("kv-warga", "GET", `/api/v1/kas/${kasId}/laporan`, { sesi: ADMIN }).isi).isi;
  const bukti = new Set(sesudah.transaksi.map((t: { nomorBukti: string }) => t.nomorBukti));
  const hilang = isiLaporan.transaksi.filter((t: { nomorBukti: string }) => !bukti.has(t.nomorBukti));
  catat("T11", `Sandi lama ${sandiLama}, sandi baru ${masukBaru}. Laporan sebelum insiden sah: ${sah}. Transaksi yang hilang: ${hilang.length}`);

  for (const t of hilang) {
    sql(`INSERT INTO "Transaksi" (jenis, deskripsi, kategori, jumlah, "nomorBukti", "kasId", tanggal)
         VALUES ('${t.jenis}', '${t.deskripsi}', '${t.kategori}', ${t.jumlah}, '${t.nomorBukti}', ${kasId}, '${t.tanggal}')`);
  }
  const akhir = JSON.parse(minta("kv-warga", "GET", `/api/v1/kas/${kasId}/laporan`, { sesi: ADMIN }).isi).isi;
  catat("T12", `Transaksi dicatat ulang dari laporan. Saldo akhir ${akhir.saldoAkhir}, sebelum insiden ${isiLaporan.saldoAkhir}. ${keadaan()}`);

  console.log(`
Deteksi  (T5 ke peringatan)        : ${((waktu.D - waktu.T5) / 1000).toFixed(1)} detik
Penahanan (peringatan ke T9)       : ${((waktu.T9 - waktu.D) / 1000).toFixed(1)} detik
RTO tercapai (serangan T4 ke T12)  : ${detik("T4", "T12")} (target 30 menit)
RPO tercapai (cadangan T1 ke T4)   : ${detik("T1", "T4")} (target 24 jam)`);

  if (akhir.saldoAkhir !== isiLaporan.saldoAkhir || !sah || terblokir !== 0 || sandiLama === 200 || masukBaru !== 200) {
    throw new Error("Pemulihan tidak lengkap.");
  }
}

utama().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
