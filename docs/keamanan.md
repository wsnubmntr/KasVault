# Keamanan KasVault

Dokumen ini menjelaskan autentikasi, otorisasi, dan mitigasi risiko sejak Modul 10. Sumber kebenaran matriks adalah [`src/lib/otorisasi.ts`](../src/lib/otorisasi.ts); tabel di bawah adalah salinannya.

## Identitas dan sesi

- Better Auth 1.7.30, metode email dan kata sandi, sesi disimpan di tabel `Session`.
- Identitas di server hanya diambil dari `ambilSesi()` pada [`src/lib/dal.ts`](../src/lib/dal.ts). ID pengguna dan peran tidak pernah dibaca dari formulir, body, atau query.
- Pendaftaran selalu menghasilkan peran PENGGUNA. ADMIN hanya dibuat dengan skrip server: `npx tsx prisma/jadikan-admin.ts <email>`.

## Matriks akses

| Izin | Tamu | PENGGUNA | ADMIN |
|---|---|---|---|
| `kas:lihat` (Kas yang diikuti) | Tidak (401) | Ya | Ya |
| `kas:kelola-semua` (Kas yang tidak diikuti) | Tidak (401) | Tidak (404) | Ya |
| `kas:buat` | Tidak (401) | Tidak (403) | Ya |
| `kas:ubah` | Tidak (401) | Tidak (403) | Ya |
| `kas:hapus` | Tidak (401) | Tidak (403) | Ya |
| `kas:kelola-anggota` | Tidak (pesan masuk) | Tidak (pesan ditolak) | Ya |
| `transaksi:lihat` (Kas yang diikuti) | Tidak (401) | Ya | Ya |
| `transaksi:buat` (Kas yang diikuti) | Tidak (pesan masuk) | Ya | Ya |
| `transaksi:ubah` | Tidak (pesan masuk) | Tidak (pesan ditolak) | Ya |
| `transaksi:hapus` | Tidak (pesan masuk) | Tidak (pesan ditolak) | Ya |
| `tujuan:buat` (simulasi, hanya tampilan) | Dialihkan ke `/masuk` | Tidak | Ya |
| `pengguna:lihat` | Tidak (401) | Tidak (403) | Ya |
| Unduh laporan bertanda tangan (Kas yang diikuti) | Tidak (401) | Ya | Ya |
| Verifikasi laporan, lihat kurs | Tidak (401) | Ya | Ya |
| Kunci publik, cuaca | Ya | Ya | Ya |

Izin atau peran yang tidak tercantum selalu ditolak (*deny by default*).

Server Action tidak mengembalikan kode status HTTP, sehingga penolakannya berupa pesan: "Silakan masuk terlebih dahulu.", "Akses ditolak.", atau "Kas tidak ditemukan.".

## Kepemilikan objek

Kas adalah milik bersama, sehingga kepemilikan dinyatakan lewat tabel `KasAnggota`, bukan kolom `pemilikId`. Fungsi `cakupanKas()` dan `cakupanTransaksi()` menghasilkan syarat keanggotaan yang digabungkan ke `where` setiap kueri Kas dan Transaksi. Bagi ADMIN cakupannya kosong.

Objek di luar cakupan dijawab 404, sama seperti objek yang tidak ada, agar keberadaan ID tidak terkonfirmasi.

## Kode status

- 400/422: masukan tidak valid.
- 401: belum masuk atau sesi tidak sah.
- 403: pengguna dikenali, tetapi perannya tidak berwenang.
- 404: objek tidak ada atau di luar cakupan pengguna.

## Tabel risiko OWASP Top 10:2025

Semua bukti diambil pada Modul 11 di localhost dengan akun rekaan. Berkasnya ada di [`docs/bukti/`](bukti/).

