# DOKUMEN TEKNIS MODUL 9
# KONSUMSI LAYANAN DAN PENGUJIAN API — KASVAULT

**Nama:** Wisnu Bimantoro
**NIM:** 105224045
**Program Studi:** Ilmu Komputer
**Universitas:** Universitas Pertamina
**Mata Kuliah:** Praktikum Pengembangan Aplikasi Web
**Modul:** 9 — Konsumsi Layanan dan Pengujian API
**Proyek:** KasVault
**Branch:** `praktikum/modul-09`
**Tanggal Dokumentasi:** 5 Desember 2026

---

## 1. IDENTITAS PRAKTIKAN

Identitas praktikan mengikuti dokumen Praktikum Modul 8. Informasi tersebut tidak diubah atau dilengkapi dengan data yang tidak tersedia.

## 2. TUJUAN PRAKTIKUM

Praktikum Modul 9 mengembangkan konsumsi layanan cuaca eksternal pada KasVault dan menguji integrasinya secara otomatis. Implementasi mengambil suhu kampus dari Open-Meteo, memvalidasi respons menggunakan Zod, menyediakan endpoint API Cuaca, dan menampilkan suhu pada Dashboard.

Praktikum juga menerapkan Cache Components hanya pada data cuaca yang bersifat publik. Data keuangan KasVault tidak dimasukkan ke shared cache.

## 3. LINGKUNGAN DAN TEKNOLOGI

| Teknologi | Kegunaan |
|---|---|
| Next.js 16.4.3 | App Router, Route Handler, Server Components, Cache Components |
| React 19.3.0 | Komponen UI dan Suspense |
| TypeScript | Implementasi bertipe |
| Zod 4 | Validasi respons Open-Meteo |
| Vitest 5.1.2 | Pengujian otomatis service dan Route Handler |
| Prisma 7.10.1 dan PostgreSQL | Akses data aplikasi |
| OpenAPI 3.1.0 | Dokumentasi kontrak API |

Script pengujian yang tersedia pada `package.json` adalah `npm run test` dan `npm run test:run`. Konfigurasi Vitest secara eksplisit membaca `.env.test`; nilai environment dan kredensial tidak dicantumkan dalam laporan ini.

## 4. IMPLEMENTASI INTEGRASI OPEN-METEO

Service berada di [`src/lib/eksternal/cuaca.ts`](../../src/lib/eksternal/cuaca.ts) dan hanya dapat digunakan di sisi server melalui `server-only`. Service membentuk URL Open-Meteo menggunakan `URL` dan `URLSearchParams`, dengan koordinat kampus `-6.23` dan `106.78`, serta parameter `current=temperature_2m`.

Request menggunakan `AbortSignal.timeout(3000)`. Sebelum membaca body, service memeriksa `response.ok`. Kegagalan HTTP, jaringan, timeout, pembacaan JSON, atau validasi menghasilkan fallback `null` dan dicatat melalui logging server. Implementasi tidak membuka request cuaca langsung dari browser.

## 5. VALIDASI RESPONS DENGAN ZOD

Schema pada [`src/lib/eksternal/cuaca.schema.ts`](../../src/lib/eksternal/cuaca.schema.ts) memvalidasi struktur upstream `current.temperature_2m` dan mensyaratkan nilai suhu bertipe number.

Service menggunakan `safeParse`. Nilai suhu hanya dikembalikan jika validasi berhasil. Respons dengan bentuk atau tipe data yang tidak sesuai menghasilkan `null`, bukan nilai suhu default.

## 6. IMPLEMENTASI API CUACA

Route Handler [`src/app/api/v1/cuaca/route.ts`](../../src/app/api/v1/cuaca/route.ts) menyediakan `GET /api/v1/cuaca` tanpa parameter request maupun request body.

| Kondisi | Status | Media type | Struktur |
|---|---:|---|---|
| Suhu tersedia | 200 | `application/json` | `{ "data": { "temperature_2m": number } }` |
| Service mengembalikan `null` | 503 | `application/problem+json` | Problem Details |

Respons 503 menggunakan helper Problem Details yang sudah ada. Contoh aktualnya:

```json
{
  "type": "about:blank",
  "title": "Layanan cuaca tidak tersedia",
  "status": 503,
  "detail": "Data suhu kampus sementara tidak tersedia."
}
```

Dokumentasi kontrak endpoint terdapat di [`docs/api/openapi.yaml`](../api/openapi.yaml).

## 7. CACHE COMPONENTS

Cache Components diaktifkan melalui konfigurasi Next.js. Helper [`src/lib/eksternal/cuaca-cache.ts`](../../src/lib/eksternal/cuaca-cache.ts) memakai directive `"use cache"` dan `cacheTag("cuaca")`.

Hasil suhu yang tersedia menggunakan `cacheLife("minutes")`. Saat service gagal, helper menggunakan status eksplisit `tidak-tersedia` dengan TTL satu detik; kegagalan tidak disimpan sebagai angka suhu yang seolah berhasil dan tidak dipertahankan lama.

