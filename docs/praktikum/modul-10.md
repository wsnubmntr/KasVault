# Dokumen Teknis Modul 10 -- Autentikasi dan Otorisasi

Nama/NIM : Wisnu Bimantoro / 105224045
Repositori : https://github.com/wsnubmntr/KasVault
Pustaka : better-auth 1.7.30 (Next.js 16.4.3, Prisma 7.10.1, Vitest 5.1.2)
Branch : `praktikum/modul-10`

## 1. Rancangan Autentikasi

| Aspek | Keputusan |
|---|---|
| Metode masuk | Email dan kata sandi melalui Server Action [`masuk`](../../src/app/masuk/actions.ts) |
| Strategi sesi | Sesi di tabel `Session` PostgreSQL; peramban hanya menerima token. Cache cookie sesi dimatikan, sehingga sesi yang dihapus langsung tidak berlaku |
| Masa berlaku | 7 hari (bawaan Better Auth, tidak diubah) |
| Cookie | `better-auth.session_token`, `HttpOnly`, `SameSite=Lax`, `Path=/`, dan `Secure` pada mode produksi |
| Hash kata sandi | scrypt bawaan Better Auth; tidak ada kode hash buatan sendiri |
| Panjang kata sandi | 8 sampai 128 karakter |

**Pembuatan ADMIN.** Akun didaftarkan seperti biasa, lalu perannya dinaikkan di server:

```bash
npx tsx prisma/jadikan-admin.ts admin@contoh.test
```

**Alasan `role` tidak dapat diisi dari input.** Bila peran diterima dari body pendaftaran, siapa pun dapat mendaftar sebagai ADMIN. Ada tiga lapis pencegahan: `input: false` pada `additionalFields.role`, hook `databaseHooks.user.create.before` yang selalu menulis `PENGGUNA`, dan aksi `registrasi` yang hanya meneruskan nama, email, dan kata sandi.

**Pesan galat masuk** sama untuk email yang tidak terdaftar dan kata sandi yang salah. Gangguan server, misalnya database mati, memakai pesan berbeda agar tidak disangka salah kata sandi.

## 2. Matriks Akses

Ditulis sebagai data pada [`src/lib/otorisasi.ts`](../../src/lib/otorisasi.ts) dan disalin ke [`docs/keamanan.md`](../keamanan.md).

| Izin | Tamu | PENGGUNA | ADMIN |
|---|---|---|---|
| `kas:lihat` (Kas yang diikuti) | 401 | Ya | Ya |
| `kas:kelola-semua` (Kas yang tidak diikuti) | 401 | 404 | Ya |
| `kas:buat`, `kas:ubah`, `kas:hapus` | 401 | 403 | Ya |
| `kas:kelola-anggota` | Ditolak | Ditolak | Ya |
| `transaksi:lihat` (Kas yang diikuti) | 401 | Ya | Ya |
| `transaksi:buat` (Kas yang diikuti) | Ditolak | Ya | Ya |
| `transaksi:ubah`, `transaksi:hapus` | Ditolak | Ditolak | Ya |
| `tujuan:buat` (simulasi) | Dialihkan | Tidak | Ya |
| `pengguna:lihat` | 401 | 403 | Ya |

"Ditolak" berlaku untuk operasi yang hanya tersedia sebagai Server Action; penolakannya berupa pesan, bukan kode status HTTP.

**Aturan kepemilikan.** Modul mencontohkan `Item.pemilikId`. Pada KasVault, Kas dipakai bersama, sehingga pemilik digantikan oleh keanggotaan pada tabel `KasAnggota`. `cakupanKas()` menambahkan syarat `anggota: { some: { userId } }` ke `where`, dan `cakupanTransaksi()` menerapkan syarat yang sama melalui Kas induknya. Bagi ADMIN cakupannya kosong.

## 3. Penegakan di Server

| Pintu masuk | Sesi | Izin | Kepemilikan di kueri |
|---|---|---|---|
| Halaman `/`, `/transaksi/[id]` | `sesiWajib()` | - | `cakupanTransaksi` |
| Halaman `/kas` | `sesiWajib()` | `boleh()` untuk tombol | `cakupanKas` |
| Halaman `/transaksi` | `sesiWajib()` | `boleh()` untuk tombol | `cakupanKas`, `cakupanTransaksi` |
| Halaman `/tujuan` | `sesiWajib()` | `tujuan:buat` untuk formulir | Tidak ada data server |
| `GET /api/v1/kas` | 401 | - | `cakupanKas` |
| `POST /api/v1/kas` | 401 | `kas:buat` | Objek baru |
| `GET /api/v1/kas/{id}` dan `/transaksi` | 401 | - | `cakupanKas` |
| `PATCH`, `DELETE /api/v1/kas/{id}` | 401 | `kas:ubah`, `kas:hapus` | `cakupanKas` |
| `GET /api/v1/pengguna` | 401 | `pengguna:lihat` | Semua akun, DTO minimal |
| `tambahKasAction` | Ya | `kas:buat` | Objek baru |
| `ubahKasAction`, `hapusKasAction` | Ya | `kas:ubah`, `kas:hapus` | `cakupanKas` |
| `tambahAnggotaKasAction`, `hapusAnggotaKasAction` | Ya | `kas:kelola-anggota` | `cakupanKas` |
| `tambahTransaksiAction` | Ya | `transaksi:buat` | `cakupanKas` pada Kas tujuan |
| `ubahTransaksiAction`, `hapusTransaksiAction` | Ya | `transaksi:ubah`, `transaksi:hapus` | `cakupanTransaksi` |

