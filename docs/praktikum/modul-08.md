# Dokumen Teknis Modul 8 — REST API KasVault

**Nama:** Wisnu Bimantoro
**NIM:** 105224045
**Mata Kuliah:** Praktikum Pengembangan Aplikasi Web
**Modul:** 8 — REST API dan OpenAPI
**Proyek:** KasVault
**Branch:** `praktikum/modul-08`
**Tanggal dokumentasi:** 29 November 2026

## 1. Tujuan Praktikum

Praktikum ini mendokumentasikan API REST KasVault yang dibuat dengan Next.js App Router, Prisma ORM, PostgreSQL, dan Zod. Cakupan API menggunakan model `Kas` serta relasinya dengan `Transaksi`, memvalidasi masukan, mengembalikan Problem Details untuk kondisi error yang ditangani, dan mendeskripsikan kontrak API dalam OpenAPI 3.1.0.

Nominal Decimal dikirim dalam JSON sebagai string, bukan number, agar tidak kehilangan presisi akibat konversi floating-point. API Modul 8 pada cakupan ini tidak menerapkan autentikasi API.

## 2. Lingkungan dan Cakupan

Implementasi berada pada route handlers di `src/app/api/v1/kas/`. Dokumen kontrak API berada di `docs/api/openapi.yaml`. Panduan khusus Modul 8 belum tersedia di `docs/praktikum`; struktur dokumen mengikuti pola dokumen Modul 7 yang tersedia.

### 2.1 Enam Operasi API

| No. | Metode dan endpoint | Perilaku utama |
|---|---|---|
| 1 | `GET /api/v1/kas` | Daftar Kas dengan pagination dan filter `nama`/`periode`. Data diurutkan berdasarkan ID menaik. |
| 2 | `POST /api/v1/kas` | Membuat Kas. Sukses `201 Created` dengan header `Location`; nama duplikat menghasilkan `409`. |
| 3 | `GET /api/v1/kas/{id}` | Mengambil detail Kas. ID invalid `400`, Kas tidak ditemukan `404`. |
| 4 | `PATCH /api/v1/kas/{id}` | Memperbarui satu atau lebih field Kas. Body JSON malformed `400`, JSON valid tetapi tidak lolos Zod `422`. |
| 5 | `DELETE /api/v1/kas/{id}` | Menghapus Kas tanpa transaksi dengan `204`. Kas yang masih memiliki transaksi ditolak dengan `409` sesuai `onDelete: Restrict`. |
| 6 | `GET /api/v1/kas/{id}/transaksi` | Mengambil transaksi milik Kas dengan pagination; urutan tanggal terbaru dahulu, lalu ID menurun. |

### 2.2 Aturan Pagination dan Respons

- Parameter `halaman` dimulai dari 1 dan default-nya 1.
- Parameter `batas` default-nya 10 dan nilai maksimum 50.
- Daftar Kas mendukung filter `nama` dan `periode` berupa pencarian substring yang case-insensitive.
- Respons koleksi menggunakan struktur `data` dan `meta` (`halaman`, `batas`, `total`).
- Nilai `saldoAwal` dan `jumlah` dikembalikan sebagai string Decimal.
- Error yang ditangani API memakai media type `application/problem+json`. Kesalahan validasi path/query menghasilkan `400`; body JSON malformed `400`; body JSON valid yang gagal validasi Zod `422`.

## 3. Kasus Pengujian

Seluruh 20 kasus utama berikut diuji langsung melalui HTTP lokal menggunakan PowerShell. Hasil aktual mencatat hanya status atau informasi yang tersedia dari pengujian; body respons tidak ditambahkan bila tidak tercatat.

