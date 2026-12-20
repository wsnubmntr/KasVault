# Playbook Tanggap Insiden: Pengambilalihan Akun dan Perubahan Data

Berlaku untuk peringatan **D1** sampai **D4** pada [alerts-analysis.md](../../security/alerts-analysis.md).

## Target

| Ukuran | Target | Alasan |
|---|---|---|
| RTO (waktu sampai layanan pulih) | 30 menit | Kas dipakai beberapa kali sehari; selama itu transaksi dapat dicatat di kertas |
| RPO (data yang boleh hilang) | 24 jam | Cadangan dibuat setiap hari; transaksi sehari masih dapat dicatat ulang dari nota dan laporan bertanda tangan |

## Peran

| Peran | Tugas | Pemegang |
|---|---|---|
| Koordinator | Menetapkan insiden, memutuskan pemulihan, menutup insiden | Ketua organisasi |
| Teknis | Triase, penahanan, pemulihan, menyimpan bukti | Pengelola aplikasi |
| Komunikasi | Memberi tahu bendahara dan anggota | Sekretaris |

Pada proyek ini ketiganya dipegang Wisnu Bimantoro.

## Langkah

### 1. Deteksi dan triase (paling lama 5 menit)

1. Baca peringatan: `docker logs --tail 20 kv-deteksi`.
2. Catat waktu, alamat IP, dan akun.
3. Cari tindakan akun itu setelah login:
   `docker exec kv-log grep data_diubah /log/kasvault.jsonl`

**Keputusan 1: apakah ini insiden?**

| Temuan | Tindakan |
|---|---|
| Pemilik akun membenarkan kejadian itu, tidak ada perubahan janggal | False positive. Catat dan tutup |
| D1, D3, atau D4 tanpa login berhasil dari alamat itu | Blokir alamat, pantau 24 jam |
| D2, atau ada perubahan data yang tidak dikenali | **Insiden.** Lanjut ke penahanan tanpa menunggu kepastian |

### 2. Penahanan (paling lama 5 menit)

1. `npx tsx deploy/kelola.ts blokir <ip>`
2. `npx tsx deploy/kelola.ts cabut-sesi <email>`
3. Pastikan pengguna lain masih dapat membuka aplikasi.
4. Simpan bukti sebelum ada yang diubah:
   `docker cp kv-log:/log/kasvault.jsonl <folder di luar repositori>`

**Keputusan 2:** bila serangan datang dari banyak alamat atau data terus berubah, hentikan aplikasi dengan `docker stop kv-aplikasi`.

### 3. Pemberantasan

1. Ganti sandi akun: `npx tsx deploy/kelola.ts ganti-sandi <email>`
2. Periksa apakah ada akun ADMIN yang tidak dikenal.
3. Bila `KUNCI_DIR` mungkin terbaca penyerang, rotasi lalu cabut kunci: `npx tsx scripts/kunci.ts rotasi`, kemudian `cabut <kid>`.

### 4. Pemulihan (paling lama 20 menit)

**Keputusan 3: pulihkan atau perbaiki?**

| Keadaan | Tindakan |
|---|---|
| Perubahan sedikit dan semuanya diketahui dari log | Perbaiki lewat aplikasi |
| Ada data yang terhapus, atau luas perubahan tidak jelas | Pulihkan cadangan terakhir **sebelum** login penyerang |

1. `npx tsx deploy/kelola.ts uji-pulih <berkas.kvh>` hanya bila cadangan belum pernah diuji. Perbandingannya memang akan berbeda bila data sudah diubah penyerang.
2. `npx tsx deploy/kelola.ts pulihkan <berkas.kvh>`. Perintah ini juga mencabut semua sesi.
3. **Ulangi `ganti-sandi`.** Cadangan mengembalikan sandi lama yang sudah diketahui penyerang.
4. Bandingkan saldo dengan laporan bertanda tangan terakhir, lalu catat ulang transaksi yang hilang.

Insiden selesai bila sandi lama ditolak, saldo cocok dengan laporan yang sah, dan tidak ada peringatan baru selama satu jam.

### 5. Komunikasi dan evaluasi

- Beri tahu bendahara segera setelah penahanan, dan anggota setelah pemulihan: apa yang terjadi, data yang terdampak, dan yang perlu mereka lakukan.
- Jangan menyebut sandi, token, atau celah yang belum ditutup.
- Tulis evaluasi paling lambat tiga hari: urutan waktu, penyebab, yang berjalan baik, dan perbaikan beserta penanggung jawabnya.
