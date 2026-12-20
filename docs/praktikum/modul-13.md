# Dokumen Teknis Modul 13 -- Container, Deployment, dan CI/CD

Nama/NIM : Wisnu Bimantoro / 105224045
Repositori : https://github.com/wsnubmntr/KasVault
Branch : `praktikum/modul-13`
URL produksi (HTTPS) : **belum diisi, menunggu deployment**
Tautan run CI terakhir : **belum diisi, menunggu push**

## 1. Konfigurasi dan Secrets

| Nama | Kegunaan | Rahasia | Lokal | CI | Produksi |
|---|---|---|---|---|---|
| `DATABASE_URL` | Koneksi PostgreSQL | Ya | `.env`; uji `.env.test` | Ditulis di `ci.yml`, sekali pakai | Pengaturan Render (*pooled* Neon) |
| `DATABASE_URL_UNPOOLED` | Koneksi langsung untuk migrasi | Ya | Tidak dipakai | Environment secret `production`, hanya job migrasi | Tidak dipasang di aplikasi |
| `BETTER_AUTH_SECRET` | Menandatangani cookie sesi | Ya | `.env`, `.env.docker` | Secret `AUTH_SECRET_CI` | Pengaturan Render, nilai baru |
| `BETTER_AUTH_URL` | Alamat dasar autentikasi | Tidak | `http://localhost:3000` | `http://localhost:3100` | Domain HTTPS Render |
| `KUNCI_DIR` | Folder kunci tanda tangan laporan | Isinya rahasia | Folder di luar repositori | Tidak dipakai | `/etc/secrets` (Secret Files Render) |
| `KUNCI_SANDI` | Membuka kunci privat | Ya | `.env` | Tidak dipakai | Pengaturan Render, nilai baru |
| `SANDI_UJI` | Kata sandi akun sintetis | Ya | `.env.test` | Secret `SANDI_UJI` | Tidak dipasang |
| `POSTGRES_PASSWORD` | PostgreSQL pada compose | Ya | `.env` | Ditulis di `ci.yml`, sekali pakai | Tidak dipakai |

Berkas env yang dilacak Git hanya contoh tanpa nilai rahasia:

```text
$ git ls-files | grep env
.env.example
.env.test.example
docs/api/bruno/environments/Local development server.yml
next-env.d.ts
```

Berkas Bruno hanya berisi alamat localhost, dan `next-env.d.ts` adalah berkas tipe Next.js.

## 2. Container

**Dockerfile** ([lihat](../../Dockerfile))

| Tahap | Isi | Ikut ke image akhir |
|---|---|---|
| `deps` | `npm ci`. Diambil dari cache selama `package-lock.json` tidak berubah | Tidak |
| `builder` | `prisma generate` dan `next build`. Dipakai juga oleh layanan `migrate` | Tidak |
| `runner` | `server.js`, `node_modules` hasil penelusuran, `.next/static`, dan `public`; berjalan sebagai `node` (uid 1000) | Ya |

`DATABASE_URL` saat build hanya nilai tiruan di depan perintah `RUN`, sehingga tidak tersimpan sebagai `ENV`. `docker history` tidak menampilkan rahasia.

**.dockerignore** ([lihat](../../.dockerignore)) mengecualikan `.env` dan `.env.*` agar rahasia tidak tersalin oleh `COPY . .`, serta `node_modules`, `.git`, pengujian, dan dokumen.

**Ukuran image**

| Image | Ukuran |
|---|---|
| `runner` dengan standalone | **374 MB** |
| `builder` (kode sumber dan semua dependensi) | 1,72 GB |

Standalone hanya menyalin berkas `node_modules` yang benar-benar dipakai. Mode ini diaktifkan lewat `BUILD_STANDALONE=1` khusus di Docker, karena `next start` yang dipakai Playwright tidak mendukungnya.

