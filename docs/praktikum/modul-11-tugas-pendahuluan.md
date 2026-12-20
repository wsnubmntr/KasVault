# Tugas Pendahuluan Modul 11: Laboratorium Keamanan Aplikasi Web

Nama/NIM : Wisnu Bimantoro / 105224045
Produk : KasVault, aplikasi pencatatan kas organisasi mahasiswa
Repositori : https://github.com/wsnubmntr/KasVault

Padanan istilah dengan contoh di modul: **item** menjadi **Kas** dan **Transaksi**. Kas dimiliki bersama, sehingga kepemilikan dinyatakan lewat tabel `KasAnggota`, bukan kolom `pemilikId`.

## 1. Matriks akses

KasVault memiliki dua peran, PENGGUNA dan ADMIN. Tamu adalah pengunjung yang belum masuk.

### Halaman

| Aksi | Rute | Tamu | PENGGUNA | ADMIN | Aturan kepemilikan |
|---|---|---|---|---|---|
| Melihat dashboard | `/` | Ke `/masuk` | Ya | Ya | PENGGUNA: hanya transaksi dari Kas yang diikuti |
| Melihat daftar Kas | `/kas` | Ke `/masuk` | Ya | Ya | PENGGUNA: hanya Kas yang diikuti |
| Melihat daftar transaksi | `/transaksi` | Ke `/masuk` | Ya | Ya | PENGGUNA: hanya dari Kas yang diikuti |
| Melihat detail transaksi | `/transaksi/[id]` | Ke `/masuk` | Ya | Ya | Di luar Kas yang diikuti: halaman tidak ditemukan |
| Melihat tujuan keuangan (simulasi) | `/tujuan` | Ke `/masuk` | Lihat saja | Ya | Tidak ada data pemilik di database |

### Route Handler

| Aksi | Rute | Tamu | PENGGUNA | ADMIN | Aturan kepemilikan |
|---|---|---|---|---|---|
| Daftar dan pencarian Kas | `GET /api/v1/kas` | 401 | 200 | 200 | PENGGUNA: hanya Kas yang diikuti |
| Membuat Kas | `POST /api/v1/kas` | 401 | 403 | 201 | Ditentukan oleh peran |
| Detail Kas | `GET /api/v1/kas/[id]` | 401 | 200 atau 404 | 200 | 404 bila bukan anggota |
| Mengubah Kas | `PATCH /api/v1/kas/[id]` | 401 | 403 | 200 | Ditentukan oleh peran |
| Menghapus Kas | `DELETE /api/v1/kas/[id]` | 401 | 403 | 204 | Ditentukan oleh peran; 409 bila masih ada transaksi |
| Transaksi suatu Kas | `GET /api/v1/kas/[id]/transaksi` | 401 | 200 atau 404 | 200 | 404 bila bukan anggota |
| Daftar pengguna | `GET /api/v1/pengguna` | 401 | 403 | 200 | Ditentukan oleh peran |
| Suhu kampus | `GET /api/v1/cuaca` | Ya | Ya | Ya | Data publik |
| Daftar, masuk, dan keluar | `/api/auth/*` | Ya | Ya | Ya | Ditangani Better Auth |

### Server Action

Server Action tidak membalas dengan kode HTTP, sehingga penolakannya berupa pesan.

| Aksi | Server Action | Tamu | PENGGUNA | ADMIN | Aturan kepemilikan |
|---|---|---|---|---|---|
| Menambah Kas | `tambahKasAction` | Ditolak | Ditolak | Ya | Ditentukan oleh peran |
| Mengubah Kas | `ubahKasAction` | Ditolak | Ditolak | Ya | Ditentukan oleh peran |
| Menghapus Kas | `hapusKasAction` | Ditolak | Ditolak | Ya | Ditentukan oleh peran |
| Menambah anggota | `tambahAnggotaKasAction` | Ditolak | Ditolak | Ya | Ditentukan oleh peran |
| Mengeluarkan anggota | `hapusAnggotaKasAction` | Ditolak | Ditolak | Ya | Ditentukan oleh peran |
| Mencatat transaksi | `tambahTransaksiAction` | Ditolak | Ya | Ya | PENGGUNA: hanya pada Kas yang diikuti |
| Mengubah transaksi | `ubahTransaksiAction` | Ditolak | Ditolak | Ya | Ditentukan oleh peran |
| Menghapus transaksi | `hapusTransaksiAction` | Ditolak | Ditolak | Ya | Ditentukan oleh peran |

