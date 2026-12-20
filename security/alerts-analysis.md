# Analisis Peringatan: Log Terpusat, Deteksi, dan Triase

## Log terpusat

Nginx, aplikasi, dan PostgreSQL mengirim log ke satu server rsyslog. Semua baris disimpan sebagai JSON di satu berkas dengan dua waktu UTC: saat dikirim layanan dan saat diterima server log.

- **Yang dicatat:** setiap permintaan (IP, metode, alamat, status), login berhasil, gagal, dan dibatasi, akses ditolak, perubahan data beserta pelakunya, dan penerbitan laporan.
- **Yang tidak dicatat:** kata sandi, cookie, token, isi formulir, dan email lengkap.
- **Alamat IP:** Nginx menimpa `X-Forwarded-For`, sehingga klien tidak dapat memalsukan alamatnya.

**Sinkronisasi waktu.** Semua container memakai jam mesin Docker yang sama. Selisih jam komputer dengan `time.windows.com` 0,03 detik, dan jam container sesuai dengan jam komputer ([bukti](../docs/siber/bukti/b-waktu.txt)).

## Aturan

Kode: [aturan.mjs](detection/aturan.mjs). Skrip simulasinya: [uji.ts](detection/uji.ts). Log dibaca setiap detik.

| Aturan | Memicu bila | Tingkat | Risiko |
|---|---|---|---|
| D1 Tebak sandi | 5 login gagal dalam 1 menit dari IP dan akun yang sama | Sedang | S-01 |
| D2 Ambil alih akun | Login berhasil setelah minimal 4 kegagalan dalam 5 menit | Tinggi | S-01, T-01 |
| D3 Enumerasi objek | Satu pengguna ditolak pada 5 objek berbeda dalam 1 menit | Tinggi | E-02 |
| D4 Payload injeksi | Pola SQL injection, XSS, atau path traversal pada alamat | Sedang | E-02 |

## Skenario yang memicu peringatan

Perintah: `npx tsx security/detection/uji.ts serang`. Penyerang memakai container terpisah (172.19.0.4).

| Skenario | Respons aplikasi | Peringatan | Jeda deteksi |
|---|---|---|---|
| S1: menebak sandi Budi enam kali | 401 lima kali, lalu 429 | D1 | 0,4 detik |
| S2: sandi Ani tertebak setelah empat kegagalan | 401 empat kali, lalu 200 | D2 | 0,4 detik |
| S3: akun Ani membuka enam Kas milik orang lain | 404 enam kali | D3 | 0,9 detik |
| S4: tiga payload SQL injection dan XSS | 200, diperlakukan sebagai teks pencarian | D4 | 0,8 detik |

Bukti: [skenario](../docs/siber/bukti/b-skenario.txt), [peringatan](../docs/siber/bukti/b-peringatan.jsonl), [cuplikan log](../docs/siber/bukti/b-log-contoh.jsonl).

## Triase dan penyetelan

Lalu lintas wajar (`npx tsx security/detection/uji.ts wajar`) dijalankan dari alamat lain (172.19.0.3), lalu seluruh log diperiksa dengan aturan awal (v1).

| # | Peringatan v1 | Bukti pada log | Keputusan |
|---|---|---|---|
| 1 | D1 dari .3 | Tiga kegagalan, lalu bendahara masuk dan bekerja seperti biasa dari alamat yang sama | **False positive**: salah ketik |
| 2 | D2 dari .3 | Kejadian yang sama dengan nomor 1 | **False positive** |
| 3 | D4 dari .3 | Alamatnya `?nama=Union Mahasiswa`, kata biasa tanpa sintaks SQL | **False positive** |
| 4 | D1 dari .4, akun Budi | Enam kegagalan dalam beberapa detik, tidak pernah berhasil | True positive (S1) |
| 5 | D1 dari .4, akun Ani | Empat kegagalan beruntun dari alamat yang juga menyerang Budi | True positive (S2) |
| 6 | D2 dari .4, akun Ani | Berhasil setelah nomor 5, dari alamat yang sama | True positive (S2) |
| 7 | D3, akun Ani | 404 pada lima Kas berbeda dalam satu detik | True positive (S3) |
| 8 | D4 dari .4 | Alamatnya memuat `' OR '1'='1` | True positive (S4) |

Penyetelan ke v2:

| Aturan | Perubahan | Alasan |
|---|---|---|
| D1 | Ambang 3 menjadi 5 | Sama dengan batas login aplikasi; salah ketik sampai empat kali masih wajar |
| D2 | Minimal 2 menjadi 4 kegagalan | Salah ketik tiga kali lalu berhasil adalah perilaku umum |
| D4 | Kata tunggal seperti `union` diganti pola bersintaks, misalnya `union select` atau `' or '` | Nama organisasi dapat memuat kata itu |

Hasil pada log yang sama ([bukti](../docs/siber/bukti/b-triase.txt)):

| | True positive | False positive | Ketepatan | Serangan yang terdeteksi |
|---|---:|---:|---:|---|
| v1 | 5 | 3 | 63% | 4 dari 4 |
| v2 | 4 | 0 | 100% | 4 dari 4 |

Peringatan nomor 5 tidak muncul di v2 karena S2 hanya empat kegagalan, tetapi serangan itu tetap tertangkap D2. Angka ini berasal dari log uji yang kecil, sehingga ketepatan pada pemakaian nyata belum diketahui.

## Batasan

- Penyerang yang menebak perlahan, misalnya empat kali per lima menit, tidak memicu D1.
- Penyerang yang berhasil dalam tiga percobaan atau kurang tidak memicu D2.
- D4 hanya memeriksa alamat, bukan isi permintaan.
- Email disamarkan, sehingga dua akun dengan huruf awal dan domain yang sama dapat terhitung bersama pada satu IP.
- Peringatan ditulis ke berkas dan `docker logs kv-deteksi`; belum dikirim ke ponsel atau email.
- Bila aplikasi dibuka dari laptop sendiri, alamat yang tercatat adalah alamat jaringan Docker.
