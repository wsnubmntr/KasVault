# Tugas Pendahuluan Modul 13: Container, Deployment, dan CI/CD

Nama/NIM : Wisnu Bimantoro / 105224045
Produk : KasVault, aplikasi pencatatan kas organisasi mahasiswa
Repositori : https://github.com/wsnubmntr/KasVault

## 1. Environment variables

| Nama | Kegunaan | Rahasia | Pengembangan | CI (GitHub Actions) | Produksi |
|---|---|---|---|---|---|
| `DATABASE_URL` | Koneksi aplikasi ke PostgreSQL | Ya | `.env` (PostgreSQL lokal). Uji: `.env.test` | Ditulis di `ci.yml`, karena basis datanya sekali pakai | Pengaturan Vercel, koneksi *pooled* Neon |
| `DATABASE_URL_UNPOOLED` | Koneksi langsung untuk migrasi | Ya | Tidak dipakai | Hanya di job migrasi produksi, dari environment secret GitHub | Tidak dipasang di aplikasi |
| `BETTER_AUTH_SECRET` | Menandatangani cookie sesi | Ya | `.env` | Repository secret `AUTH_SECRET_CI` | Pengaturan Vercel, nilai baru yang dibuat acak |
| `BETTER_AUTH_URL` | Alamat dasar aplikasi untuk autentikasi | Tidak | `http://localhost:3000` | `http://localhost:3100` (port Playwright) | Domain HTTPS Vercel |
| `KUNCI_DIR` | Folder kunci tanda tangan laporan | Tidak, tetapi isinya rahasia | Folder di luar repositori | Tidak dipakai; uji membuat kunci sementara | Tidak dipakai, diganti `KUNCI_BUNDEL` |
| `KUNCI_BUNDEL` | Kunci tanda tangan terenkripsi untuk platform tanpa penyimpanan berkas | Ya | Tidak dipakai | Tidak dipakai | Pengaturan Vercel |
| `KUNCI_SANDI` | Membuka kunci privat yang terenkripsi | Ya | `.env` | Tidak dipakai | Pengaturan Vercel, nilai baru |
| `KURS_API_URL`, `CUACA_API_URL` | Mengganti alamat API luar (opsional) | Tidak | Kosong, memakai nilai bawaan | Kosong; uji memakai tiruan | Kosong, memakai nilai bawaan |
| `SANDI_UJI` | Kata sandi akun sintetis untuk pengujian | Ya | `.env.test` | Repository secret `SANDI_UJI` | Tidak boleh dipasang |
| `POSTGRES_PASSWORD` | Kata sandi PostgreSQL pada docker compose | Ya | `.env` | Ditulis di `ci.yml`, sekali pakai | Tidak dipakai |
| `NODE_ENV`, `PORT`, `HOSTNAME` | Mode, port, dan alamat server | Tidak | Diatur Next.js | Diatur Next.js | Diatur Vercel. Pada Docker ditulis di Dockerfile |

Aturan yang berlaku untuk semua variabel:

- Tidak ada variabel berawalan `NEXT_PUBLIC_`, karena nilainya akan ikut tertanam di JavaScript yang dikirim ke peramban.
- Repositori hanya memuat `.env.example` dan `.env.test.example`, tanpa nilai rahasia.
- Secret produksi dibuat baru, bukan disalin dari laptop atau CI.
- Variabel untuk skrip pengelola, misalnya `KUNCI_CADANGAN_SANDI`, hanya diisi di laptop pengelola dan tidak dipasang di CI maupun aplikasi.
- Secret yang dipakai CI juga disimpan sebagai Dependabot secrets, karena workflow yang dipicu Dependabot tidak menerima repository secrets.

## 2. Rencana deployment

| Bagian | Pilihan |
|---|---|
| Platform | Vercel, paket Hobby, membangun dari repositori GitHub |
| Basis data | Neon, paket Free, PostgreSQL 18 |
| Health check | `/api/health` |
| Migrasi | `prisma migrate deploy` dari job GitHub Actions setelah semua uji lulus |
| Pemicu deployment | Perubahan di `main`, yang hanya dapat masuk lewat pull request dengan CI lulus |