| No. | Metode dan endpoint | Input | Hasil yang diharapkan | Hasil aktual | Status |
|---:|---|---|---|---|---|
| 1 | `GET /api/v1/kas` | Tanpa query | `200`; daftar Kas | Berhasil; body respons tidak dicatat | **LULUS — HTTP lokal (PowerShell)** |
| 2 | `GET /api/v1/kas` | Query pagination; nilai tidak dicatat | `200`; daftar Kas dengan pagination | Berhasil; parameter dan body respons tidak dicatat | **LULUS — HTTP lokal (PowerShell)** |
| 3 | `GET /api/v1/kas` | Filter nama; nilai filter tidak dicatat | `200`; daftar Kas terfilter | Berhasil; body respons tidak dicatat | **LULUS — HTTP lokal (PowerShell)** |
| 4 | `GET /api/v1/kas?batas=51` | Batas pagination `51` | `400` | `400` | **LULUS — HTTP lokal (PowerShell)** |
| 5 | `GET /api/v1/kas/1` | ID Kas `1` | `200`; detail Kas | Berhasil; body respons tidak dicatat | **LULUS — HTTP lokal (PowerShell)** |
| 6 | `GET /api/v1/kas/abc` | ID bukan bilangan | `400` | `400` | **LULUS — HTTP lokal (PowerShell)** |
| 7 | `GET /api/v1/kas/99999` | ID Kas tidak ditemukan | `404` | `404` | **LULUS — HTTP lokal (PowerShell)** |
| 8 | `PATCH /api/v1/kas/1` | Body kosong `{}` | `422` | `422` | **LULUS — HTTP lokal (PowerShell)** |
| 9 | `GET /api/v1/kas/1/transaksi` | Kas ID `1` | `200`; daftar transaksi terkait | Berhasil; body respons tidak dicatat | **LULUS — HTTP lokal (PowerShell)** |
| 10 | `GET /api/v1/kas/1/transaksi` | Query pagination; nilai tidak dicatat | `200`; transaksi dengan pagination | Berhasil; parameter dan body respons tidak dicatat | **LULUS — HTTP lokal (PowerShell)** |
| 11 | `GET /api/v1/kas/abc/transaksi` | ID Kas bukan bilangan | `400` | `400` | **LULUS — HTTP lokal (PowerShell)** |
| 12 | `GET /api/v1/kas/{id-tidak-ditemukan}/transaksi` | ID Kas tidak ditemukan | `404` | `404` | **LULUS — HTTP lokal (PowerShell)** |
| 13 | `POST /api/v1/kas` | Body valid untuk Kas dummy; rincian body tidak dicatat | `201`; Kas dibuat | Berhasil; ID Kas yang dibuat `7` | **LULUS — HTTP lokal (PowerShell)** |
| 14 | `POST /api/v1/kas` | Nama kosong | `422` | `422` | **LULUS — HTTP lokal (PowerShell)** |
| 15 | `PATCH /api/v1/kas/7` | Perbarui periode menjadi `2027/2028` | `200`; data Kas diperbarui | Berhasil; periode berubah menjadi `2027/2028` | **LULUS — HTTP lokal (PowerShell)** |
| 16 | `POST /api/v1/kas` | JSON rusak; teks body tidak dicatat | `400` | `400` | **LULUS — HTTP lokal (PowerShell)** |
| 17 | `POST /api/v1/kas` | Nama duplikat; nilai nama tidak dicatat | `409` | `409` | **LULUS — HTTP lokal (PowerShell)** |
| 18 | `DELETE /api/v1/kas/7` | Hapus Kas dummy ID `7` | `204`; tanpa body | `204` | **LULUS — HTTP lokal (PowerShell)** |
| 19 | `GET /api/v1/kas/7` | Periksa Kas ID `7` setelah DELETE | `404` | `404` | **LULUS — HTTP lokal (PowerShell)** |
| 20 | `DELETE /api/v1/kas/1` | Kas ID `1` masih memiliki transaksi | `409` | `409` | **LULUS — HTTP lokal (PowerShell)** |

### 3.1 Kasus Tambahan di Luar 20 Kasus Utama

| Metode dan endpoint | Input | Hasil yang diharapkan | Hasil aktual | Status |
|---|---|---|---|---|
| `PATCH /api/v1/kas/5` | Body PATCH valid; rincian body tidak dicatat | `404` karena Kas tidak ditemukan | `404` | **LULUS — HTTP lokal (PowerShell)** |

### 3.2 Ringkasan Hasil Pengujian

Semua 20 kasus utama yang dicatat berstatus **LULUS** berdasarkan pengujian langsung melalui HTTP lokal menggunakan PowerShell (20/20, 100%). Satu kasus tambahan PATCH ID `5` juga menghasilkan `404` dan lulus, tetapi dihitung terpisah dari 20 kasus utama. Pengujian ini bukan pengujian melalui Bruno atau Thunder Client.

Kasus mutasi yang dilaporkan mencakup pembuatan Kas dummy ID `7`, perubahan periodenya, dan penghapusannya; GET setelah penghapusan menghasilkan `404`. Penghapusan Kas ID `1` yang masih memiliki transaksi menghasilkan `409`. Body response tidak dicatat dalam hasil yang tersedia sehingga tidak disalin atau direka dalam tabel.

