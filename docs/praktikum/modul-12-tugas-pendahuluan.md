# Tugas Pendahuluan Modul 12: Pengujian Otomatis

Nama/NIM : Wisnu Bimantoro / 105224045
Produk : KasVault, aplikasi pencatatan kas organisasi mahasiswa
Repositori : https://github.com/wsnubmntr/KasVault

Padanan istilah dengan contoh di modul: **item** menjadi **Kas** dan **Transaksi**. Kas dimiliki bersama, sehingga "milik pengguna lain" berarti Kas yang tidak diikuti pengguna menurut tabel `KasAnggota`.

## 1. Fitur inti dan lapisan uji

| Fitur | Unit test (Vitest, tanpa basis data) | Integration test (Vitest + PostgreSQL uji) | End-to-end test (Playwright) | Skenario negatif |
|---|---|---|---|---|
| Masuk dan pembatasan peran | `skemaMasuk`: format email dan panjang kata sandi. `boleh(pengguna, izin)`: setiap baris matriks akses | Peran dan sesi dibaca dari basis data; `GET /api/v1/pengguna` hanya untuk ADMIN | Masuk lewat `/masuk`, lalu dashboard tampil | Kata sandi salah: pesan galat dan tidak ada sesi. PENGGUNA membuka daftar pengguna: 403 |
| Mengelola Kas | `skemaKasBaru`: nilai sah, batas, dan field tambahan. `cakupanKas`: filter keanggotaan | `POST`, `GET`, `PATCH`, dan `DELETE /api/v1/kas` benar-benar mengubah data; nama ganda menghasilkan 409 | ADMIN menambah Kas lewat `/kas`, lalu Kas tampil di daftar | Tanpa login: 401. PENGGUNA membuat Kas: 403. Membuka Kas yang tidak diikuti: 404 |
| Mencatat transaksi | `skemaTransaksi`: jumlah, jenis, dan kategori. `tambahTransaksiAction` dengan sesi dan Prisma tiruan | Transaksi tersimpan pada Kas yang benar; `createdById` diambil dari sesi | Anggota mengisi formulir di `/transaksi`, lalu transaksi tampil di daftar | `kasId` diganti ke Kas yang tidak diikuti: "Kas tidak ditemukan." dan jumlah transaksi tetap |

Alasan pembagian lapisan:

- **Unit** untuk aturan yang hanya bergantung pada masukan. Uji ini cepat dan langsung menunjuk fungsi yang salah, sehingga kasusnya paling banyak.
- **Integrasi** untuk aturan yang bergantung pada data. Filter keanggotaan baru terbukti bila kuerinya dijalankan pada PostgreSQL.
- **End-to-end** untuk alur lengkap di peramban, karena halaman KasVault berupa async Server Component yang belum didukung Vitest. Jumlahnya sedikit karena paling lambat.

## 2. Kasus uji skema Zod

Entitas utama adalah Kas, dengan skema `skemaKasBaru` di `src/lib/skema.ts`.

Data dasar: `{ nama: "Kas Himpunan", periode: "2026/2027", saldoAwal: "500000.50" }`. Setiap kasus hanya mengubah bagian yang disebut.

| No | Jenis | Masukan | Hasil yang diharapkan |
|---|---|---|---|
| 1 | Sah | Data dasar | Diterima, nilainya tidak berubah |
| 2 | Batas | `nama` 3 karakter: `"abc"` | Diterima |
| 3 | Batas | `nama` 2 karakter: `"ab"` | Ditolak pada `nama` |
| 4 | Batas | `nama` 100 karakter | Diterima |
| 5 | Batas | `nama` 101 karakter | Ditolak pada `nama` |
| 6 | Batas | `saldoAwal: "0"` | Diterima, menjadi `"0.00"` |
| 7 | Batas | `saldoAwal` 11 digit: `"10000000000"` | Ditolak pada `saldoAwal`, karena kolom `Decimal(12,2)` hanya memuat 10 digit sebelum koma |
| 8 | Ditolak | `nama` hanya berisi spasi | Ditolak pada `nama`, karena `.trim()` dijalankan sebelum `.min(3)` |
| 9 | Ditolak | `saldoAwal: "-1"` | Ditolak pada `saldoAwal` |
| 10 | Ditolak | `saldoAwal: 500000` (number) | Ditolak pada `saldoAwal`, karena harus string agar presisinya terjaga |
| 11 | Ditolak | `periode` tidak dikirim | Ditolak pada `periode` |
| 12 | Ditolak | Field tambahan `id: 99` | Ditolak dengan `unrecognized_keys`, karena skema memakai `z.strictObject` (mencegah mass assignment) |

Pada kasus yang ditolak, uji memeriksa nama field yang bermasalah, bukan hanya `success: false`. Dengan begitu uji tidak lulus karena alasan penolakan yang keliru.

## 3. Matriks skenario akses tidak sah

Akun dan ID mengikuti data seed pada nomor 5. Kas 9002 hanya diikuti `pengguna2`.