Izin yang tidak tercantum selalu ditolak (*deny by default*). Aturannya ada di `src/lib/otorisasi.ts`.

## 2. Titik masuk dan kategori OWASP Top 10:2025

| No | Titik masuk | Jenis | Kategori | Risiko |
|---|---|---|---|---|
| 1 | `/api/v1/kas/[id]` dan `/api/v1/kas/[id]/transaksi` | Route Handler, parameter URL | A01 | ID diganti untuk membuka Kas orang lain (IDOR) |
| 2 | `kasId` pada `tambahTransaksiAction` | Server Action | A01 | Nilai formulir diubah agar transaksi masuk ke Kas yang tidak diikuti |
| 3 | `GET /api/v1/kas?nama=` | Pencarian | A05 | Masukan mengubah struktur perintah SQL bila disambung sebagai teks |
| 4 | Nama transaksi pada formulir `/transaksi` | Formulir | A05 | HTML berbahaya tersimpan lalu dijalankan saat transaksi dibuka (stored XSS) |
| 5 | `/masuk` dan `POST /api/auth/sign-in/email` | Formulir, Route Handler | A07, A09 | Kata sandi ditebak berulang kali tanpa dibatasi atau tercatat |
| 6 | `/registrasi` dan `POST /api/auth/sign-up/email` | Formulir, Route Handler | A01, A07 | Pendaftar menyisipkan `role=ADMIN`, atau menebak email yang sudah terdaftar |
| 7 | Header respons semua halaman | Konfigurasi | A02 | Tanpa CSP, dan `X-Powered-By` membocorkan kerangka kerja |
| 8 | `package.json` dan `package-lock.json` | Dependensi | A03 | Paket pihak ketiga memiliki celah yang sudah diketahui |

## 3. Skenario uji

Semua skenario dijalankan di localhost. Ani dan Budi adalah akun rekaan berperan PENGGUNA. Ani anggota Kas 1, sedangkan Budi bukan. Kode rentan hanya dibuat sementara dan dihapus setelah bukti tersimpan.

### A01: Broken Access Control (IDOR)

| Bagian | Isi |
|---|---|
| Langkah | 1. Masuk sebagai Budi dan simpan cookie di `.lab/budi.txt`. 2. Minta Kas 1 milik Ani. 3. Coba ubah nama Kas 1. 4. Ulangi langkah 2 sebagai Ani. |
| Permintaan | `GET /api/v1/kas/1` dan `PATCH /api/v1/kas/1` dengan isi `{"nama":"Diubah oleh Budi"}` |
| Bila rentan | Budi mendapat 200 pada keduanya, dan nama Kas berubah |
| Bila aman | `GET` Budi mendapat 404, `PATCH` Budi mendapat 403, dan `GET` Ani tetap 200 |

`PATCH` dijawab 403, bukan 404 seperti contoh modul, karena PENGGUNA memang tidak berwenang mengubah Kas mana pun. Peran diperiksa sebelum ID dicari, sehingga jawaban itu tidak membocorkan apakah Kas 1 ada.

### A05: Injection

**SQL injection**

| Bagian | Isi |
|---|---|
| Langkah | 1. Masuk sebagai Ani. 2. Cari Kas dengan kata biasa. 3. Ulangi dengan payload. |
| Payload | `GET /api/v1/kas?nama=` diisi `%' OR 1=1 -- ` (di-encode dengan `--data-urlencode`) |
| Bila rentan | Kas yang tidak diikuti Ani ikut tampil, karena `OR 1=1` membuat syarat keanggotaan tidak berlaku |
| Bila aman | `data` berupa larik kosong, karena payload dicari sebagai teks biasa |

**Stored XSS**

| Bagian | Isi |
|---|---|
| Langkah | 1. Sebagai Ani, catat transaksi dengan payload sebagai nama transaksi. 2. Buka `/transaksi/[id]` transaksi itu. |
| Payload | `<img src=x onerror="alert('XSS ' + document.domain)">` |
| Bila rentan | Dialog `XSS localhost` muncul. Bila yang membukanya ADMIN, skrip berjalan dengan hak ADMIN |
| Bila aman | Payload tampil sebagai teks dan tidak ada dialog |

### A02: Security Misconfiguration

