# Dokumen Teknis Modul 12 -- Pengujian Otomatis

Nama/NIM : Wisnu Bimantoro / 105224045
Repositori : https://github.com/wsnubmntr/KasVault
Branch : `praktikum/modul-12`

Padanan dengan contoh modul: **item** menjadi **Kas** dan **Transaksi**. "Milik pengguna lain" berarti Kas yang tidak diikuti menurut tabel `KasAnggota`.

## 1. Strategi Pengujian

| Fitur inti | Unit | Integrasi | End-to-end | Skenario negatif |
|---|---|---|---|---|
| Masuk dan pembatasan peran | [otorisasi.test.ts](../../tests/vitest/otorisasi.test.ts): 12 izin untuk 2 peran | [keanggotaan.test.ts](../../tests/integrasi/keanggotaan.test.ts): peran pada sesi berasal dari basis data | [auth.setup.ts](../../e2e/auth.setup.ts): tiga akun masuk lewat `/masuk` | Kata sandi salah, pendaftar memilih peran ADMIN, PENGGUNA membuka daftar pengguna |
| Mengelola Kas | [skema.test.ts](../../tests/vitest/skema.test.ts): `skemaKasBaru` | [api-kas.test.ts](../../tests/integrasi/api-kas.test.ts), [akses.test.ts](../../tests/integrasi/akses.test.ts) | [alur-inti.spec.ts](../../e2e/alur-inti.spec.ts): ADMIN menambah Kas | Tanpa login 401, peran salah 403, Kas orang lain 404, field tambahan ditolak |
| Mencatat transaksi | `skemaTransaksi` dan [transaksi-aksi.test.ts](../../tests/vitest/transaksi-aksi.test.ts) | [akses.test.ts](../../tests/integrasi/akses.test.ts): `createdById` dari sesi | [alur-inti.spec.ts](../../e2e/alur-inti.spec.ts): anggota mencatat transaksi | `kasId` formulir diganti ke Kas orang lain |

Alasan pemilihan lapisan:

- **Unit** untuk aturan yang hanya bergantung pada masukan, seperti skema Zod dan matriks akses. Paling cepat dan langsung menunjuk fungsi yang salah.
- **Integrasi** untuk filter keanggotaan. Tiruan Prisma hanya membuktikan filter *dikirim*; PostgreSQL membuktikan filter itu *bekerja*.
- **End-to-end** untuk halaman, karena halaman KasVault berupa async Server Component yang belum didukung Vitest. Jumlahnya paling sedikit karena paling lambat.

## 2. Konfigurasi dan Data Uji

**Project Vitest** ([vitest.config.mts](../../vitest.config.mts))

| Project | Isi | Basis data |
|---|---|---|
| `unit` | `tests/vitest/` | Tidak ada |
| `integrasi` | `tests/integrasi/` | `produk_uji` |

`fileParallelism: false` dipakai pada `integrasi` karena semua berkas memakai satu basis data. Bila berjalan bersamaan, satu berkas dapat menghapus data yang sedang dipakai berkas lain.

**Penjaga basis data** ([basis-data-uji.ts](../../tests/basis-data-uji.ts)). Pengujian berhenti bila nama basis data bukan `produk_uji`. Penjaga ini dipanggil di empat tempat yang dapat menghapus atau mengubah data: setup integrasi, `bersihkanDb()`, `npm run db:uji`, dan konfigurasi Playwright.

**Fixture dan seed** ([fixture.ts](../../tests/fixture.ts), [seed-uji.ts](../../prisma/seed-uji.ts)). Integration test dan E2E memakai data yang sama:

| Akun | Peran | Kas | Transaksi |
|---|---|---|---|
| `pengguna1@uji.local` | PENGGUNA | 9001 Kas Uji Himpunan | 9101 |
| `pengguna2@uji.local` | PENGGUNA | 9002 Kas Uji Panitia | 9102 |
| `admin@uji.local` | ADMIN | Semua | - |

ID dibuat tetap agar uji IDOR tidak bergantung pada autoincrement. Kata sandi diambil dari `SANDI_UJI`, dan akun dibuat lewat Better Auth agar di-hash seperti akun biasa.

**Playwright** ([playwright.config.ts](../../playwright.config.ts))

- *Setup project*: setiap akun masuk satu kali. Selain cepat, ini menghindari batas 5 percobaan login per menit.
- `storageState`: cookie disimpan di `playwright/.auth/`, yang tidak di-commit. Uji tanpa login memakai keadaan kosong.
- `webServer`: menjalankan build produksi di port 3100 dengan `.env.test`.

