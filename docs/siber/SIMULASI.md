# Simulasi Insiden: Akun Bendahara Diambil Alih

Dijalankan pada 20 Desember 2026 dengan `npx tsx deploy/simulasi.ts` mengikuti [PLAYBOOK.md](PLAYBOOK.md). Keluaran lengkap: [b-simulasi.txt](bukti/b-simulasi.txt).

**Skenario.** Penyerang menebak sandi bendahara, mengubah saldo awal satu Kas dari Rp1.000.000 menjadi Rp9.000.000, dan menghapus satu Kas. Sebelum serangan ada satu cadangan terenkripsi dan satu transaksi sah yang dicatat setelah cadangan itu.

## Urutan waktu (UTC)

| Waktu | Tahap | Kejadian |
|---|---|---|
| 09:34:44 | Persiapan | Cadangan terenkripsi dibuat |
| 09:34:45 | Persiapan | Transaksi sah dicatat, laporan bertanda tangan diunduh bendahara |
| 09:34:45,7 | Serangan | Penyerang mulai menebak dari 172.19.0.4 |
| 09:34:47,3 | Serangan | Empat kali 401, lalu berhasil masuk (200) |
| 09:34:47,9 | Serangan | Saldo diubah (200) dan satu Kas dihapus (204) |
| 09:34:47,9 | Deteksi | Peringatan D2 muncul |
| 09:34:48,2 | Triase | Log menunjukkan `ubah-kas kasId=1` dan `hapus-kas kasId=7` oleh akun itu. Keputusan 1: insiden |
| 09:35:05 | Penahanan | IP diblokir di firewall dan sesi dicabut. Penyerang tidak dapat tersambung, pengguna lain tetap 200 |
| 09:35:14 | Pemulihan | Keputusan 3: pulihkan, karena ada data terhapus. Cadangan dipulihkan dan sandi diganti |
| 09:35:16 | Verifikasi | Sandi lama ditolak (401), sandi baru diterima (200), laporan sebelum insiden terbukti asli |
| 09:35:16,5 | Selesai | Satu transaksi yang hilang dicatat ulang dari laporan. Saldo kembali Rp2.150.000 |

## Penilaian target

| Ukuran | Target | Tercapai | Penilaian |
|---|---|---|---|
| Deteksi | - | 0,6 detik setelah login penyerang | Peringatan muncul hampir bersamaan dengan perubahan data, sehingga tidak mencegahnya |
| Penahanan | 5 menit | 17,3 detik | Sekitar 15 detik adalah waktu tunggu untuk membuktikan penyerang tidak dapat tersambung |
| RTO | 30 menit | 30,8 detik | Tercapai |
| RPO | 24 jam | 0,9 detik; satu transaksi hilang lalu dicatat ulang | Tercapai, karena cadangan dibuat tepat sebelum serangan |

**Cara membaca angka ini.** Langkahnya dijalankan skrip tanpa jeda manusia dan datanya kecil. Hasilnya membuktikan prosedur bekerja dan menunjukkan batas bawah waktunya, bukan waktu yang akan dicapai orang saat insiden nyata. Cadangan harian otomatis juga belum dipasang, sehingga RPO 24 jam bergantung pada kedisiplinan pengelola.

## Percobaan pertama

Percobaan pada 09:33 UTC tidak menghasilkan insiden. Alamat penyerang masih ditahan pembatas login dari skenario sebelumnya, sehingga semua tebakan dijawab 429, termasuk yang sandinya benar. Simulasi diulang setelah 60 detik. Karena itu D2 pada percobaan kedua mencatat 9 kegagalan: 5 dari percobaan pertama dan 4 dari percobaan kedua.

Simulasi kemudian diulang sekali lagi dari lingkungan yang dibangun dari nol, dan semua tahap kembali berhasil. Pengulangan ketiga dilakukan setelah aplikasi dipindahkan sepenuhnya ke jaringan internal ([bukti](bukti/b-simulasi-ulang.txt)).

## Yang berjalan baik

- Pencatatan perubahan data membuat luas kerusakan diketahui dalam satu perintah.
- Laporan bertanda tangan menjadi pembanding tepercaya untuk menemukan transaksi yang hilang.
- Pemblokiran satu alamat tidak mengganggu pengguna lain.

## Perbaikan

| # | Temuan | Perbaikan | Status |
|---|---|---|---|
| 1 | Cadangan ikut memulihkan sesi lama | `pulihkan` mencabut semua sesi sebelum aplikasi dinyalakan | Sudah diterapkan |
| 2 | Cadangan mengembalikan sandi yang sudah diketahui penyerang | Playbook mewajibkan `ganti-sandi` setelah pemulihan; perintahnya dibuat | Sudah diterapkan |
| 3 | Sandi yang tertebak dalam lima percobaan langsung memberi akses penuh | Autentikasi dua faktor untuk ADMIN | Belum |
| 4 | RPO bergantung pada cadangan manual | Jadwalkan `kelola.ts cadangkan` setiap hari, simpan salinannya di perangkat lain | Belum |
| 5 | Peringatan hanya terlihat bila seseorang membuka log | Kirim peringatan tingkat tinggi ke grup pengurus | Belum |
| 6 | Log berada di komputer yang sama | Kirim salinan log ke komputer lain | Belum |