`GET /api/v1/cuaca` sengaja publik karena hanya memuat suhu kampus.

**Peran `proxy.ts`.** [`src/proxy.ts`](../../src/proxy.ts) hanya memeriksa keberadaan cookie dengan `getSessionCookie()` dan tidak melakukan kueri basis data. Tamu yang membuka `/`, `/kas`, `/transaksi`, atau `/tujuan` dijawab 307 ke `/masuk`.

**Uji cookie palsu.** Dengan `better-auth.session_token=palsu`, proxy meloloskan permintaan ke `/kas`, tetapi `sesiWajib()` mengalihkan ke `/masuk` dan respons tidak memuat daftar Kas. API menjawab 401 untuk cookie yang sama.

## 4. Bukti Uji Akses Tidak Sah

Seluruh uji dijalankan pada 18 Desember 2026 di basis data uji `produk_test` dengan akun rekaan. A adalah anggota Kas uji, sedangkan B bukan anggota.

### 4.1 Tabel skenario

| Pelaku | Permintaan | Diharapkan | Aktual |
|---|---|---|---|
| Tamu | `GET /api/v1/kas/{id}` dan `/transaksi` | 401 | 401 |
| B (IDOR) | `GET /api/v1/kas/{id}` dan `/transaksi` | 404 | 404 |
| A | `GET /api/v1/kas/{id}` dan `/transaksi` | 200 | 200 |
| Tamu / A / ADMIN | `POST /api/v1/kas` | 401 / 403 / 201 | 401 / 403 / 201 |
| Tamu / A / B / ADMIN | `PATCH /api/v1/kas/{id}` | 401 / 403 / 403 / 200 | 401 / 403 / 403 / 200 |
| Tamu / A / B / ADMIN | `DELETE /api/v1/kas/{id}` | 401 / 403 / 403 / 204 | 401 / 403 / 403 / 204 |
| Tamu / A / ADMIN | `GET /api/v1/pengguna` | 401 / 403 / 200 | 401 / 403 / 200 |
| Tamu | `tambahTransaksiAction` | "Silakan masuk terlebih dahulu." | Sesuai |
| B (IDOR) | `tambahTransaksiAction` dengan `kasId` yang tidak diikuti | "Kas tidak ditemukan.", data tetap | Sesuai |
| A, B | `ubahTransaksiAction`, `hapusTransaksiAction` | "Akses ditolak.", data tetap | Sesuai |
| A | `tambahKasAction`, `ubahKasAction`, `hapusKasAction` | "Akses ditolak.", data tetap | Sesuai |
| B | `tambahAnggotaKasAction`, `hapusAnggotaKasAction` | "Akses ditolak.", data tetap | Sesuai |

Uji ada pada [`tests/integrasi/akses.test.ts`](../../tests/integrasi/akses.test.ts). Hanya `ambilSesi()` yang ditiru; matriks, validasi, dan kueri tetap asli. Uji penolakan juga memeriksa bahwa data tidak berubah.

### 4.2 Keluaran `npx vitest run`

```text
 Test Files  5 passed (5)
      Tests  79 passed (79)
```

`node --test tests/rbac.test.mjs`: 19 lulus, 0 gagal.

### 4.3 Uji regresi

`cakupanKas()` diubah sementara agar selalu mengembalikan `{}`, lalu `akses.test.ts` dijalankan ulang:

```text
 FAIL  GET detail dan transaksi Kas (IDOR) sebagai B: 404
AssertionError: expected 200 to be 404
 FAIL  GET daftar Kas sebagai B memuat 0 Kas uji
AssertionError: expected [ { id: 218, …(4) } ] to have a length of +0 but got 1
 FAIL  tambah (IDOR kasId) sebagai B: Kas tidak ditemukan.
AssertionError: expected 'BERHASIL' to be 'Kas tidak ditemukan.'
 Test Files  1 failed (1)
      Tests  3 failed | 34 passed (37)
```

