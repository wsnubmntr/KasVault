# Dokumen Teknis Modul 11 -- Laboratorium Keamanan Aplikasi Web

Nama/NIM : Wisnu Bimantoro / 105224045
Repositori : https://github.com/wsnubmntr/KasVault
Branch : `praktikum/modul-11`

Padanan dengan contoh modul: **item** menjadi **Kas** dan **Transaksi**, sedangkan `pemilikId` menjadi keanggotaan di tabel `KasAnggota`, karena satu Kas dipakai bersama.

## 1. Pernyataan Batas Etis dan Lingkungan Uji

Pengujian hanya dilakukan pada KasVault, produk saya sendiri, di localhost dengan akun dan data rekaan. Payload tidak dikirim ke produk teman, situs kampus, atau layanan publik. Bila menemukan celah pada produk orang lain, saya tidak mengujinya dan melaporkannya secara pribadi kepada pemiliknya atau asisten.

| Aspek | Keterangan |
|---|---|
| Target | `http://localhost:3100`, salinan lab terpisah dari folder kerja |
| Basis data | `produk_test`, terpisah dari data pengembangan `produk` |
| Versi | Next.js 16.4.3 (sebelum) dan 16.5.3 (sesudah), Better Auth 1.7.30, Prisma 7.10.1, Node.js 26.9.0 |
| Akun | `ani@contoh.test` (anggota Kas Lab Ani) dan `budi@contoh.test` (bukan anggota), keduanya PENGGUNA |
| Data | Kas 401 "Kas Lab Ani" dan Kas 402 "Kas Lab Rahasia" yang tidak beranggota |

Kode A01 dan A05 KasVault sudah aman sejak modul sebelumnya. Sesuai arahan modul, versi rentannya dibuat sementara di salinan lab, sehingga tidak pernah masuk ke riwayat Git. Data lab sudah dihapus setelah pengujian.

## 2. Matriks Akses dan Uji Akses Tidak Sah

| Aksi | Tamu | PENGGUNA | ADMIN |
|---|---|---|---|
| Melihat Kas dan transaksi yang diikuti | 401 | Ya | Ya |
| Melihat Kas yang tidak diikuti | 401 | 404 | Ya |
| Membuat, mengubah, dan menghapus Kas | 401 | 403 | Ya |
| Mencatat transaksi pada Kas yang diikuti | Ditolak | Ya | Ya |
| Mengubah dan menghapus transaksi | Ditolak | Ditolak | Ya |
| Melihat daftar pengguna | 401 | 403 | Ya |

