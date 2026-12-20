# Keputusan Mekanisme Kriptografi KasVault

## 1. Kebutuhan Keamanan

KasVault membutuhkan mekanisme kriptografi untuk menjaga kerahasiaan dan integritas data transaksi. Data yang dienkripsi tidak boleh dapat dibaca tanpa kunci yang benar. Perubahan pada ciphertext, authentication tag, atau konteks autentikasi harus menyebabkan proses dekripsi ditolak.

## 2. Mekanisme yang Dipilih

Mekanisme yang digunakan adalah Authenticated Encryption with Associated Data (AEAD) menggunakan algoritma AES-256-GCM.

Implementasi menggunakan modul `node:crypto` bawaan Node.js melalui fungsi `createCipheriv` dan `createDecipheriv`.

Alasan pemilihan:
- AES-GCM menyediakan kerahasiaan sekaligus autentikasi data.
- AES-256 menggunakan kunci sepanjang 256 bit.
- Authentication tag digunakan untuk mendeteksi perubahan ciphertext atau data autentikasi.
- Node.js menyediakan implementasi kriptografi melalui modul bawaan sehingga tidak perlu membuat algoritma sendiri.

## 3. Parameter Kriptografi

| Parameter | Nilai | Keterangan |
|---|---|---|
| Algoritma | AES-256-GCM | Algoritma AEAD |
| Panjang kunci | 256 bit (32 byte) | Dibuat menggunakan `crypto.randomBytes(32)` |
| IV/Nonce | 96 bit (12 byte) | Dibuat secara acak untuk setiap proses enkripsi |
| AAD | `KasVault:Transaksi:v1` | Konteks autentikasi yang mengikat data pada transaksi KasVault |
| Authentication tag | 128 bit (16 byte) | Digunakan untuk memverifikasi integritas dan autentisitas |
| Encoding | Base64 | Representasi IV, AAD, tag, dan ciphertext |

IV dibuat menggunakan CSPRNG melalui `crypto.randomBytes(12)`. IV harus unik untuk setiap enkripsi dengan kunci yang sama. Penggunaan nilai acak memberikan probabilitas benturan yang sangat kecil, tetapi bukan jaminan keunikan mutlak.

AAD tidak dienkripsi, tetapi ikut diverifikasi dalam proses autentikasi. Nilai AAD yang digunakan ditetapkan sebagai konteks aplikasi dan versi format data.

## 4. Pengelolaan Kunci

Kunci dibuat menggunakan CSPRNG melalui `crypto.randomBytes(32)`. Kunci disimpan dalam file Base64 di luar direktori repository:

`%USERPROFILE%\.kasvault-secrets\crypto-key.base64`

File tersebut tidak dimasukkan ke repository maupun diunggah ke GitHub. Kunci tidak boleh dicantumkan dalam source code, dokumentasi, atau log yang dipublikasikan.

## 5. Validasi dan Fail-Closed

Implementasi melakukan validasi terhadap:
- Teks masukan yang tidak boleh kosong.
- Kunci yang harus berupa Buffer dengan panjang 32 byte.
- Versi dan nama algoritma.
- Format Base64 serta panjang IV dan authentication tag.
- Kesesuaian AAD dengan konteks aplikasi.

Pada proses dekripsi, plaintext hanya dikembalikan setelah verifikasi `decipher.final()` berhasil. Jika autentikasi gagal, proses dekripsi menghasilkan error dan plaintext tidak dikembalikan.

## 6. Format Data Hasil Enkripsi

Hasil enkripsi disimpan dalam bentuk objek yang memuat:
- `versi`
- `algoritma`
- `iv`
- `aad`
- `tag`
- `ciphertext`

Field IV, AAD, tag, dan ciphertext direpresentasikan dalam Base64 agar dapat disimpan atau dipertukarkan sebagai teks.

## 7. Batasan Implementasi