**Perbedaan dengan contoh modul**

| Modul | KasVault | Alasan |
|---|---|---|
| `loadEnv` | Hanya membaca `.env.test` | `loadEnv` juga membaca `.env` dan `.env.local`, sehingga rahasia pengembangan terbawa ke pengujian |
| `dotenv -e .env.test -- ...` | `scripts/db-uji.ts` | Paket `dotenv` 18 dan `dotenv-cli` sama-sama memasang perintah `dotenv`, dan yang aktif tidak mengenal `-e`. Skrip ini juga memeriksa nama basis data sebelum menghapus isinya |
| `reuseExistingServer: !CI` | `false` | Server lain di port 3100 bisa saja memakai basis data lain |
| `jsdom`, Testing Library, `@vitejs/plugin-react` | Tidak dipasang | Hanya dibutuhkan untuk uji komponen, yang bersifat opsional |

## 3. Hasil Vitest

| Perintah | Berkas | Lulus | Gagal |
|---|---|---|---|
| `npm run test:unit` | 10 | 101 | 0 |
| `npm run test:integrasi` | 3 | 73 | 0 |

Bukti: [m12-uji-semua.txt](../bukti/m12-uji-semua.txt), keluaran `CI=1 npm run uji:semua` (kode keluar 0, sekitar 82 detik).

**Uji berubah merah saat kontrol dirusak** ([m12-uji-merah.txt](../bukti/m12-uji-merah.txt)):

| Kontrol yang dirusak | Uji yang gagal, antara lain |
|---|---|
| `createdById` diambil dari formulir | `pencatat diambil dari sesi, bukan dari formulir` |
| Filter keanggotaan dihapus dari `cakupanKas` | `Kas milik pengguna lain menghasilkan null walau ID-nya benar` |
| PENGGUNA diberi izin `kas:buat` dan `pengguna:lihat` | `PENGGUNA, izin kas:buat: false`, `POST Kas sebagai A: 403` |
| `z.strictObject` menjadi `z.object` | `menolak field tambahan (mass assignment)` |

Totalnya 24 dari 174 uji gagal. Kode kemudian dikembalikan dan semua uji lulus lagi.

## 4. Hasil Playwright

`npm run e2e`: **20 lulus, 0 gagal** (3 setup dan 17 uji).

![Laporan HTML Playwright](../bukti/m12-playwright.png)

| Skenario | Permintaan | Akun | Diharapkan | Aktual |
|---|---|---|---|---|
| Tanpa login (halaman) | `/kas`, `/transaksi`, `/transaksi/9101` | - | Dialihkan ke `/masuk` | Dialihkan |
| Tanpa login (API) | `POST /api/v1/kas` | - | 401, Kas tidak dibuat | 401, 0 Kas |
| Kata sandi salah | Formulir `/masuk` | `pengguna1` | Pesan galat, tanpa cookie | Sesuai |
| Peran salah | `GET /api/v1/pengguna` | `pengguna1` | 403 tanpa email | 403 |
| Peran salah | `POST /api/v1/kas` | `pengguna1` | 403 | 403 |
| Objek orang lain | `GET /api/v1/kas/9002`, `.../transaksi`, `.../laporan` | `pengguna1` | 404 tanpa data | 404 |
| Objek orang lain (halaman) | `/transaksi/9102` | `pengguna1` | "Halaman Tidak Ditemukan" | Sesuai |
| Objek orang lain (formulir) | `kasId` diganti menjadi 9002 | `pengguna1` | Ditolak, tidak tersimpan | Ditolak |
| Kontrol positif | `GET /api/v1/pengguna` | `admin` | 200 | 200 |
| Kontrol positif | `GET /api/v1/kas/9002` | `pengguna2` | 200 | 200 |

**Alasan status.** 401 berarti server belum mengenali pengirimnya. 403 berarti pengirimnya dikenali, tetapi perannya tidak berwenang. 404 dipakai untuk Kas orang lain agar keberadaannya tidak terungkap. Kontrol positif memastikan 403 dan 404 bukan akibat endpoint yang rusak.