Matriks lengkap ada di [docs/keamanan.md](../keamanan.md#matriks-akses).

| Percobaan | Sebelum (rentan) | Sesudah |
|---|---|---|
| Budi `GET /api/v1/kas/401` | 200, data Kas Ani terbaca | **404** |
| Budi `PATCH /api/v1/kas/401` | 200, nama menjadi "Diubah oleh Budi" | **403** |
| Ani `GET /api/v1/kas/401` | 200 | 200, akses sah tetap berfungsi |

Bukti: [a01-sebelum.txt](../bukti/a01-sebelum.txt) dan [a01-sesudah.txt](../bukti/a01-sesudah.txt).

**Mengapa pembatasan di `where`.** Syarat keanggotaan digabungkan langsung ke kueri:

```ts
prisma.kas.findFirst({ where: { id: hasilId.data, ...cakupanKas(sesi.user) } });
```

Baris milik orang lain tidak pernah terbaca, sehingga tidak ada celah akibat lupa memeriksa hasilnya. Modul memakai `updateMany` dengan `pemilikId` untuk tujuan yang sama. KasVault memakai `update`, karena sejak Prisma 5 `where`-nya juga menerima filter selain kunci unik dan menghasilkan galat `P2025` bila tidak ada baris yang cocok.

**Mengapa 404 dan 403.** `GET` membalas 404 agar Budi tidak tahu apakah Kas itu ada. `PATCH` membalas 403 karena PENGGUNA tidak berwenang mengubah Kas mana pun. Peran diperiksa sebelum ID dicari, sehingga jawabannya sama untuk semua ID dan tidak membocorkan keberadaan Kas.

**Uji regresi** [kas-idor.test.ts](../../tests/vitest/kas-idor.test.ts):

```text
✓ tanpa sesi menghasilkan 401 dan tidak menyentuh data
✓ Budi tidak dapat membaca Kas Ani: kueri dibatasi keanggotaan
✓ Budi tidak dapat mengubah Kas Ani: ditolak sebelum kueri
✓ penolakan tercatat tanpa email atau ID sesi
Tests  4 passed (4)
```

Saat kode rentan dikembalikan sementara, hasilnya `3 failed | 1 passed`. Artinya uji ini benar-benar menangkap IDOR.

## 3. Analisis dan Mitigasi Injection (A05)

### SQL injection

Kode rentan menyambung masukan ke teks SQL:

```ts
prisma.$queryRawUnsafe(
  `SELECT id, nama, periode FROM "Kas" WHERE id IN (SELECT "kasId" FROM "KasAnggota"
   WHERE "userId" = '${sesi.user.id}') AND nama ILIKE '%${nama}%'`
);
```

Payload `%' OR 1=1 -- ` menutup tanda kutip. Karena `AND` dievaluasi sebelum `OR`, syarat `OR 1=1` membuat seluruh kondisi selalu benar, termasuk syarat keanggotaan.

| Permintaan Ani | Sebelum (rentan) | Sesudah |
|---|---|---|
| `?nama=lab` | Kas Lab Ani | Kas Lab Ani |
| `?nama=%' OR 1=1 -- ` | Kas Lab Ani **dan Kas Lab Rahasia** | Larik kosong |

Kode yang dipakai adalah `prisma.kas.findMany` dengan `contains`, yang mengirim nilai sebagai parameter. Panjang `nama` juga dibatasi 100 karakter oleh Zod. Bukti: [a05-sql-sebelum.txt](../bukti/a05-sql-sebelum.txt) dan [a05-sql-sesudah.txt](../bukti/a05-sql-sesudah.txt).

### Stored XSS

Ani mencatat transaksi lewat formulir dengan nama `<img src=x onerror="alert('XSS ' + document.domain)">`, lalu membuka halaman detailnya.

| | Sebelum (`dangerouslySetInnerHTML`) | Sesudah (`{transaction.deskripsi}`) |
|---|---|---|
| Dialog | `XSS localhost` | Tidak ada |
| Elemen `<img>` sisipan | 1 | 0 |
| Tampilan | ![Payload menjadi gambar rusak](../bukti/a05-xss-sebelum.png) | ![Payload tampil sebagai teks](../bukti/a05-xss-sesudah.png) |

Pengujian memakai Chrome tanpa jendela, sehingga dialog tidak terlihat pada tangkapan layar. Isi dialog dicatat dari kejadian `Page.javascriptDialogOpening` Chrome DevTools Protocol di [a05-xss-sebelum.txt](../bukti/a05-xss-sebelum.txt) dan [a05-xss-sesudah.txt](../bukti/a05-xss-sesudah.txt).

Dampaknya besar karena PENGGUNA boleh mencatat transaksi: bila ADMIN membuka transaksi itu, skrip berjalan dengan hak ADMIN. Kelas `whitespace-pre-line` tidak diperlukan karena nama transaksi hanya satu baris.

## 4. Konfigurasi dan Rantai Pasok (A02, A03)

### Header

```text
Sebelum                              Sesudah
HILANG content-security-policy       OK     content-security-policy
HILANG x-content-type-options        OK     x-content-type-options
HILANG referrer-policy               OK     referrer-policy
HILANG permissions-policy            OK     permissions-policy
BOCOR  x-powered-by: Next.js         (hilang)
kode keluar: 1                       kode keluar: 0
```

CSP pada mode produksi:

```text
default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline';
img-src 'self' blob: data:; object-src 'none'; base-uri 'self'; form-action 'self';
frame-ancestors 'none'
```

| Bagian | Alasan |
|---|---|
| `default-src 'self'` | Sumber daya hanya dari KasVault sendiri. Data cuaca diambil server, sehingga peramban tidak perlu izin ke Open-Meteo |
| `'unsafe-inline'` | Next.js menyisipkan skrip inline untuk memuat halaman |
| `'unsafe-eval'` | Hanya ditambahkan pada mode pengembangan untuk informasi debug React |
| `form-action 'self'` | Formulir tidak dapat dikirim ke situs lain |
| `frame-ancestors 'none'` | Mencegah halaman dibingkai situs lain (*clickjacking*) |

**CSP statis dibanding nonce.** Nonce lebih kuat karena memblokir skrip inline yang disisipkan, tetapi semua halaman harus dirender dinamis. KasVault memakai `cacheComponents` dan memiliki halaman statis, sehingga saya memilih CSP statis. Akibatnya CSP ini belum memblokir `onerror`; perlindungan utama terhadap XSS tetap pada perenderan teks oleh React.

Tujuh halaman dibuka pada mode pengembangan, dan login diuji pada mode produksi. Konsol tidak menampilkan pelanggaran CSP.

### Secrets

| Pemeriksaan | Hasil |
|---|---|
| Berkas `.env` yang dilacak Git | Hanya `.env.example`, tanpa nilai rahasia |
| `git log --all -- .env .env.local` | Kosong, sehingga rotasi tidak diperlukan |
| `NEXT_PUBLIC_` pada kode sumber | Tidak dipakai |

### Dependensi

| | critical | high | moderate |
|---|---|---|---|
| Sebelum | 1 | 3 | 2 |
| Sesudah `npm audit fix` dan `npm ci` | 0 | 3 | 0 |

| Temuan | Triase |
|---|---|
| `cross-spawn` (critical) | Ditutup: naik ke 7.1.2 |
| `next` (moderate) | Ditutup: naik dari 16.4.3 ke 16.5.3 |
| `semver` (moderate) | Ditutup: naik ke 7.8.6 |
| `effect`, `@prisma/config`, `prisma` (high) | **Belum ditutup.** Ketiganya berasal dari satu celah ReDoS pada `effect`. Perbaikan npm memerlukan `--force` dan menurunkan Prisma ke 6.12.0, yang dapat merusak aplikasi. Rencana: ulangi `npm audit` saat Prisma merilis versi baru |

`npm audit signatures` memverifikasi tanda tangan 558 paket. Bukti: [a03-sebelum.txt](../bukti/a03-sebelum.txt) dan [a03-sesudah.txt](../bukti/a03-sesudah.txt).

## 5. Autentikasi dan Log (A07, A09)

### Pembatasan login

| Jalur, kata sandi salah | Sebelum | Sesudah |
|---|---|---|
| `POST /api/auth/sign-in/email`, 8 kali | 8 kali 401 | 5 kali 401, lalu 3 kali 429 dengan `X-Retry-After` |
| Formulir `/masuk`, 7 kali | 7 kali tetap diproses | 5 kali diproses, lalu 2 kali ditolak |

**Temuan tambahan.** `rateLimit` Better Auth hanya berlaku untuk endpoint `/api/auth`. Formulir KasVault masuk lewat Server Action yang memanggil `auth.api`, sehingga dengan konfigurasi modul saja formulir tetap dapat ditebak tanpa batas ([bukti](../bukti/a07-formulir-sebelum.txt)). Karena itu ditambahkan batas kedua di hook `before`, yang berjalan pada kedua jalur.

| Batas | Dihitung per | Alasan |
|---|---|---|
| `rateLimit` Better Auth | Alamat IP | Menahan satu penyerang yang mencoba banyak akun |
| [batas-login.ts](../../src/lib/batas-login.ts) | Akun | Menahan tebakan ke satu akun walau alamat IP berganti |

Lima percobaan cukup untuk pengguna yang salah ketik, dan login yang berhasil menghapus hitungan akun. Risikonya, orang lain dapat menahan login suatu akun paling lama 60 detik.

Pesan untuk email terdaftar dan tidak terdaftar sama, yaitu "Email atau kata sandi salah.", sehingga keberadaan akun tidak bocor lewat login.

### Log keamanan

```json
{"userId":"VKvn...","kasId":401,"rute":"GET /api/v1/kas/[id]","waktu":"2026-12-20T08:15:43.112Z","jenis":"akses_ditolak"}
{"email":"b***@contoh.test","rute":"/sign-in/email","waktu":"2026-12-20T08:15:58.377Z","jenis":"login_gagal"}
{"email":"a***@contoh.test","rute":"/sign-in/email","waktu":"2026-12-20T08:16:42.240Z","jenis":"login_dibatasi"}
```

Sebelumnya Better Auth hanya menulis teks seperti `Invalid password` tanpa akun atau rute, dan akses yang ditolak tidak dicatat sebagai kejadian keamanan.

Data yang sengaja tidak dicatat: kata sandi, cookie, token sesi, isi formulir, dan email lengkap. Masukan di kolom email yang bukan email ditulis `***`, karena pengguna kadang salah mengetik kata sandi di sana. Penolakan 429 dari `rateLimit` Better Auth belum menghasilkan baris log, tetapi lima kegagalan sebelumnya sudah tercatat.

## 6. Ringkasan Risiko

[Tabel risiko di docs/keamanan.md](../keamanan.md#tabel-risiko-owasp-top-102025) memuat enam kategori: A01, A02, A03, A05, A07, dan A09.

Risiko yang belum ditutup:

1. Tiga temuan high dari Prisma, menunggu versi perbaikan.
2. CSP masih memakai `'unsafe-inline'`.
3. Hitungan login disimpan di memori, sehingga hilang saat server dimulai ulang.
4. Log hanya ditulis ke konsol, tanpa peringatan otomatis.
5. `Strict-Transport-Security` menunggu produk diakses lewat HTTPS.

**Uji regresi akhir** ([regresi.txt](../bukti/regresi.txt)): type check, lint, dan build produksi lulus; 88 uji Vitest dan 19 uji RBAC lulus; `git grep` tidak menemukan `dangerouslySetInnerHTML` atau raw query yang tidak aman pada kode sumber.

## 7. Catatan Pemanfaatan AI

| Aspek | Keterangan |
|---|---|
| Alat | Claude Code (Anthropic) |
| Perintah utama | Mempelajari Modul 11, menyusun draf Tugas Pendahuluan, lalu mengerjakan praktikum pada KasVault |
| Bagian yang dibantu | Versi rentan sementara, pelaksanaan uji dan pengumpulan bukti, header dan CSP, pembaruan dependensi, pembatasan login, log keamanan, uji Vitest, dan draf dokumen ini |
| Cara verifikasi | Setiap serangan dijalankan sebelum dan sesudah perbaikan, uji IDOR dijalankan terhadap kode rentan untuk memastikan gagal, lalu seluruh uji regresi diulang |