Data Kas maupun Transaksi tidak menggunakan shared cache. Pemeriksaan login dan akses request tetap berada di luar lingkup cache. Tidak ada mutasi yang berkaitan dengan cache cuaca, sehingga `revalidateTag()` tidak diperlukan pada tahap ini.

## 8. INTEGRASI CUACA PADA DASHBOARD

Dashboard tetap merupakan Server Component dan mempertahankan pemeriksaan sesi melalui `wajibLogin()`. Komponen [`src/app/components/PanelCuaca.tsx`](../../src/app/components/PanelCuaca.tsx) mengambil suhu melalui helper cache server-side.

Panel menampilkan suhu yang diperoleh dari service. Jika data tidak tersedia atau terjadi kegagalan lokal, panel menampilkan pesan:

> Data suhu kampus belum tersedia. Katalog tetap dapat digunakan.

Pesan fallback menggunakan `role="status"`. Kegagalan cuaca ditangani di panel agar tidak menggagalkan seluruh Dashboard.

## 9. IMPLEMENTASI SUSPENSE DAN LOADING STATE

Pada [`src/app/page.tsx`](../../src/app/page.tsx), panel cuaca, ringkasan keuangan, dan transaksi terbaru memiliki batas Suspense dan fallback masing-masing. Query Prisma tetap dilakukan setelah pemeriksaan sesi dan tidak dimasukkan ke shared cache. Satu Promise query digunakan oleh dua panel keuangan.

Panel cuaca memiliki tampilan loading sederhana. Ringkasan keuangan dan daftar transaksi juga memiliki fallback tersendiri. File `transaksi/loading.tsx` dan `transaksi/error.tsx` yang sudah ada tidak diubah.

## 10. PENGUJIAN OTOMATIS DENGAN VITEST

Hasil berikut berasal dari pengujian pada tahap sebelumnya dan **bukan** hasil pengujian baru pada Tahap 5B.

| File pengujian | Cakupan | Hasil sebelumnya |
|---|---|---:|
| [`cuaca.service.test.ts`](../../tests/vitest/cuaca.service.test.ts) | Respons valid, HTTP error, respons tidak valid, timeout, jaringan, dan parameter request | 9 lulus |
| [`cuaca.route.test.ts`](../../tests/vitest/cuaca.route.test.ts) | Respons 200 dan Problem Details 503 | 2 lulus |
| Suite Vitest penuh | 4 file test, termasuk API Kas dan smoke test | 29 lulus |

Test service menggunakan mock `fetch`, sedangkan test Route Handler memanggil handler langsung dengan service yang di-mock. Tidak ada request ke layanan eksternal dalam pengujian tersebut.

## 11. HASIL PEMERIKSAAN STATIS

Hasil pemeriksaan berikut tercatat dari tahap sebelumnya dan tidak dijalankan ulang saat penyusunan dokumentasi ini:

| Pemeriksaan | Hasil terdahulu |
|---|---|
| `npx tsc --noEmit` | Lulus |
| `git diff --check` | Lulus |
| ESLint file Tahap 4B | Lulus |
| Redocly pada dokumentasi Modul 8 | 0 error dan 2 warning; hasil ini tidak memvalidasi perubahan endpoint Cuaca |
| Redocly untuk OpenAPI setelah endpoint Cuaca ditambahkan | Tidak dapat dijalankan; CLI tidak tersedia lokal. Percobaan dengan `--no-install` gagal karena paket belum tersedia, dan tidak ada paket yang diinstal |

## 12. KENDALA DAN PENYELESAIAN

Layanan eksternal dapat gagal atau mengembalikan respons yang tidak sesuai. Kondisi tersebut ditangani dengan validasi `safeParse`, fallback `null`, status HTTP 503 pada API, dan pesan fallback lokal pada Dashboard.

Test Vitest mengisolasi service dan Route Handler menggunakan mock sehingga pengujian tersebut tidak memerlukan akses live ke Open-Meteo. Validasi Redocly untuk dokumen OpenAPI yang telah diperbarui masih perlu dilakukan setelah CLI tersedia.

## 13. EVALUASI DAN KESIMPULAN

Integrasi menyediakan alur server-side dari Open-Meteo sampai ke Dashboard, dengan validasi respons, batas waktu request, fallback saat gagal, dan endpoint API yang memiliki respons sukses maupun Problem Details. Panel cuaca dirender terpisah dari proses pengambilan data keuangan menggunakan Suspense.

Data keuangan tetap berada di luar shared cache. Pengujian otomatis service dan Route Handler telah lulus pada tahap sebelumnya. Pengujian HTTP langsung, browser, dan layanan Open-Meteo secara live belum dilakukan atau belum dibuktikan dalam hasil yang tersedia.

## 14. CATATAN PEMANFAATAN AI

AI digunakan sebagai alat bantu untuk meninjau struktur implementasi, skenario pengujian, kontrak OpenAPI, dan penyusunan dokumentasi. Hasil pengujian yang dicantumkan merujuk pada laporan tahap sebelumnya; AI tidak digunakan untuk mengarang hasil HTTP, browser, maupun pengujian layanan eksternal.