**compose.yaml** ([lihat](../../compose.yaml)). Urutannya: `db` sehat, `migrate` selesai dengan kode 0, lalu `app` menyala.

```text
SERVICE   IMAGE                    STATUS
app       kasvault-lokal-app       Up 6 seconds (healthy)
db        postgres:18-alpine       Up 24 seconds (healthy)
migrate   kasvault-lokal-migrate   Exited (0) 7 seconds ago
```

**Health check** ([route.ts](../../src/app/api/health/route.ts))

| Keadaan | Status | Respons |
|---|---|---|
| Basis data hidup | 200 | `{"status":"ok","waktu":"2026-12-20T11:43:47.425Z"}` |
| `docker compose stop db` | 503 | `{"status":"gagal","komponen":"database"}` |
| `docker compose start db` | 200 | Pulih tanpa memulai ulang `app` |

Pesan galat asli hanya ditulis di log server, karena dapat memuat alamat basis data. Bukti lengkap: [m13-compose.txt](../bukti/m13-compose.txt).

**Perbedaan dengan contoh modul**

| Modul | KasVault | Alasan |
|---|---|---|
| `node:24-slim` | `node:24-alpine` | Alpine sudah dipakai sejak awal, lebih kecil, dan menyediakan `wget` untuk health check |
| `npm ci --ignore-scripts` dan `postinstall` | `npm ci` biasa, `prisma generate` dijalankan terpisah | Mesin migrasi Prisma harus terpasang saat build, karena layanan migrasi di `deploy/` tidak memiliki akses internet |
| Port `3000:3000` | `127.0.0.1:3000:3000` | Hanya dapat dibuka dari laptop sendiri |
| `DATABASE_URL_UNPOOLED` dibaca `prisma.config.ts` | Job migrasi mengisi `DATABASE_URL` dengan koneksi langsung | Bila variabel itu ada di `.env` laptop, `prisma migrate reset` untuk pengujian dapat mengenai basis data produksi |

## 3. Migrasi Basis Data

Keluaran di compose:

```text
Datasource "db": PostgreSQL database "produk", schema "public" at "db:5432"
3 migrations found in prisma/migrations
Applying migration `20261031094544_init_kasvault`
Applying migration `20261031103231_tambah_kategori_transaksi`
Applying migration `20261218122441_auth_dan_keanggotaan_kas`
All migrations have been successfully applied.
```

Keluaran di produksi: **belum diisi, menunggu deployment**.

| Perintah | Di produksi | Alasan |
|---|---|---|
| `migrate deploy` | **Ya** | Hanya menerapkan migrasi yang sudah di-commit dan diuji CI, tanpa reset |
| `migrate dev` | Tidak | Membuat migrasi baru dan dapat meminta reset |
| `db push` | Tidak | Mengubah skema tanpa riwayat migrasi dan dapat menghapus kolom |

## 4. Continuous Integration

Workflow: [ci.yml](../../.github/workflows/ci.yml). Berjalan pada setiap pull request dan push ke `main`.

| No | Langkah | Alasan urutan |
|---|---|---|
| 1 | Instalasi (`npm ci`, `prisma generate`) | Dibutuhkan semua langkah lain |
| 2 | Lint | Cepat, tanpa basis data |
| 3 | Pemeriksaan tipe | Menemukan kesalahan sebelum kode dijalankan |
| 4 | Unit test | Hitungan detik, tanpa basis data |
| 5 | Migrasi uji | Tabel harus ada sebelum uji berikutnya |
| 6 | Integration test | Membutuhkan PostgreSQL yang sudah dimigrasi |
| 7 | Build | Playwright menguji hasil build ini |
| 8 | End-to-end | Paling lambat dan bergantung pada semua langkah sebelumnya |

Pengamanan workflow:

- `permissions: contents: read`, sehingga token tidak dapat mengubah repositori.
- PostgreSQL dibuang setelah run, dan penjaga pengujian menolak basis data selain `produk_uji`.
- Job `migrasi-produksi` hanya berjalan setelah `uji` lulus, hanya pada push ke `main`, dan rahasianya berada di environment `production`.
- Laporan Playwright diunggah walaupun ada uji yang gagal.