| Bagian | Isi |
|---|---|
| Langkah | 1. Jalankan `node scripts/cek-header.mjs`. 2. Periksa header dengan `curl -I http://localhost:3000/masuk`. |
| Permintaan | `GET /` dan `HEAD /masuk` |
| Bila rentan | `Content-Security-Policy`, `X-Content-Type-Options`, `Referrer-Policy`, dan `Permissions-Policy` tidak ada, sedangkan `X-Powered-By: Next.js` terlihat |
| Bila aman | Keempat header ada, `X-Powered-By` hilang, dan skrip keluar dengan kode 0 |

## 4. Perbedaan `$queryRaw` dan `$queryRawUnsafe`

| | `$queryRaw` dengan tagged template | `$queryRawUnsafe` dengan template literal |
|---|---|---|
| Yang diterima Prisma | Potongan SQL dan nilai secara terpisah | Satu string SQL yang sudah jadi |
| Perlakuan `${nilai}` | Menjadi parameter (`$1`) | Menyatu dengan perintah SQL |
| Akibatnya | Nilai selalu dibaca sebagai data | Nilai dapat mengubah perintah |

Contoh masukan: `%' OR 1=1 -- `

**Aman**

```ts
const pola = `%${nama}%`;
await prisma.$queryRaw`SELECT id, nama FROM "Kas" WHERE nama ILIKE ${pola}`;
```

Database menerima `... WHERE nama ILIKE $1`. Seluruh masukan, termasuk tanda kutipnya, hanya menjadi teks yang dicari.

**Berbahaya**

```ts
await prisma.$queryRawUnsafe(
  `SELECT id, nama FROM "Kas" WHERE nama ILIKE '%${nama}%'`
);
```

Database menerima perintah berikut:

```sql
SELECT id, nama FROM "Kas" WHERE nama ILIKE '%%' OR 1=1 -- %'
```

Tanda kutip pada masukan menutup teks, `OR 1=1` membuat syarat selalu benar, dan `--` menjadikan sisanya komentar. Akibatnya semua Kas tampil.

Keduanya terlihat mirip karena sama-sama memakai `${...}`. Pembedanya adalah tanda kurung: tanpa kurung, Prisma menerima nilai secara terpisah; dengan kurung, JavaScript sudah menggabungkannya lebih dulu. KasVault memakai `findMany`, yang juga mengirim nilai sebagai parameter.

## 5. Data pada log keamanan

| Boleh dicatat | Tidak boleh dicatat |
|---|---|
| Jenis kejadian, misalnya `login_gagal` atau `akses_ditolak` | Kata sandi, termasuk yang salah |
| Waktu dalam format ISO 8601 | Isi cookie dan token sesi |
| ID pengguna | `BETTER_AUTH_SECRET` dan `DATABASE_URL` |
| ID objek, misalnya `kasId` | Alamat email lengkap |
| Rute dan metode, misalnya `GET /api/v1/kas/[id]` | Isi lengkap permintaan atau formulir |
| Email yang disamarkan, misalnya `b***@contoh.test` | Rincian keuangan, misalnya saldo dan jumlah transaksi |

Kata sandi yang salah tetap dilarang karena sering hanya berbeda satu huruf dari yang benar. Setiap kejadian ditulis sebagai satu baris JSON agar karakter baris baru tidak dapat dipakai untuk memalsukan baris log.

## 6. Pernyataan batas etis

Saya, Wisnu Bimantoro (105224045), akan mematuhi batas berikut selama praktikum:

1. **Target:** saya hanya menguji KasVault, produk saya sendiri.
2. **Lingkungan:** pengujian hanya dilakukan di localhost pada komputer saya. Saya tidak mengirim payload ke produk teman, situs kampus, situs yang di-deploy pihak lain, atau layanan publik.
3. **Data:** saya hanya memakai akun dan data rekaan dengan domain `contoh.test`.
4. **Kode rentan:** saya hanya membuatnya sementara dan menghapusnya sebelum pull request digabungkan. Cookie di `.lab/` dan rahasia di `.env` tidak masuk ke repositori.
5. **Celah pada produk orang lain:** saya tidak mengujinya, tidak memanfaatkannya, dan tidak menyebarkannya. Saya melaporkannya secara pribadi kepada pemilik repositori atau asisten.

Saya memahami bahwa mengakses sistem milik orang lain tanpa izin merupakan pelanggaran akademik dan dapat melanggar hukum, antara lain Pasal 30 UU ITE.

## Catatan pemanfaatan AI

Draf jawaban ini disusun dengan bantuan Claude Code berdasarkan kode KasVault dan Modul 11. Matriks akses dan titik masuk dicocokkan dengan kode sumber. Hasil pada skenario uji adalah perkiraan sebelum praktikum, bukan hasil pengujian.
