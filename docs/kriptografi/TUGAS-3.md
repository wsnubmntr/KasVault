# Tugas 3 Kriptografi: Peta Bagian A dan B

| | Bagian A | Bagian B |
|---|---|---|
| Fitur | Laporan Kas bertanda tangan digital | Cadangan terenkripsi dengan kunci yang dapat dirotasi |
| Mekanisme | Ed25519 | X25519, HKDF-SHA-256, AES-256-GCM |
| Pengguna | Anggota dan bendahara | Pengelola Kas |
| Pustaka | `node:crypto` | `node:crypto` |
| Uji | 12 skenario, 12 lulus, 10 di antaranya uji negatif | 8 skenario, 8 lulus, 6 di antaranya uji negatif |

## Bagian A: laporan bertanda tangan

| Kriteria | Berkas |
|---|---|
| A1 Integrasi ke alur utama | [tanda-tangan.ts](../../src/lib/kripto/tanda-tangan.ts), [endpoint laporan](../../src/app/api/v1/kas/%5Bid%5D/laporan/route.ts), [endpoint verifikasi](../../src/app/api/v1/laporan/verifikasi/route.ts), [halaman verifikasi](../../src/app/verifikasi/FormVerifikasi.tsx) |
| A2 Peran kunci dan alur data | [ALUR-KUNCI-PUBLIK.md](ALUR-KUNCI-PUBLIK.md) |
| A3 Uji alur utama | [PENGUJIAN.md](PENGUJIAN.md#bagian-a-laporan-bertanda-tangan) |

## Bagian B: cadangan terenkripsi

**Kebutuhan.** Pengelola perlu menyimpan cadangan di luar server, misalnya di diska lain atau folder tersinkron. Cadangan memuat email, hash kata sandi, dan seluruh transaksi, sehingga siapa pun yang menemukan berkasnya tidak boleh dapat membacanya. Server yang diretas juga tidak boleh dapat membuka cadangan lama.

**Rancangan.**

```mermaid
flowchart LR
  D[(PostgreSQL)] -- pg_dump --> E[Enkripsi]
  P[Kunci publik cadangan] --> E
  S[Kunci sementara, baru tiap cadangan] --> E
  E --> F[Berkas .kvh]
  F --> G{Buka}
  K[Kunci privat aktif atau arsip] --> G
  G -- tag cocok --> R[pg_restore]
  G -- tag tidak cocok --> X[Ditolak sebelum basis data disentuh]
```

1. Server membuat pasangan X25519 sementara, lalu menghitung rahasia bersama dengan kunci publik cadangan.
2. HKDF-SHA-256 menurunkan kunci AES-256 dari rahasia itu.
3. AES-256-GCM mengenkripsi dump. Kunci privat sementara tidak pernah disimpan.
4. Saat pemulihan, pemegang kunci privat menghitung rahasia yang sama dan membuka berkasnya.

**Pengelolaan kunci.**

| Tahap | Perintah | Hasil |
|---|---|---|
| Pembangkitan | `npx tsx deploy/kelola.ts siapkan` | Pasangan kunci dan sandi acak di luar repositori |
| Penyimpanan | - | Kunci privat PKCS#8 terenkripsi |
| Rotasi | `npx tsx deploy/kelola.ts kunci-cadangan rotasi` | Kunci lama masuk arsip; cadangan lama tetap dapat dibuka |
| Pemusnahan | `npx tsx deploy/kelola.ts kunci-cadangan musnahkan <kid>` | Cadangan dari kunci itu tidak dapat dibuka lagi. Kunci aktif ditolak |

Bukti dengan PostgreSQL: [bukti-kunci-cadangan.txt](bukti-kunci-cadangan.txt).

| Kriteria | Berkas |
|---|---|
| B1 Rancangan berbasis kebutuhan | Bagian ini |
| B2 Keputusan dan alternatif | [KEPUTUSAN.md](KEPUTUSAN.md#10-alternatif-enkripsi-cadangan) bagian 8, 10, 11, dan 12 |
| B3 Implementasi dan pengelolaan kunci | [hibrida.ts](../../src/lib/kripto/hibrida.ts), [kunci-cadangan.ts](../../src/lib/kripto/kunci-cadangan.ts), [kelola.ts](../../deploy/kelola.ts) |
| B4 Uji fitur | [PENGUJIAN.md](PENGUJIAN.md#bagian-b-cadangan-terenkripsi) |

## Demonstrasi 3 menit

Persiapan: lingkungan `deploy/` menyala dan data uji sudah dibuat, lihat [LAPORAN.md](../siber/LAPORAN.md#menjalankan-dan-mendemonstrasikan).

| Menit | Yang ditunjukkan |
|---|---|
| 0.00 | Halaman Kas: unduh laporan, buka berkasnya, tunjukkan `kid` dan `tandaTangan` |
| 0.40 | Halaman Verifikasi: laporan asli diterima. Ubah satu angka saldo, unggah lagi, laporan ditolak |
| 1.30 | Buat cadangan, rotasi kunci, lalu `uji-pulih` cadangan lama: tetap terbuka |
| 2.20 | Musnahkan kunci lama, lalu `uji-pulih` cadangan yang sama: ditolak |

Pertanyaan yang perlu dapat dijawab:

- **Mengapa bukan HMAC?** Pemeriksa HMAC memegang kunci yang sama, sehingga dapat memalsukan laporan.
- **Mengapa isi disusun kanonis?** JSON yang sama dapat ditulis dengan urutan berbeda, sedangkan tanda tangan dihitung dari byte.
- **Mengapa perlu HKDF?** Hasil X25519 bukan kunci acak seragam yang siap pakai. HKDF mengubahnya menjadi kunci AES dan mengikatnya pada konteks KasVault.
- **Mengapa kunci sementara?** Setiap cadangan mendapat kunci AES yang berbeda, dan server tidak menyimpan apa pun yang dapat membukanya.
- **Apa beda pensiun dan dicabut?** Kunci pensiun tidak lagi menandatangani, tetapi laporannya tetap sah. Kunci dicabut dianggap bocor, sehingga semua laporannya ditolak.