| Kategori | Ancaman pada produk | Kontrol | Bukti sebelum | Bukti sesudah |
|---|---|---|---|---|
| A01 | Budi membaca dan mengubah Kas Ani lewat `/api/v1/kas/[id]` | `cakupanKas()` di `where` dan pemeriksaan peran | [a01-sebelum.txt](bukti/a01-sebelum.txt) (200, 200) | [a01-sesudah.txt](bukti/a01-sesudah.txt) (404, 403), [kas-idor.test.ts](../tests/vitest/kas-idor.test.ts) |
| A02 | Header keamanan tidak ada, `X-Powered-By` terlihat | `headers()` dan `poweredByHeader: false` | [a02-sebelum.txt](bukti/a02-sebelum.txt) | [a02-sesudah.txt](bukti/a02-sesudah.txt) |
| A03 | Dependensi memiliki celah yang diketahui | `package-lock.json`, `npm ci`, `npm audit` | [a03-sebelum.txt](bukti/a03-sebelum.txt) (1 critical, 3 high) | [a03-sesudah.txt](bukti/a03-sesudah.txt) (0 critical, 3 high, dicatat di bawah) |
| A05 SQL | `%' OR 1=1 -- ` pada pencarian `?nama=` | Query builder Prisma (`findMany`) | [a05-sql-sebelum.txt](bukti/a05-sql-sebelum.txt) | [a05-sql-sesudah.txt](bukti/a05-sql-sesudah.txt) |
| A05 XSS | `<img onerror>` pada nama transaksi | Dirender sebagai teks oleh React | [a05-xss-sebelum.txt](bukti/a05-xss-sebelum.txt), [gambar](bukti/a05-xss-sebelum.png) | [a05-xss-sesudah.txt](bukti/a05-xss-sesudah.txt), [gambar](bukti/a05-xss-sesudah.png) |
| A07 | Kata sandi ditebak lewat endpoint Better Auth | `rateLimit`: 5 per 60 detik per alamat IP | [a07-sebelum.txt](bukti/a07-sebelum.txt) (8 kali 401) | [a07-sesudah.txt](bukti/a07-sesudah.txt) (5 kali 401, 3 kali 429) |
| A07 | Kata sandi ditebak lewat formulir `/masuk` | [batas-login.ts](../src/lib/batas-login.ts): 5 per 60 detik per akun | [a07-formulir-sebelum.txt](bukti/a07-formulir-sebelum.txt) | [a07-formulir-sesudah.txt](bukti/a07-formulir-sesudah.txt) |
| A09 | Akses ditolak tidak tercatat, login gagal tercatat tanpa konteks | [log-keamanan.ts](../src/lib/log-keamanan.ts), satu baris JSON per kejadian | [a09-sebelum.txt](bukti/a09-sebelum.txt) | [a09-sesudah.txt](bukti/a09-sesudah.txt) |
| A04 | Laporan Kas diubah setelah diunduh; cadangan basis data dicuri | Tanda tangan Ed25519 dan cadangan terenkripsi, lihat [kriptografi](kriptografi/ALUR-KUNCI-PUBLIK.md) | Fitur belum ada sebelum Tugas 3 | [PENGUJIAN.md](kriptografi/PENGUJIAN.md#pengujian-kunci-publik-tugas-3) |

Kode A01 dan A05 sudah aman sebelum Modul 11. Bukti sebelum diambil dari versi rentan sementara yang tidak pernah di-commit.

## Log keamanan

Dicatat: jenis kejadian, waktu ISO 8601, ID pengguna, ID objek bila sudah diketahui, rute, alamat IP saat login, dan email yang disamarkan. Login berhasil, perubahan data, dan penerbitan laporan juga dicatat sejak Tugas 3. Tidak dicatat: kata sandi, cookie, token sesi, isi formulir, dan email lengkap.

## Batasan yang diketahui

- **Prisma (A03):** 3 temuan high pada `effect`, `@prisma/config`, dan `prisma` ([GHSA-7589-6fvf-x4pw](https://github.com/advisories/GHSA-7589-6fvf-x4pw)) belum ditutup. Satu-satunya perbaikan dari npm memerlukan `--force` dan menurunkan Prisma ke versi 6.
- **CSP:** masih memakai `'unsafe-inline'`, sehingga belum memblokir *inline event handler*. CSP berbasis nonce belum dipasang.
- **Batas login:** hitungan disimpan di tabel `RateLimit` sejak Modul 13, sehingga dibagi antarserver. Setiap percobaan login menambah satu penulisan ke basis data.
- **Penguncian akun:** orang lain dapat membuat login suatu akun tertahan paling lama 60 detik dengan sengaja salah menebak.
- **HTTPS:** hanya tersedia pada lingkungan `deploy/`, dengan sertifikat CA lokal. `npm run dev` tetap HTTP.
- **Log:** penyimpanan terpusat dan peringatan otomatis hanya ada pada lingkungan `deploy/`, lihat [alerts-analysis.md](../security/alerts-analysis.md).
- **Layanan kurs:** KasVault mempercayai kurs dari Frankfurter. Angkanya hanya mengisi formulir dan tetap diperiksa pengguna sebelum disimpan.

- `src/proxy.ts` hanya pengalihan optimistik; cookie palsu dapat melewatinya dan ditolak oleh DAL.
- Email tidak diverifikasi saat pendaftaran.
- Pesan gagal pada pendaftaran tetap dapat mengisyaratkan bahwa suatu email sudah terdaftar.
- Belum ada halaman untuk mengubah peran; perubahan peran dilakukan lewat skrip dan berlaku pada permintaan berikutnya karena cache cookie sesi dimatikan.
- Data Tujuan Keuangan masih simulasi di sisi klien.