| Kasus | Endpoint atau halaman | Akun | Status | Alasan | Pemeriksaan tambahan |
|---|---|---|---|---|---|
| Tanpa login | `POST /api/v1/kas` | Tidak ada | **401** | Server belum mengetahui siapa pengirimnya, karena tidak ada sesi yang sah | Jumlah Kas di basis data tetap |
| Tanpa login | Halaman `/kas` | Tidak ada | Dialihkan ke `/masuk` | Halaman ditujukan bagi manusia, sehingga pengunjung diarahkan untuk masuk | URL akhir `/masuk` dan nama Kas tidak tampil |
| Peran salah | `GET /api/v1/pengguna` | `pengguna1` (PENGGUNA) | **403** | Identitasnya sudah dikenali, tetapi perannya tidak memiliki izin `pengguna:lihat` | Respons tidak memuat `@uji.local` |
| Objek milik pengguna lain | `GET /api/v1/kas/9002` | `pengguna1` (PENGGUNA) | **404** | Perannya boleh membaca Kas, tetapi bukan Kas ini. Jawaban 403 akan membocorkan bahwa Kas 9002 ada | Respons tidak memuat nama Kas 9002 |

Kontrol positif: `admin` mendapat 200 pada `GET /api/v1/pengguna`, dan `pengguna2` mendapat 200 pada `GET /api/v1/kas/9002`. Tanpa kontrol ini, uji 403 dan 404 bisa lulus hanya karena endpoint rusak atau datanya tidak ada.

## 4. Basis data uji terpisah

**Alasan**

1. **Uji menulis dan menghapus data.** Data dikosongkan dan diisi ulang sebelum pengujian, sehingga membutuhkan tempat yang aman untuk dihapus.
2. **Hasil harus dapat diulang.** Uji seperti "pengguna1 melihat tepat satu Kas" hanya dapat dipercaya bila keadaan awalnya selalu sama.
3. **Migrasi ikut teruji.** Semua migrasi diterapkan dari basis data kosong, sama seperti yang nanti dilakukan CI.

**Risiko memakai basis data pengembangan**

1. `prisma migrate reset --force` menghapus seluruh tabel beserta isinya tanpa konfirmasi.
2. Data uji tercampur dengan data pengembangan, misalnya Kas dan transaksi palsu muncul di dashboard dan mengubah saldo.
3. Hasil uji tidak stabil. Data lama dapat menggagalkan uji, misalnya karena nama Kas harus unik, atau membuatnya lulus secara kebetulan.
4. Data asli dapat terbawa ke laporan, tangkapan layar, atau log pengujian.

**Pencegahan.** Alamat basis data `produk_uji` disimpan di `.env.test` yang tidak di-commit. Penjaga di berkas setup menghentikan pengujian bila `DATABASE_URL` tidak mengarah ke basis data uji. Integration test dijalankan satu berkas demi satu berkas karena memakai basis data yang sama.

## 5. Data seed sintetis

**Akun**

| Akun | Peran | Kas yang diikuti | Kegunaan |
|---|---|---|---|
| `pengguna1@uji.local` | PENGGUNA | Kas 9001 | Alur inti dan pelaku uji akses tidak sah |
| `pengguna2@uji.local` | PENGGUNA | Kas 9002 | Pemilik objek yang dicoba dibuka `pengguna1` |
| `admin@uji.local` | ADMIN | Tidak perlu, dapat mengelola semua Kas | Kontrol positif dan pengelolaan Kas |

**Kas dan transaksi**

| Kas | Nama | Saldo awal | Transaksi | Pencatat | Saldo akhir |
|---|---|---|---|---|---|
| 9001 | Kas Uji Himpunan | 1.000.000 | Pemasukan "Iuran uji", 50.000 | `pengguna1` | 1.050.000 |
| 9002 | Kas Uji Panitia | 2.000.000 | Pengeluaran "Konsumsi uji", 75.000 | `pengguna2` | 1.925.000 |

Ketentuan seed:

- ID Kas dibuat tetap agar uji IDOR tidak bergantung pada urutan autoincrement.
- Kata sandi semua akun diambil dari variabel `SANDI_UJI` di `.env.test`, bukan ditulis di kode.
- Akun dibuat lewat Better Auth agar kata sandinya di-hash seperti akun biasa. Peran `admin` kemudian diubah langsung di basis data, karena pendaftaran selalu menghasilkan PENGGUNA.

**Alasan tidak memakai data nyata**

1. **Privasi.** Nama, email, dan riwayat iuran anggota adalah data pribadi yang dilindungi UU No. 27 Tahun 2022. Pemiliknya memberikan data itu untuk pencatatan kas, bukan untuk pengujian.
2. **Risiko bocor.** Data uji dapat masuk ke repositori, log CI, dan laporan Playwright yang dibaca orang lain.
3. **Hasil pasti.** Data rekaan selalu sama, sehingga saldo yang diharapkan dapat dihitung lebih dulu.
4. **Kasus dapat diatur.** Keadaan seperti dua pengguna dengan Kas berbeda dapat dibuat sesuai kebutuhan uji.

## Catatan pemanfaatan AI

Alat: Claude Code. Digunakan untuk mencari acuan di Modul 12 dan kode KasVault, memberi saran, menjelaskan alasan, dan menyusun draf jawaban nomor 1 sampai 5. Kasus uji nomor 2 diperiksa dengan menjalankan skemanya, dan status nomor 3 dicocokkan dengan aturan akses di kode.
