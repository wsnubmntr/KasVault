# KasVault - Kas Terjaga, Organisasi Terpercaya

KasVault adalah aplikasi web untuk membantu organisasi mahasiswa mengelola keuangan secara lebih teratur dan transparan. Aplikasi ini menyediakan pengelolaan data kas, pencatatan pemasukan dan pengeluaran, serta pemantauan keuangan organisasi.

## Perkembangan Produk

### Versi 0.1
Versi awal berfokus pada pengembangan antarmuka aplikasi, navigasi, dashboard, transaksi, dan tujuan keuangan menggunakan Next.js, React, TypeScript, dan Tailwind CSS.

### Versi 0.2
Pada Milestone 2, KasVault dikembangkan dengan integrasi logika server dan database agar pengelolaan data dapat dilakukan secara persisten.

Pengembangan versi ini mencakup:
- Integrasi PostgreSQL menggunakan Prisma ORM 7.
- CRUD data Kas.
- CRUD data Transaksi.
- Relasi antara Kas dan Transaksi.
- Server Actions untuk proses pengelolaan data.
- Validasi input sisi server menggunakan Zod.
- Autentikasi menggunakan akun demo dan cookie sesi.
- Halaman detail transaksi.
- Seed data sintetis untuk pengujian database.

### Modul 10
Akun demo diganti dengan Better Auth 1.7.30: pendaftaran, sesi di PostgreSQL, peran ADMIN dan PENGGUNA, serta keanggotaan Kas.

### Modul 11
Laboratorium keamanan OWASP Top 10:2025: security headers dan CSP, pembatasan percobaan login, log keamanan, dan bukti uji di `docs/bukti/`.

### Versi 0.3
- Laporan Kas bertanda tangan digital dan halaman verifikasinya.
- Konversi mata uang asing pada formulir transaksi, misalnya untuk dana sponsor.
- Lingkungan aman dengan HTTPS, firewall, segmentasi jaringan, log terpusat, deteksi serangan, dan cadangan terenkripsi.

## Fitur Utama

1. **Dashboard Keuangan**  
   Menampilkan ringkasan saldo kas, pemasukan, pengeluaran, dan informasi tujuan keuangan.

2. **Pengelolaan Kas**  
   Menyediakan fitur tambah, tampil, edit, dan hapus data kas. Kas yang masih memiliki transaksi tidak dapat dihapus.

3. **Pengelolaan Transaksi**  
   Menyediakan fitur tambah, tampil, edit, dan hapus transaksi pemasukan maupun pengeluaran.

4. **Detail Transaksi**  
   Menampilkan informasi transaksi, termasuk kategori, nominal, tanggal, nomor bukti, dan kas terkait.

5. **Relasi Data**  
   Setiap transaksi terhubung dengan satu data Kas melalui relasi foreign key.

6. **Validasi Input**  
   Menggunakan Zod untuk memvalidasi masukan sebelum diproses dan disimpan ke database.

7. **Autentikasi**  
   Menyediakan halaman login dan logout dengan cookie sesi HTTP-only.

8. **Laporan Bertanda Tangan**  
   Anggota mengunduh laporan Kas dari halaman Kas, lalu siapa pun yang memiliki akun dapat memeriksa keasliannya di halaman Verifikasi.

9. **Konversi Mata Uang**  
   Mengisi nominal rupiah dari USD, EUR, SGD, atau JPY dengan kurs harian.

10. **Tampilan Responsif**  
   Menggunakan Tailwind CSS dengan pendekatan responsif untuk berbagai ukuran layar.

## Teknologi yang Digunakan

| Teknologi | Kegunaan |
|---|---|
| Next.js 16 | Framework aplikasi web dan server |
| React 19 | Pembangunan antarmuka |
| TypeScript | Sistem tipe pada kode |
| Tailwind CSS 4 | Styling antarmuka |
| PostgreSQL 18 | Database relasional |
| Prisma ORM 7 | Pengelolaan database |
| Better Auth 1.7.30 | Autentikasi aplikasi |
| Zod 4 | Validasi input |
| Node.js | Runtime JavaScript |
| Docker | Menjalankan PostgreSQL dalam container |

## Arsitektur dan Integrasi

```mermaid
flowchart LR
  B[Browser] --> P[proxy.ts: pengalihan ke /masuk]
  P --> H[Halaman dan Server Action]
  P --> R["Endpoint /api/v1"]
  H --> O[Sesi dan otorisasi: dal.ts, otorisasi.ts]
  R --> O
  O --> D[(PostgreSQL lewat Prisma)]
  R --> K[Kunci tanda tangan]
  R --> F[Frankfurter: kurs]
  R --> C[Open-Meteo: cuaca kampus]
```

