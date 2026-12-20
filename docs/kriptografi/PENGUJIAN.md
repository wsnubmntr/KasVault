# Hasil Pengujian Kriptografi KasVault

## Lingkungan Pengujian

- Runtime: Node.js
- Modul pengujian: `node:test`
- File implementasi: `security/crypto/crypto.mjs`
- File pengujian: `security/crypto/crypto.test.mjs`
- Algoritma: AES-256-GCM

## Skenario dan Hasil

| No. | Skenario | Hasil |
|---|---|---|
| 1 | Enkripsi dan dekripsi transaksi berhasil | PASS |
| 2 | Teks kosong ditolak | PASS |
| 3 | Ciphertext yang diubah ditolak | PASS |
| 4 | Kunci yang salah ditolak | PASS |
| 5 | Authentication tag yang diubah ditolak | PASS |
| 6 | AAD yang diubah ditolak | PASS |
| 7 | Panjang kunci yang tidak sesuai ditolak | PASS |

## Ringkasan Hasil

- Total pengujian: 7
- Berhasil: 7
- Gagal: 0
- Dibatalkan: 0
- Dilewati: 0

## Cara Menjalankan Pengujian

Jalankan perintah berikut dari direktori utama repository:

```powershell
node --test security/crypto/crypto.test.mjs
```

## Kesimpulan

Berdasarkan hasil pengujian, seluruh tujuh skenario berhasil. Implementasi dapat melakukan enkripsi dan dekripsi dengan kunci yang benar serta menolak ciphertext, authentication tag, AAD, dan kunci yang tidak sesuai.

Hasil ini merupakan bukti pengujian komponen kriptografi, bukan bukti bahwa seluruh data transaksi pada aplikasi sudah menggunakan enkripsi tersebut.
## Bukti Pengujian

### 1. Hasil Pengujian Otomatis

![Hasil pengujian AES-256-GCM](../../evidence/kriptografi/01-pengujian-kriptografi.png)

### 2. Pembuatan Kunci Enkripsi

![Pembuatan kunci enkripsi](../../evidence/kriptografi/02-pembuatan-kunci.png)

### 3. Verifikasi Kunci Enkripsi

![Verifikasi kunci enkripsi](../../evidence/kriptografi/03-verifikasi-kunci.png)

## Pengujian Kunci Publik (Tugas 3)

Dijalankan pada 20 Desember 2026 dengan `npx vitest run tests/vitest/kripto.test.ts tests/vitest/laporan-kurs.route.test.ts`. Uji negatif memastikan masukan yang salah ditolak.

### Bagian A: laporan bertanda tangan

| ID | Skenario | Jenis | Diharapkan | Aktual | Status |
|---|---|---|---|---|---|
| KP-01 | Unduh laporan lalu verifikasi | Positif | Sah, saldo akhir benar | Sah, 130000.00 | PASS |
| KP-02 | Saldo pada laporan diubah | Negatif | Ditolak, `tanda-tangan-salah` | Ditolak | PASS |
| KP-03 | Satu bit tanda tangan diubah | Negatif | Ditolak, `tanda-tangan-salah` | Ditolak | PASS |
| KP-04 | Laporan dari kunci yang tidak terdaftar | Negatif | Ditolak, `kunci-tidak-dikenal` | Ditolak | PASS |
| KP-05 | Penyerang memakai ID kunci asli dengan kunci lain | Negatif | Ditolak, `tanda-tangan-salah` | Ditolak | PASS |
| KP-06 | Laporan lama setelah rotasi kunci | Positif | Tetap sah, status `pensiun` | Sah | PASS |
| KP-07 | Laporan setelah kuncinya dicabut | Negatif | Ditolak, `kunci-dicabut` | Ditolak | PASS |
| KP-08 | Musnahkan kunci yang masih aktif | Negatif | Ditolak | Ditolak | PASS |
| KP-09 | Buka kunci privat dengan sandi salah | Negatif | Gagal | Gagal | PASS |
| KP-10 | Kunci tidak tersedia saat mengunduh | Negatif | 503, laporan tidak dikirim | 503 | PASS |
| KP-11 | Unduh atau verifikasi tanpa masuk | Negatif | 401 | 401 | PASS |
| KP-12 | Unduh laporan Kas milik orang lain | Negatif | 404 | 404 | PASS |

KP-01 dan KP-02 juga dicoba lewat halaman `/verifikasi` di browser ([gambar](../bukti/t3-verifikasi-diubah.jpg)).

### Bagian B: cadangan terenkripsi

| ID | Skenario | Jenis | Diharapkan | Aktual | Status |
|---|---|---|---|---|---|
| KC-01 | Buka cadangan dengan kunci yang benar, lalu dengan kunci privat lain | Negatif | Isi sama; kunci lain gagal | Sesuai | PASS |
| KC-02 | Setiap byte cadangan diubah satu per satu | Negatif | Semua gagal dibuka | Semua gagal | PASS |
| KC-03 | Data yang sama dicadangkan dua kali | Positif | Berkasnya berbeda | Berbeda | PASS |
| KC-04 | Buka cadangan lama dan baru setelah rotasi | Positif | Keduanya terbuka dengan kunci masing-masing | Sesuai | PASS |
| KC-05 | Buka cadangan lama setelah kuncinya dimusnahkan | Negatif | Gagal; cadangan baru tetap terbuka | Sesuai | PASS |
| KC-06 | Musnahkan kunci aktif | Negatif | Ditolak, kunci tetap ada | Ditolak | PASS |
| KC-07 | ID kunci berisi jalur berkas (`../privat`) | Negatif | Ditolak, kunci tetap ada | Ditolak | PASS |
| KC-08 | Buka dengan sandi yang salah | Negatif | Gagal | Gagal | PASS |

KC-04 dan KC-05 juga dijalankan dengan PostgreSQL berisi 5 Kas dan 200 transaksi sintetis; hasil pemulihannya identik ([bukti](bukti-kunci-cadangan.txt)).

Ringkasan: 20 dari 20 skenario berhasil.