| Bukti | Tautan |
|---|---|
| Run hijau | [50632741335](https://github.com/wsnubmntr/KasVault/actions/runs/50632741335), commit `8aa67c7` |
| Run merah yang disengaja | [50632998592](https://github.com/wsnubmntr/KasVault/actions/runs/50632998592), commit `0a83a2a`: status 503 pada `/api/health` diubah menjadi 500, sehingga unit test gagal |
| Run hijau setelah perbaikan | **belum diisi** |
| Aturan status check wajib pada `main` | **belum diisi** |

Sebelum push, perintah yang sama dijalankan di container Linux `node:24` yang bersih dengan PostgreSQL 18. Semua langkah lulus:

| Langkah | Waktu |
|---|---|
| Instalasi | 71 detik |
| Lint | 12 detik |
| Pemeriksaan tipe | 11 detik |
| Unit test | 4 detik |
| Migrasi | 3 detik |
| Integration test | 9 detik |
| Build | 29 detik |
| Unduh peramban | 107 detik |
| End-to-end | 25 detik |

Di laptop, `npm run uji:semua` juga lulus: 176 uji Vitest dan 20 uji Playwright.

## 5. Deployment dan Uji Asap

| Bagian | Pilihan | Alasan |
|---|---|---|
| Aplikasi | Render Free, dari Dockerfile | Satu proses yang terus berjalan, sehingga batas percobaan login di memori tetap bekerja. Secret Files dapat menyimpan kunci tanda tangan laporan |
| Basis data | Neon Free | PostgreSQL gratis Render kedaluwarsa setelah 30 hari |

**Kuota yang diawasi:** 100 CU-jam Neon per bulan. Health check Render memeriksa basis data setiap beberapa detik, sehingga Neon tidak tidur selama aplikasi menyala. Karena itu aplikasi dibiarkan tidur saat tidak dipakai, dan tidak dipasang layanan ping.

Uji asap dijalankan dengan `bash scripts/uji-asap.sh <URL>`, yang hanya membaca data. Hasil dan tangkapan layar cookie `Secure`: **belum diisi, menunggu deployment**.

## 6. Kendala dan Penyelesaian

| Kendala | Penyebab | Penyelesaian |
|---|---|---|
| Image Docker memakai Node 22, sedangkan modul meminta 24 LTS | Dockerfile dari tugas sebelumnya | Image dasar dinaikkan ke Node 24 dan diuji ulang |
| `next start` memperingatkan mode standalone | Mode itu aktif di semua lingkungan | Diaktifkan hanya saat build Docker |
| Header HSTS dapat terkirim dua kali di belakang Nginx | Next.js dan Nginx sama-sama mengirimkannya | Nginx di `deploy/` menyembunyikan header dari aplikasi |
| `npm ci` gagal `ECONNRESET` pada simulasi pertama | Jaringan terputus saat mengunduh paket | Diulang dan lulus |
| Ada dua berkas compose di akar proyek | `docker-compose.yml` dari tugas sebelumnya masih ada | Docker otomatis memakai `compose.yaml`; peringatannya dapat diabaikan |

## 7. Catatan Pemanfaatan AI

| Aspek | Keterangan |
|---|---|
| Alat | Claude Code (Claude Opus 5.5) |
| Bagian yang dibantu | Penulisan Dockerfile, compose, workflow, health check, dan draf dokumen ini, serta menjalankan pengujiannya di laptop |
| Perintah utama | Mengerjakan praktikum sesuai Modul 13 pada KasVault |
| Cara verifikasi | Container dijalankan dan basis datanya dihentikan untuk memeriksa 200 dan 503, workflow diperiksa dengan `actionlint`, dan `npm run uji:semua` |