Uji gagal ketika celah dimunculkan kembali, sehingga terbukti memeriksa kepemilikan. Kode kemudian dikembalikan.

### 4.4 Keluaran curl

| Sesi | `GET /api/v1/pengguna` | Content-Type |
|---|---|---|
| Tanpa sesi | 401 | `application/problem+json` |
| PENGGUNA A | 403 | `application/problem+json` |
| ADMIN | 200 | `application/json` |

Respons 200 hanya memuat `id`, `name`, `email`, dan `role`.

### 4.5 Injeksi peran

`POST /api/auth/sign-up/email` dengan `"role":"ADMIN"` dijawab 200, tetapi akun tersimpan sebagai PENGGUNA:

```text
a@contoh.test|PENGGUNA
admin@contoh.test|ADMIN        <- dinaikkan lewat skrip
b@contoh.test|PENGGUNA
penyusup@contoh.test|PENGGUNA  <- dikirim dengan role=ADMIN
```

### 4.6 Uji melalui peramban

- Daftar, masuk, dan keluar berjalan; setelah keluar, `get-session` mengembalikan `null`.
- Akun baru melihat 0 Kas sampai ADMIN menambahkannya sebagai anggota.
- Akun A mengubah nilai `kasId` pada formulir menjadi ID Kas lain yang benar-benar ada: muncul "Kas tidak ditemukan." dan jumlah transaksi tetap 0.

## 5. Keputusan Teknis

**Better Auth.** Versi 1.x sudah stabil, sedangkan Auth.js v5 masih beta menurut modul. Better Auth juga menyediakan adaptor Prisma dan sesi basis data, sehingga sesi dapat dicabut. Konsekuensinya, setiap permintaan yang memeriksa sesi membaca basis data, dan skema `User`, `Session`, `Account`, serta `Verification` harus mengikuti pustaka. Lihat [integrasi Next.js](https://www.better-auth.com/docs/integrations/next) dan [email dan kata sandi](https://www.better-auth.com/docs/authentication/email-password).

**404 untuk Kas yang tidak diikuti.** Jawaban 403 akan mengonfirmasi bahwa ID tersebut ada. Dengan 404, objek milik orang lain dan objek yang tidak ada tidak dapat dibedakan. Sebaliknya, 403 dipakai ketika yang kurang adalah izin peran, karena jawabannya tidak bergantung pada keberadaan objek.

**Proxy bukan pengaman.** Proxy hanya mempercepat pengalihan. CVE-2025-29927 menunjukkan risikonya bila middleware menjadi satu-satunya pemeriksaan, sehingga setiap pintu masuk memeriksa sesi sendiri. Lihat [panduan autentikasi Next.js](https://nextjs.org/docs/app/guides/authentication).

**Satu sumber matriks.** Sebelumnya pemeriksaan `role === "ADMIN"` dan filter keanggotaan ditulis berulang di banyak berkas. Kini semuanya memakai `boleh()`, `cakupanKas()`, dan `cakupanTransaksi()`, sehingga salah ketik izin ditolak TypeScript dan perubahan aturan cukup di satu tempat.

**Urutan pemeriksaan.** Setiap Server Action dan Route Handler memeriksa sesi, lalu izin, lalu validasi, kemudian menjalankan kueri dengan cakupan.

## 6. Kendala dan Penyelesaian

| Kendala | Penyelesaian |
|---|---|
| Matriks akses sudah ada, tetapi hanya dipakai oleh uji dan tidak oleh aplikasi | Matriks ditulis ulang dan dipakai di semua pintu masuk |
| Uji API gagal karena PostgreSQL tidak berjalan | Menyalakan Docker dan container basis data sebelum uji |
| Semua galat masuk tampil sebagai "Email atau kata sandi salah", termasuk gangguan server | Memisahkan galat Better Auth dengan `isAPIError()` |
| Tidak ada cara menambahkan anggota, sehingga PENGGUNA baru tidak dapat melihat Kas apa pun | Menambahkan pengelolaan anggota khusus ADMIN pada halaman Kas |
| `proxy.ts` melakukan kueri sesi pada setiap permintaan | Diganti dengan `getSessionCookie()` |

## 7. Catatan Pemanfaatan AI

| Aspek | Keterangan |
|---|---|
| Alat | Claude Code (Anthropic) |
| Perintah utama | Mempelajari repositori, mempelajari modul, lalu melengkapi kekurangan Modul 10 |
| Bagian yang dibantu | Matriks akses dan cakupan, DAL, proxy, aksi masuk dan registrasi, skrip ADMIN, anggota Kas, endpoint pengguna, uji akses, dan draf dokumen ini |
| Cara verifikasi | `npx tsc --noEmit`, `npm run lint`, `npx vitest run`, uji regresi, `npm run build`, curl, dan percobaan di peramban pada basis data uji |