| Layanan | Dipakai untuk | Bila gagal |
|---|---|---|
| [Frankfurter](https://frankfurter.dev) | Kurs pada formulir transaksi, lewat `GET /api/v1/kurs` | Batas waktu 5 detik, lalu 503. Formulir menampilkan pesan dan nominal tetap dapat diisi sendiri |
| [Open-Meteo](https://open-meteo.com) | Suhu kampus di dashboard | 503, bagian lain tetap tampil |

Keduanya tidak memerlukan API key. Kontrak semua endpoint ada di [docs/api/openapi.yaml](docs/api/openapi.yaml).

## Struktur Database

KasVault menggunakan dua entitas utama yang saling berelasi.

### 1. Kas

Menyimpan informasi kas organisasi.

| Atribut | Keterangan |
|---|---|
| id | Primary key |
| nama | Nama kas dan bersifat unik |
| periode | Periode pengelolaan kas |
| saldoAwal | Saldo awal kas |
| dibuatPada | Waktu pembuatan data |

### 2. Transaksi

Menyimpan informasi pemasukan dan pengeluaran.

| Atribut | Keterangan |
|---|---|
| id | Primary key |
| tanggal | Tanggal transaksi |
| jenis | PEMASUKAN atau PENGELUARAN |
| deskripsi | Keterangan transaksi |
| kategori | Kategori transaksi |
| jumlah | Nominal transaksi |
| nomorBukti | Nomor bukti transaksi |
| kasId | Foreign key yang menghubungkan transaksi dengan Kas |

### Relasi

- Satu Kas dapat memiliki banyak Transaksi.
- Setiap Transaksi terhubung dengan satu Kas.
- Relasi menggunakan `kasId` sebagai foreign key.
- Penghapusan Kas yang masih memiliki transaksi dibatasi menggunakan `onDelete: Restrict`.

## Persyaratan Sistem

Pastikan perangkat telah memiliki:

- Node.js dan npm.
- Docker Desktop.
- PostgreSQL melalui container Docker.
- Git.

## Cara Instalasi

### 1. Clone repository

```bash
git clone https://github.com/wsnubmntr/KasVault.git
cd KasVault
```

### 2. Instal dependensi

```bash
npm install
```

### 3. Konfigurasi environment

Salin file contoh konfigurasi:

PowerShell:

```powershell
Copy-Item .env.example .env
```

Isi variabel berikut sesuai konfigurasi lokal:

```env
DATABASE_URL="postgresql://USER:PASSWORD@localhost:5432/DATABASE_NAME"
BETTER_AUTH_SECRET=""
BETTER_AUTH_URL="http://localhost:3000"
```

Keterangan:
- `DATABASE_URL` digunakan untuk koneksi PostgreSQL.
- `BETTER_AUTH_SECRET` adalah nilai acak minimal 32 karakter, misalnya dari `openssl rand -base64 32`.
- `BETTER_AUTH_URL` adalah alamat aplikasi.
- `KUNCI_DIR` adalah folder kunci tanda tangan di luar repositori, misalnya `C:\Users\NAMA\.kasvault-secrets\kunci`.
- `KUNCI_SANDI` adalah sandi kunci itu, minimal 16 karakter.

Tanpa `KUNCI_DIR` dan `KUNCI_SANDI`, aplikasi tetap berjalan tetapi laporan tidak dapat diunduh (503). Buat kunci pertama dengan:

```bash
npx tsx scripts/kunci.ts rotasi
```

Gunakan nilai konfigurasi lokal yang sesuai. Jangan menyimpan kredensial asli ke repository GitHub.

### 4. Menjalankan database

Pastikan PostgreSQL telah berjalan dan dapat diakses melalui alamat koneksi pada `DATABASE_URL`.

### 5. Menjalankan migration

```bash
npx prisma migrate dev
```

Perintah tersebut menerapkan migration ke database pengembangan.

### 6. Generate Prisma Client

```bash
npx prisma generate
```

### 7. Menjalankan seed

```bash
npx prisma db seed
```

Seed menggunakan data sintetis dan operasi upsert agar dapat dijalankan kembali tanpa membuat duplikasi data seed.

### 8. Membuat akun ADMIN

Daftarkan akun melalui `/registrasi`, lalu naikkan perannya:

```bash
npx tsx prisma/jadikan-admin.ts admin@contoh.test
```

ADMIN dapat membuat Kas dan menambahkan anggota pada halaman Kas. Pengguna baru tidak melihat Kas apa pun sebelum ditambahkan sebagai anggota.

## Menjalankan Aplikasi

### Development

```bash
npm run dev
```

Buka:

```text
http://localhost:3000
```

### Production

Buat build produksi:

```bash
npm run build
```

Jalankan production server:

```bash
npm run start
```

Pastikan port yang digunakan tersedia dan database tetap berjalan.

### Lingkungan aman

Menjalankan KasVault di balik HTTPS dan firewall. Rahasia dan sertifikat dibuat otomatis di luar repositori.

```bash
npx tsx deploy/kelola.ts naik
```

Buka `https://localhost`. Penjelasan, demo serangan, dan pemulihannya ada di [docs/siber/LAPORAN.md](docs/siber/LAPORAN.md).

## Pengujian

Uji otomatis memerlukan basis data `produk_uji` dan `.env.test` (salin dari `.env.test.example`). Isi `produk_uji` dihapus setiap kali pengujian berjalan.

| Perintah | Kegunaan |
|---|---|
| `npm run test:unit` | Uji unit, tanpa basis data |
| `npm run test:integrasi` | Uji integrasi dengan PostgreSQL |
| `npm run e2e` | Uji Playwright; jalankan `npx playwright install chromium` satu kali sebelumnya |
| `npm run uji:semua` | Lint, TypeScript, cakupan kode, dan semua uji |

Uji Vitest dan uji peran juga dapat dijalankan langsung:

```bash
npm run test:run
node --test tests/rbac.test.mjs
```

Hasil dan skenarionya ada di [docs/milestone-03/PENGUJIAN.md](docs/milestone-03/PENGUJIAN.md).

### 1. Pemeriksaan TypeScript

```bash
npx tsc --noEmit
```

### 2. Pemeriksaan ESLint

```bash
npm run lint
```

### 3. Production Build

```bash
npm run build
```

### 4. Pemeriksaan Migration

```bash
npx prisma migrate status
```

### 5. Skenario Pengujian Fungsional

Pengujian aplikasi mencakup:

- Create, Read, Update, dan Delete pada data Kas.
- Create, Read, Update, dan Delete pada data Transaksi.
- Pemeriksaan relasi antara Kas dan Transaksi.
- Pemeriksaan jumlah transaksi pada data Kas.
- Penolakan nominal transaksi yang tidak valid.
- Penolakan saldo awal Kas negatif.
- Penolakan data dengan nama yang tidak memenuhi ketentuan validasi.

Dokumentasi lengkap hasil pengujian dan bukti screenshot disimpan dalam folder `evidence/` dan `docs/` apabila tersedia pada repository.

## Keamanan dan Batasan Implementasi

KasVault menggunakan validasi sisi server, Better Auth dengan hash kata sandi scrypt, cookie HTTP-only, serta otorisasi berbasis peran dan keanggotaan Kas. Matriks aksesnya ada di [docs/keamanan.md](docs/keamanan.md).

Sesi disimpan di PostgreSQL sehingga tetap berlaku setelah server dimulai ulang dan dapat dicabut.

Laporan Kas ditandatangani dengan Ed25519, dan cadangan basis data dienkripsi dengan X25519 serta AES-256-GCM. Rinciannya ada di [docs/kriptografi/ALUR-KUNCI-PUBLIK.md](docs/kriptografi/ALUR-KUNCI-PUBLIK.md).

Komponen kriptografi AES-256-GCM awal dikembangkan secara terpisah pada folder `security/crypto/`. Komponen tersebut menggunakan authentication tag untuk memeriksa integritas data. Implementasinya belum terintegrasi langsung dengan penyimpanan transaksi PostgreSQL.

Karena itu, KasVault versi ini belum mengklaim seluruh data transaksi telah dienkripsi menggunakan AES-256-GCM.

## Dokumentasi Tambahan

Dokumentasi keamanan dan pengembangan dapat ditemukan pada folder:

- `docs/` - dokumentasi proyek dan pengujian.
- `evidence/` - bukti pengujian dan tangkapan layar.
- `security/` - dokumentasi keamanan dan komponen kriptografi.
- `prisma/` - schema, migration, dan seed database.

## Pengembang

**Wisnu Bimantoro**  
Program Studi Ilmu Komputer  
Universitas Pertamina

---

**KasVault - Kas Terjaga, Organisasi Terpercaya.**