Implementasi ini merupakan komponen kriptografi yang diuji secara terpisah. Keberhasilan pengujian belum membuktikan bahwa seluruh data transaksi pada aplikasi KasVault sudah dienkripsi saat disimpan di database atau ketika dikirim melalui jaringan.

## 8. Kebutuhan Kunci Publik (Tugas 3)

| Kebutuhan | Penjelasan |
|---|---|
| Keaslian laporan | Anggota perlu memastikan laporan Kas berasal dari KasVault dan belum diubah setelah diunduh. |
| Pemeriksa tidak memegang rahasia | Orang yang memeriksa laporan tidak boleh mampu membuat laporan palsu. |
| Kerahasiaan cadangan | Cadangan memuat email, hash kata sandi, dan seluruh transaksi. Server yang diretas tidak boleh dapat membuka cadangan lama. |
| Kunci dapat diganti | Penggantian kunci tidak boleh membatalkan laporan lama yang sah. |

## 9. Alternatif Tanda Tangan Laporan

| Kriteria | HMAC-SHA-256 | RSA-PSS 3072 | Ed25519 (dipilih) |
|---|---|---|---|
| Pemeriksa tidak dapat memalsukan | Tidak, kuncinya sama | Ya | Ya |
| Bukti asal untuk pihak luar | Tidak | Ya | Ya |
| Ukuran tanda tangan | 32 byte | 384 byte | 64 byte |
| Ukuran kunci publik | Tidak ada | 384 byte (modulus) | 32 byte |
| Risiko salah parameter | Rendah | Sedang: padding, salt, dan hash harus dipilih | Rendah: tanpa parameter |
| Tersedia di `node:crypto` | Ya | Ya | Ya |

**Keputusan:** Ed25519. HMAC gugur karena setiap pemeriksa juga dapat membuat laporan palsu. RSA-PSS memenuhi kebutuhan, tetapi ukurannya lebih besar dan parameternya lebih mudah salah, tanpa manfaat tambahan bagi KasVault.

## 10. Alternatif Enkripsi Cadangan

| Kriteria | AES-256-GCM dengan satu kunci di server | RSA-OAEP dan AES-GCM | X25519, HKDF, dan AES-256-GCM (dipilih) |
|---|---|---|---|
| Server yang diretas dapat membuka cadangan lama | Ya | Tidak | Tidak |
| Kunci data berbeda tiap cadangan | Harus diatur sendiri | Ya | Ya, dari kunci sementara |
| Perubahan berkas terdeteksi | Ya | Ya | Ya |
| Ukuran kunci | 32 byte | Minimal 3072 bit | 32 byte |

**Keputusan:** X25519, HKDF-SHA-256, dan AES-256-GCM. Komponen AES-256-GCM dari Tugas sebelumnya tetap menjadi acuan mekanisme AEAD.

## 11. Alternatif Penyimpanan Kunci

| Kriteria | Kunci langsung di `.env` | Berkas PKCS#8 terenkripsi di luar repositori (dipilih) | KMS awan |
|---|---|---|---|
| Risiko ikut ter-commit | Tinggi | Rendah | Sangat rendah |
| Kunci tetap terlindungi bila foldernya bocor | Tidak | Ya, selama `KUNCI_SANDI` tidak ikut bocor | Ya |
| Rotasi dengan beberapa kunci sekaligus | Sulit | Ya, lewat `daftar.json` | Ya |
| Biaya dan ketergantungan | Tidak ada | Tidak ada | Perlu akun dan internet |

**Keputusan:** berkas terenkripsi di luar repositori. KMS lebih kuat dan layak dipakai saat KasVault di-deploy untuk organisasi nyata.

## 12. Siklus Hidup Kunci

### Kunci tanda tangan laporan