**Temuan dari perusakan kontrol.** Saat pemeriksaan sesi di `dal.ts` dirusak, uji pengalihan tetap lulus karena `proxy.ts` lebih dulu memeriksa cookie. Uji itu baru gagal setelah keduanya dirusak. Artinya halaman dijaga dua lapis, tetapi uji pengalihan saja tidak cukup untuk membuktikan `dal.ts` benar. Kesalahan di `dal.ts` tertangkap oleh uji `POST /api/v1/kas` 401, karena rute API tidak melewati `proxy.ts`.

## 5. Cakupan Kode dan Audit Dependensi

| Ukuran | Hasil | Ambang |
|---|---|---|
| Baris | 77,31% | 70% |
| Cabang | 61,77% | 60% |
| Fungsi | 86,53% | - |

Baris yang belum tercakup Vitest:

| Berkas | Cakupan baris | Penjelasan |
|---|---|---|
| `src/app/masuk/actions.ts`, `src/lib/dal.ts` | 0% | Diuji lewat Playwright, yang tidak dihitung dalam laporan ini |
| `src/lib/otorisasi.ts` | 20% | Matriks dan filter sudah tercakup. Sisanya pembacaan data sesi, yang diuji `tests/rbac.test.mjs` dengan `node --test` |
| `src/app/registrasi/actions.ts` | 0% | **Belum diuji otomatis lewat formulir.** Pendaftaran di tingkat Better Auth sudah diuji |
| `src/app/api/v1/kas/[id]/route.ts` | 67,16% | Cabang galat server (500) |
| `src/lib/transaksiSchema.ts` | 0% | Salinan lama yang tidak dipakai lagi |

Cakupan cabang hanya sedikit di atas ambang. Angka cakupan juga bukan bukti keamanan: yang membuktikan penolakan adalah uji negatif pada bagian 3 dan 4.

**npm audit.** Awalnya ada 3 temuan *high* dengan satu penyebab: `effect` 3.20.0 ([GHSA-7589-6fvf-x4pw](https://github.com/advisories/GHSA-7589-6fvf-x4pw), ReDoS), yang dibawa `prisma` lewat `@prisma/config`. `npm audit fix --force` menawarkan penurunan ke Prisma 6, sehingga tidak dipakai. Sebagai gantinya, `overrides` di `package.json` menaikkan `effect` ke 3.22.6, yang masih satu versi mayor. Migrasi, build, dan semua uji tetap berhasil.

Hasil akhir: **0 kerentanan**, kode keluar 0 ([audit-modul-12.txt](../bukti/audit-modul-12.txt)). `overrides` dapat dihapus setelah Prisma memperbarui dependensinya.

**Dependabot** ([.github/dependabot.yml](../../.github/dependabot.yml)) memeriksa pembaruan npm setiap minggu:

```yaml
version: 2
updates:
  - package-ecosystem: "npm"
    directory: "/"
    schedule:
      interval: "weekly"
    open-pull-requests-limit: 5
```

## 6. Kendala dan Penyelesaian

| Kendala | Penyebab | Penyelesaian |
|---|---|---|
| `dotenv -e` menampilkan bantuan, bukan menjalankan perintah | Nama perintah `dotenv` dipakai dua paket | Skrip `scripts/db-uji.ts` |
| Seed gagal dimuat di luar Next.js bila memakai `server-only` | Paket itu melempar galat di luar server Next.js | Dijalankan dengan `--conditions=react-server` |
| `prisma migrate reset` menolak berjalan | Prisma mendeteksi perintah dijalankan AI dan meminta persetujuan pengguna | Persetujuan diberikan khusus untuk `produk_uji` |
| Uji halaman transaksi orang lain gagal | Uji mencari teks bawaan Next.js, sedangkan KasVault punya halaman 404 sendiri | Uji mencari judul "Halaman Tidak Ditemukan" |
| `next start` menampilkan peringatan `output: standalone` | KasVault memakai mode itu untuk Docker | Dibiarkan; server tetap berjalan dan semua uji lulus |

## 7. Catatan Pemanfaatan AI

| Aspek | Keterangan |
|---|---|
| Alat | Claude Code (Claude Opus 5.5) |
| Bagian yang dibantu | Penulisan konfigurasi, uji, fixture, seed, dan draf dokumen ini, serta menjalankan pengujiannya |
| Perintah utama | Mengerjakan praktikum sesuai Modul 12 pada KasVault |
| Cara verifikasi | `CI=1 npm run uji:semua`, dan setiap jenis kontrol dirusak dengan sengaja untuk memastikan ujinya gagal (bagian 3 dan 4) |
