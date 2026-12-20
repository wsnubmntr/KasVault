# Laporan Pengujian KasVault: Milestone 3 (v0.3)

## Lingkungan

| Komponen | Nilai |
|---|---|
| Tanggal | 20 Desember 2026 |
| Aplikasi | Next.js 16.5.3 (*production build*), React 19.3.0 |
| Basis data | PostgreSQL 18, data sintetis `contoh.test` |
| Pengujian otomatis | Vitest 5.1.2 dan `node:test` |

## Ringkasan

| Pemeriksaan | Perintah | Hasil |
|---|---|---|
| Endpoint, keamanan, kriptografi | `npm run test:run` | 118 lulus, 0 gagal, 9 berkas ([bukti](../bukti/t3-vitest.txt)) |
| Matriks peran | `node --test tests/rbac.test.mjs` | 19 lulus, 0 gagal |
| Komponen AES-GCM | `node --test security/crypto/crypto.test.mjs` | 7 lulus, 0 gagal |
| TypeScript | `npx tsc --noEmit` | Tanpa galat |
| ESLint | `npm run lint` | Tanpa galat |
| Build | `npm run build` | Berhasil |
| Kontrak API | `npx @redocly/cli lint docs/api/openapi.yaml` | Valid |

## Endpoint dan layanan eksternal

| ID | Skenario | Langkah | Diharapkan | Aktual | Status |
|---|---|---|---|---|---|
| API-01 | Daftar Kas | `GET /api/v1/kas` | 200 dan metadata halaman | 200 | PASS |
| API-02 | Buat Kas dengan data salah | `POST /api/v1/kas` tanpa nama | 422, `application/problem+json` | 422 | PASS |
| API-03 | Baca Kas yang tidak ada | `GET /api/v1/kas/{id}` | 404 | 404 | PASS |
| API-04 | Ubah dan hapus Kas | `PATCH`, `DELETE` | 200 dan 204 | 200 dan 204 | PASS |
| API-05 | Unduh laporan lalu verifikasi | `GET .../laporan`, `POST /laporan/verifikasi` | 200 dan `sah: true` | Sesuai | PASS |
| API-06 | Verifikasi laporan yang diubah | Saldo pada berkas diganti | `sah: false` | Sesuai | PASS |
| API-07 | Dokumen laporan tidak lengkap | `POST /laporan/verifikasi` | 422 | 422 | PASS |
| API-08 | Kunci tanda tangan tidak tersedia | `KUNCI_DIR` kosong | 503 tanpa lokasi berkas | 503 | PASS |
| EXT-01 | Kurs berhasil | `GET /api/v1/kurs?dari=USD` | 200 dan kurs | 18.420 ([bukti](../bukti/t3-kurs.txt)) | PASS |
| EXT-02 | Layanan kurs tidak dapat dihubungi | `KURS_API_URL` diarahkan ke alamat mati | 503, formulir tetap dapat diisi | 503 ([bukti](../bukti/t3-kurs.txt)) | PASS |
| EXT-03 | Layanan kurs galat, isinya salah, atau melebihi 5 detik | Tiruan pada Vitest | 503 | 503 | PASS |
| EXT-04 | Mata uang tidak didukung | `?dari=XYZ` | 400, layanan tidak dipanggil | 400 | PASS |

## Antarmuka

| ID | Skenario | Diharapkan | Aktual | Status |
|---|---|---|---|---|
| UI-01 | Konversi 50 USD di formulir transaksi | Kolom jumlah terisi | Rp921.000 ([gambar](../bukti/t3-kurs-berhasil.jpg)) | PASS |
| UI-02 | Menunggu kurs | Tombol nonaktif, tulisan "Mengambil kurs..." | Sesuai | PASS |
| UI-03 | Kurs gagal | Pesan galat, kolom jumlah tidak berubah | Sesuai ([gambar](../bukti/t3-kurs-gagal.jpg)) | PASS |
| UI-04 | Unggah laporan asli di `/verifikasi` | "Laporan asli" | Sesuai | PASS |
| UI-05 | Unggah laporan yang diubah | "Laporan tidak sah" | Sesuai ([gambar](../bukti/t3-verifikasi-diubah.jpg)) | PASS |
| UI-06 | Unggah berkas lain | "Laporan tidak dapat diperiksa" | Sesuai | PASS |

## Keamanan

| ID | Skenario | Diharapkan | Aktual | Status |
|---|---|---|---|---|
| SEC-01 | Tanpa sesi: kurs, laporan, verifikasi | 401 | 401 | PASS |
| SEC-02 | PENGGUNA membuat, mengubah, atau menghapus Kas | 403 | 403 | PASS |
| SEC-03 | Membaca Kas milik pengguna lain | 404 | 404 | PASS |
| SEC-04 | Mengunduh laporan Kas milik pengguna lain | 404 | 404 | PASS |
| SEC-05 | Menebak sandi enam kali | Percobaan keenam ditolak | 429 | PASS |
| SEC-06 | Payload SQL injection pada pencarian | Dicari sebagai teks | 200, tanpa data tambahan | PASS |

## Yang tidak diuji

- Perubahan data lewat Server Action tidak diuji otomatis secara menyeluruh; pemeriksaan izinnya memakai fungsi yang sama dengan endpoint.
- Beban tinggi dan browser selain yang berbasis Chromium.