| Tahap | Aturan | Cara |
|---|---|---|
| Pembuatan | Dibuat oleh `node:crypto`; ID kunci adalah 16 digit pertama SHA-256 kunci publik | `npx tsx scripts/kunci.ts rotasi` |
| Penyimpanan | Privat terenkripsi di `KUNCI_DIR`; di container dipasang hanya-baca. Di Vercel, kunci aktif yang tetap terenkripsi diisi lewat `KUNCI_BUNDEL` | Lihat `deploy/compose.yml` |
| Pemakaian | Hanya kunci berstatus **aktif** yang menandatangani | `kunciAktif()` |
| Rotasi | Setiap pergantian pengurus atau paling lama 12 bulan. Kunci lama menjadi **pensiun**; laporan lamanya tetap sah | `npx tsx scripts/kunci.ts rotasi` |
| Pencabutan | Bila kunci diduga bocor. Semua laporan dari kunci itu ditolak dan perlu diterbitkan ulang | `npx tsx scripts/kunci.ts cabut <kid>` |
| Pemusnahan | Berkas privat dihapus setelah kunci pensiun. Kunci publik disimpan untuk memeriksa laporan lama | `npx tsx scripts/kunci.ts musnahkan <kid>` |

Bukti menjalankan siklus ini ada di [bukti-siklus-kunci.txt](bukti-siklus-kunci.txt).

### Kunci cadangan

| Tahap | Aturan | Cara |
|---|---|---|
| Pembuatan | Pasangan X25519 dan sandi acak | `npx tsx deploy/kelola.ts siapkan` |
| Penyimpanan | Privat terenkripsi di luar repositori; tidak dipasang ke container mana pun | Folder `cadangan` |
| Rotasi | Setiap pergantian pengurus atau paling lama 12 bulan. Kunci lama masuk arsip | `npx tsx deploy/kelola.ts kunci-cadangan rotasi` |
| Bila bocor | Rotasi, buat cadangan baru, hapus cadangan lama, lalu musnahkan kuncinya. Salinan cadangan yang sudah dicuri tidak dapat dilindungi lagi | `rotasi`, lalu `musnahkan` |
| Pemusnahan | Setelah tidak ada cadangan yang masih diperlukan dari kunci itu | `npx tsx deploy/kelola.ts kunci-cadangan musnahkan <kid>` |

**Alternatif saat rotasi:**

| Kriteria | Enkripsi ulang semua cadangan lama | Arsipkan kunci privat lama (dipilih) |
|---|---|---|
| Cadangan lama tetap dapat dibuka | Ya | Ya |
| Semua cadangan harus tersedia saat rotasi | Ya, termasuk salinan di diska lain | Tidak |
| Risiko bila proses terhenti | Sebagian cadangan memakai kunci lama, sebagian baru | Kunci lama sudah diarsipkan sebelum diganti |
| Jumlah kunci yang dijaga | Satu | Bertambah sampai dimusnahkan |

Bukti: [bukti-kunci-cadangan.txt](bukti-kunci-cadangan.txt).

## 13. Batasan Kunci Publik

- Tanda tangan membuktikan laporan diterbitkan server KasVault, bukan bahwa angka yang dicatat bendahara benar.
- Server yang diretas saat berjalan dapat memakai kunci aktif untuk menandatangani laporan palsu. Tanggapannya adalah pencabutan kunci.
- Pencabutan menolak semua laporan dari kunci itu, termasuk yang terbit sebelum kebocoran, karena belum ada cap waktu dari pihak ketiga.
- Cadangan terenkripsi tidak membuktikan siapa pembuatnya. Siapa pun yang memegang kunci publik cadangan dapat membuat berkas yang lolos dekripsi, sehingga tempat penyimpanannya tetap harus dijaga.
- Penghapusan berkas kunci tidak menjamin data hilang dari SSD atau salinan sistem. Perlindungannya adalah enkripsi dengan `KUNCI_SANDI`.
- Data di PostgreSQL yang sedang dipakai aplikasi belum dienkripsi per kolom.