## 4. Contoh Perintah `curl.exe` untuk Windows PowerShell

Kasus pada tabel di atas dijalankan langsung melalui HTTP lokal menggunakan PowerShell. Perintah `curl.exe` berikut merupakan contoh tambahan yang dapat dijalankan dari PowerShell; ini tidak menyatakan pengujian dilakukan melalui Bruno atau Thunder Client.

```powershell
$baseUrl = 'http://localhost:3000'

# Daftar Kas dan filter
curl.exe -i "$baseUrl/api/v1/kas"
curl.exe -i "$baseUrl/api/v1/kas?halaman=1&batas=2&nama=Kelas&periode=2026"

# ID invalid: diharapkan 400 Problem Details
curl.exe -i "$baseUrl/api/v1/kas/abc"
curl.exe -i -X PATCH "$baseUrl/api/v1/kas/abc" `
  -H 'Content-Type: application/json' `
  --data-raw '{"periode":"2027/2028"}'

# PATCH body tidak valid: diharapkan 422
curl.exe -i -X PATCH "$baseUrl/api/v1/kas/1" `
  -H 'Content-Type: application/json' `
  --data-raw '{}'

# Transaksi relasi: pagination default dan eksplisit
curl.exe -i "$baseUrl/api/v1/kas/1/transaksi"
curl.exe -i "$baseUrl/api/v1/kas/1/transaksi?halaman=2&batas=2"
```

Operasi berikut mengubah database. Jalankan hanya setelah memastikan `DATABASE_URL` mengarah ke database test/dummy yang disetujui; jangan jalankan pada data KasVault asli.

```powershell
# MUTASI: buat record test; gunakan hanya pada database disposable yang disetujui.
curl.exe -i -X POST "$baseUrl/api/v1/kas" `
  -H 'Content-Type: application/json' `
  --data-raw '{"nama":"Kas Praktikum Uji","periode":"2026/2027","saldoAwal":"25000.50"}'

# DESTRUKTIF: ganti ID hanya dengan ID fixture disposable yang sudah diverifikasi.
# Jangan jalankan pada Kas yang berisi data asli.
$idKasDisposable = '<ID_KAS_DISPOSABLE>'
curl.exe -i -X DELETE "$baseUrl/api/v1/kas/$idKasDisposable"
```

## 5. Kendala dan Penyelesaian

### 5.1 Respons ID Invalid Berbeda antara Source dan Server

Pada pengujian awal, server dev lama mengembalikan `422` untuk ID invalid. Pemeriksaan menunjukkan helper `bacaId()` dan ketiga handler sudah menetapkan `400`; proses Next.js yang masih melayani request dimulai sebelum perubahan source. Setelah server dev direstart, pengujian HTTP live mengembalikan `400` untuk GET, PATCH, dan DELETE ID invalid. Validasi body PATCH tetap `422` untuk JSON valid yang gagal schema dan `400` untuk JSON malformed.

### 5.2 Verifikasi Database

Pengujian HTTP yang dilaporkan mencakup pembuatan dan penghapusan Kas dummy ID `7`, PATCH periodenya, serta konflik penghapusan Kas ID `1` yang masih memiliki transaksi. Hasil yang dicatat adalah hasil HTTP; tidak ada klaim pemeriksaan tambahan melalui Prisma Studio atau terhadap isi database di luar hasil tersebut.

## 6. Catatan Pemanfaatan AI

AI membantu merangkum kontrak dari route dan OpenAPI, menyusun daftar kasus uji, serta menyiapkan draf dokumentasi dan contoh perintah PowerShell.

Daftar hasil pada bagian pengujian disusun berdasarkan hasil HTTP lokal yang dilaporkan. AI membantu menyusun dan memperbarui dokumentasi; tidak ada klaim bahwa Bruno atau Thunder Client digunakan.

## Kesimpulan

KasVault memiliki enam operasi API v1 untuk koleksi Kas, detail Kas, dan transaksi terkait Kas. Dua puluh kasus utama pengujian HTTP lokal melalui PowerShell dilaporkan lulus, termasuk validasi, operasi terhadap Kas dummy, dan konflik penghapusan Kas yang masih memiliki transaksi. Satu kasus PATCH tambahan juga lulus dan dicatat terpisah.
