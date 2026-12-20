# Kriptografi Kunci Publik pada KasVault

Peta Bagian A dan B serta langkah demonstrasi ada di [TUGAS-3.md](TUGAS-3.md).

KasVault memakai kunci publik pada dua tempat:

1. **Laporan Kas bertanda tangan (Ed25519).** Anggota dapat memastikan laporan berasal dari KasVault dan belum diubah.
2. **Cadangan basis data terenkripsi (X25519, HKDF-SHA-256, AES-256-GCM).** Server cukup memegang kunci publik untuk membuat cadangan, sehingga server tidak dapat membuka cadangan lama.

Semua operasi memakai modul `node:crypto` bawaan Node.js.

## Latihan awal

[`latihan-tanda-tangan.mjs`](../../security/crypto/latihan-tanda-tangan.mjs) menjalankan satu alur tanda tangan dengan `node security/crypto/latihan-tanda-tangan.mjs`. Hasilnya:

```text
Laporan asli      : true
Laporan diubah    : false
Kunci publik lain : false
```

## Peran kunci

| Kunci | Jenis | Dipakai untuk | Pemilik | Tempat penyimpanan |
|---|---|---|---|---|
| Kunci tanda tangan, privat | Ed25519 | Menandatangani laporan | Server KasVault | `KUNCI_DIR/<kid>.pem`, di luar repositori, terenkripsi AES-256 dengan `KUNCI_SANDI` |
| Kunci tanda tangan, publik | Ed25519 | Memeriksa laporan | Terbuka untuk semua orang | `KUNCI_DIR/daftar.json` dan `GET /api/v1/kunci-publik` |
| Kunci cadangan, publik | X25519 | Mengenkripsi cadangan | Server KasVault | `cadangan/publik.pem` |
| Kunci cadangan, privat | X25519 | Membuka cadangan saat pemulihan | Pengelola cadangan | `cadangan/privat.pem` terenkripsi. Pada uji ini masih di laptop yang sama; pada pemakaian nyata dipindahkan ke media luring |
| Kunci cadangan lama, privat | X25519 | Membuka cadangan sebelum rotasi | Pengelola cadangan | `cadangan/arsip/<kid>.pem`, terenkripsi, sampai dimusnahkan |
| Kunci sementara | X25519 | Pertukaran kunci untuk satu cadangan | Proses enkripsi | Hanya di memori; kunci publiknya ikut di berkas cadangan |
| Kunci data | AES-256 | Mengenkripsi isi satu cadangan | Proses enkripsi | Tidak disimpan; diturunkan ulang dari kunci privat cadangan |

## Alur laporan

```mermaid
flowchart LR
  A[Anggota klik Unduh di halaman Kas] --> B{Sudah masuk dan anggota Kas?}
  B -- tidak --> X[401 atau 404]
  B -- ya --> C[Server menghitung saldo dari PostgreSQL]
  C --> D[Isi disusun menjadi JSON kanonis]
  D --> E[Ditandatangani dengan kunci privat aktif]
  E --> F[Berkas laporan-kas-ID.json]
  F --> G[Diunggah di halaman Verifikasi]
  G --> H{Tanda tangan cocok dengan kunci publik?}
  H -- ya --> I[Laporan asli]
  H -- tidak --> J[Laporan tidak sah, beserta alasannya]
```

Byte yang ditandatangani adalah `KasVault:Laporan:v1`, ID kunci, dan isi laporan dengan urutan kunci JSON yang tetap. Karena itu:

- menyimpan ulang berkas dengan susunan berbeda tidak merusak tanda tangan;
- tanda tangan tidak dapat dipindahkan ke jenis dokumen atau ID kunci lain.

Jika kunci tidak dapat dibaca, server menjawab 503. Laporan tanpa tanda tangan tidak pernah dikirim.

## Kode dan pengujian

| Bagian | Berkas |
|---|---|
| Tanda tangan dan verifikasi | [`tanda-tangan.ts`](../../src/lib/kripto/tanda-tangan.ts) |
| Penyimpanan dan siklus hidup kunci | [`gudang-kunci.ts`](../../src/lib/kripto/gudang-kunci.ts), [`scripts/kunci.ts`](../../scripts/kunci.ts) |
| Enkripsi cadangan | [`hibrida.ts`](../../src/lib/kripto/hibrida.ts), [`scripts/cadangan.ts`](../../scripts/cadangan.ts) |
| Siklus hidup kunci cadangan | [`kunci-cadangan.ts`](../../src/lib/kripto/kunci-cadangan.ts), [`kelola.ts`](../../deploy/kelola.ts) |
| Endpoint | `GET /api/v1/kas/{id}/laporan`, `POST /api/v1/laporan/verifikasi`, `GET /api/v1/kunci-publik` |
| Halaman | `/kas` (Unduh), `/verifikasi` |

Hasil pengujian ada di [PENGUJIAN.md](PENGUJIAN.md#pengujian-kunci-publik-tugas-3), dan alasan pemilihannya di [KEPUTUSAN.md](KEPUTUSAN.md#8-kebutuhan-kunci-publik-tugas-3).

## Cara mencoba

```powershell
npx tsx scripts/kunci.ts rotasi
```

Perintah itu membuat kunci pertama di `KUNCI_DIR`. Setelah aplikasi berjalan, buka halaman Kas, klik **Unduh**, lalu unggah berkasnya di halaman **Verifikasi**. Ubah satu angka di berkas itu dan unggah lagi untuk melihat penolakannya.