**Alasan memilih Vercel**

1. **Gratis tanpa kartu pembayaran.** Render sempat menjadi pilihan pertama karena dapat menjalankan Dockerfile, tetapi meminta kartu saat layanan dibuat.
2. **Mendukung Next.js secara langsung**, tanpa pengaturan server sendiri.
3. **HTTPS otomatis** dan permintaan HTTP dialihkan ke HTTPS.
4. **Region Singapore tersedia**, sama dengan region Neon, sehingga kueri lebih cepat.

Konsekuensinya, aplikasi dapat berjalan di beberapa instance dan tidak memiliki penyimpanan berkas tetap. Batas percobaan login harus disimpan di basis data, dan kunci tanda tangan laporan dibaca dari environment variable.

**Alasan memilih Neon.** Neon menyediakan PostgreSQL 18 gratis, koneksi *pooled* yang cocok untuk platform serverless, dan koneksi langsung untuk migrasi.

**Kuota yang paling mungkin terlampaui**

| Layanan | Kuota gratis per bulan | Akibat bila habis |
|---|---|---|
| Neon | **100 CU-jam per proyek**, tidur setelah 5 menit tidak aktif | Basis data berhenti sampai periode berikutnya |
| Neon | Penyimpanan 1 GB per proyek | Jauh di atas kebutuhan KasVault |
| Vercel | 4 jam Active CPU | Fitur berhenti sampai 30 hari berlalu |

Yang paling berisiko adalah jam komputasi Neon. Dengan ukuran terkecil 0,25 CU, 100 CU-jam cukup untuk 400 jam, sedangkan satu bulan penuh sekitar 720 jam. Jika ada layanan yang memanggil `/api/health` terus-menerus, Neon tidak pernah tidur dan kuotanya habis sebelum akhir bulan.

Pencegahannya: tidak memasang layanan ping, dan pemakaian di dashboard Neon diperiksa setiap minggu menjelang Final Project. Aplikasi dibuka beberapa menit sebelum demonstrasi agar basis datanya sudah aktif.

**Memisahkan basis data produksi dari pratinjau**

1. Basis data produksi berada di branch `production` Neon, dan hanya environment Production di Vercel yang memiliki alamatnya.
2. Deployment pratinjau dimatikan lewat `vercel.json`. Setiap pull request cukup diuji di CI dengan PostgreSQL sekali pakai.
3. Bila pratinjau dibutuhkan, dibuat branch Neon `preview`, dan alamatnya dipasang khusus untuk environment Preview.
4. Alamat migrasi produksi disimpan sebagai environment secret `production` di GitHub yang hanya dapat dipakai dari branch `main`, sehingga pull request tidak dapat membacanya.

## 3. `migrate dev`, `migrate deploy`, dan `db push`

| | `prisma migrate dev` | `prisma migrate deploy` | `prisma db push` |
|---|---|---|---|
| Kegunaan | Membuat dan menerapkan migrasi baru | Menerapkan migrasi yang sudah di-commit | Menyamakan basis data dengan skema secara langsung |
| Membuat berkas migrasi | Ya | Tidak | Tidak |
| Mencatat riwayat di `_prisma_migrations` | Ya | Ya | Tidak |
| Memerlukan *shadow database* | Ya | Tidak | Tidak |
| Risiko terhadap data | Dapat meminta reset bila menemukan perbedaan | Tidak pernah melakukan reset, tetapi isi migrasinya tetap dijalankan | Dapat menghapus kolom atau tabel bila kehilangan data disetujui |
| Tempat pemakaian | Laptop | CI dan produksi | Percobaan skema di lokal |

**Hanya `migrate deploy` yang boleh dijalankan pada produksi**, karena:

1. Yang dijalankan hanya berkas SQL yang sudah di-commit, ditinjau, dan diuji di CI.
2. Perintah ini tidak meminta reset dan tidak membuat perubahan baru.
3. Riwayatnya tercatat, sehingga migrasi yang sudah diterapkan dilewati dan keadaan skema dapat dilacak.

`migrate deploy` tidak otomatis membuat isi migrasi aman. Berkas yang memuat `DROP COLUMN` tetap akan menghapus data, sehingga SQL-nya perlu dibaca sebelum digabungkan.

## 4. Build multi-stage dan output standalone

**Manfaat build multi-stage**

1. **Lebih kecil.** Alat build, kode sumber, dan devDependencies tidak ikut ke image akhir.
2. **Lebih aman.** Isi yang dapat dimanfaatkan penyerang lebih sedikit, dan nilai yang hanya dipakai saat build tidak tersimpan di image akhir.
3. **Build ulang lebih cepat.** Bila `package-lock.json` tidak berubah, tahap `deps` diambil dari cache.

| Tahap | Tugas | Masuk image akhir |
|---|---|---|
| `deps` | `npm ci` | Tidak |
| `builder` | `prisma generate` dan `next build` | Tidak |
| `runner` | Menjalankan `server.js` sebagai pengguna non-root | Ya |

**Manfaat output standalone.** Next.js menelusuri berkas yang benar-benar dipakai, lalu menyalinnya ke `.next/standalone` bersama `server.js`. Image akhir tidak memerlukan seluruh `node_modules` maupun `npm install`.

**Dua folder yang harus disalin manual**

| Folder | Isi | Akibat bila lupa |
|---|---|---|
| `public` | Gambar dan berkas statis | Berkasnya menghasilkan 404 |
| `.next/static` | CSS dan JavaScript untuk peramban | Halaman tampil tanpa gaya dan tombolnya tidak berfungsi |

Keduanya tidak disalin otomatis karena idealnya dilayani oleh CDN.

## 5. Urutan langkah CI

| No | Langkah | Perintah | Alasan urutannya |
|---|---|---|---|
| 1 | Instalasi | `npm ci` | Semua langkah lain membutuhkan dependensi dan klien Prisma |
| 2 | Lint | `npm run lint` | Paling cepat dan tidak membutuhkan basis data |
| 3 | Pemeriksaan tipe | `tsc --noEmit` | Menemukan kesalahan tipe sebelum kode dijalankan |
| 4 | Unit test | `npm run test:unit` | Menguji logika dalam hitungan detik, tanpa basis data |
| 5 | Migrasi uji | `prisma migrate deploy` | Tabel harus ada sebelum uji yang memakai basis data. Berkas migrasinya sekaligus teruji |
| 6 | Build | `npm run build` | Playwright menguji hasil build produksi, sehingga build harus selesai lebih dulu |
| 7 | End-to-end | `playwright test` | Paling lambat dan membutuhkan semua langkah sebelumnya |

Ada dua alasan utama:

1. **Dari yang cepat ke yang lambat.** Kesalahan kecil ketahuan dalam hitungan detik, tanpa menunggu build dan Playwright selesai.
2. **Mengikuti ketergantungan.** End-to-end membutuhkan hasil build dan basis data yang sudah dimigrasi dan diisi data sintetis.

Bila satu langkah gagal, langkah berikutnya tidak dijalankan. Karena itu, langkah yang gagal langsung menunjukkan jenis masalahnya.

Pada KasVault, integration test dijalankan setelah migrasi uji karena membutuhkan PostgreSQL.

## Catatan pemanfaatan AI

Alat: Claude Code. Digunakan untuk mencari acuan di Modul 13 dan dokumentasi resmi, memberi saran, menjelaskan alasan, dan menyusun draf jawaban nomor 1 sampai 5. Daftar variabel nomor 1 dicocokkan dengan pemakaian `process.env` di kode, dan kuota nomor 2 dicocokkan dengan dokumentasi Vercel dan Neon pada 20 Desember 2026.
