# Laporan Keamanan Siber KasVault (Tugas 3)

Tanggal uji: 20 Desember 2026. Semua pengujian dilakukan di laptop sendiri, pada lingkungan `kasvault-aman` (Docker) dengan akun sintetis `contoh.test`.

| Bagian | Isi | Dokumen |
|---|---|---|
| A | Firewall, segmentasi, TLS, rahasia, data, cadangan, analisis risiko | Dokumen ini |
| B | Log terpusat, aturan deteksi, triase | [DETEKSI.md](DETEKSI.md) |
| B | Playbook tanggap insiden | [PLAYBOOK.md](PLAYBOOK.md) |
| B | Simulasi insiden | [SIMULASI.md](SIMULASI.md) |

## Arsitektur

```mermaid
flowchart LR
  K[Klien] -- "443 TLS 1.2/1.3<br/>80 dialihkan" --> G["Gerbang<br/>firewall nftables + Nginx"]
  G -- "3000, jaringan aplikasi" --> A[Aplikasi Next.js]
  A -- "5432, jaringan data" --> D[(PostgreSQL)]
  A -- HTTPS keluar --> I[Layanan kurs dan cuaca]
  G -. log .-> L[Log terpusat]
  A -. log .-> L
  D -. log .-> L
  L --> T[Deteksi] --> P[Peringatan]
```

| Jaringan | Isi | Akses internet |
|---|---|---|
| `tepi` | Gerbang | Ya, satu-satunya port yang dibuka adalah 80 dan 443 |
| `aplikasi` | Gerbang dan aplikasi | Tidak (`internal`) |
| `data` | Aplikasi dan PostgreSQL | Tidak (`internal`) |
| `catatan` | Server log | Tidak dipakai layanan lain |
| `internet` | Aplikasi, hanya untuk permintaan keluar | Ya, tanpa port yang dibuka |

Berkas: [compose.yml](../../deploy/compose.yml), [firewall.nft](../../deploy/alat/firewall.nft), [nginx.conf](../../deploy/nginx/nginx.conf).

## Firewall, segmentasi, dan TLS

| Pemeriksaan | Sebelum | Sesudah |
|---|---|---|
| Port yang terlihat klien | 3000 dan 5432 terbuka ([bukti](bukti/a-nmap-sebelum.txt)) | Hanya 80 dan 443 dari 65.535 port ([bukti](bukti/a-kendali-sesudah.txt)) |
| Akses langsung ke aplikasi dan PostgreSQL | Dapat dijangkau dari jaringan | `filtered`, nama layanannya pun tidak dikenal klien |
| Jalur ke aplikasi | HTTP tanpa enkripsi | HTTPS, HTTP dialihkan (301), HSTS terpasang |
| TLS 1.0 dan 1.1 | Tidak ada HTTPS | Ditolak (`alert protocol version`) |
| TLS 1.2 dan 1.3 | Tidak ada HTTPS | Diterima, semua cipher bernilai A pada `ssl-enum-ciphers` |
| Hak basis data aplikasi | Satu akun untuk semua keperluan | Peran `kasvault_app` tidak dapat menghapus tabel atau membaca `pg_authid` |
| Rahasia di riwayat Git | Belum pernah dipindai | Gitleaks: 45 commit, tidak ada temuan ([bukti](bukti/a-gitleaks.txt)) |

"Sebelum" adalah cara menjalankan KasVault untuk pengembangan: `npm run dev` dan container PostgreSQL dengan port terbuka. Cara itu masih ada di laptop, sehingga keduanya perlu dimatikan sebelum laptop dipindai saat demo.

Container juga dibatasi: sistem berkas hanya-baca, semua *capability* dilepas lalu diberikan seperlunya, dan `no-new-privileges`. Pengecualiannya PostgreSQL, yang tetap memerlukan sistem berkas tulis dan *capability* bawaan image.

## Klasifikasi dan perlindungan data

| Kelas | Contoh | Perlindungan |
|---|---|---|
| Rahasia | Kata sandi, token sesi, kunci privat, `BETTER_AUTH_SECRET`, sandi basis data | Kata sandi di-hash scrypt; rahasia berada di luar repositori; tidak pernah ditulis ke log |
| Terbatas | Email, keanggotaan Kas, transaksi, cadangan basis data | RBAC dan keanggotaan; TLS; jaringan `data` tertutup; email disamarkan di log; cadangan dienkripsi |
| Internal | Laporan Kas, log keamanan | Laporan hanya untuk anggota Kas dan ditandatangani; log hanya dapat dibaca dari server |
| Publik | Halaman Tentang, kunci publik, dokumentasi API | Integritas dijaga Git |

### Cadangan dan uji pemulihan

Cadangan dibuat dengan `pg_dump`, lalu dienkripsi dengan X25519 dan AES-256-GCM sebelum ditulis ke disk. Uji pemulihan memasukkan cadangan ke basis data sementara dan membandingkan jumlah baris serta sidik isi setiap tabel.

| Uji | Waktu | Lama | Hasil |
|---|---|---|---|
| Pemulihan ke basis data sementara | 20 Desember 2026 09:33:21 UTC (16:33:21 WIB) | 0,3 detik; 3,6 detik termasuk dekripsi dan perbandingan | 5 tabel identik ([bukti](bukti/a-uji-pulih.txt)) |
| Cadangan yang diubah satu bit | 20 Desember 2026 | - | Ditolak sebelum basis data disentuh |
| Pemulihan ke basis data yang dipakai | 20 Desember 2026 09:35 UTC | Lihat [SIMULASI.md](SIMULASI.md) | Berhasil |

Datanya kecil (34 baris), sehingga lamanya tidak mewakili basis data besar.

## Analisis sebelum dan sesudah

Skor awal berasal dari [risk-assessment.md](../../security/risk-assessment.md). Skor sisa adalah perkiraan berdasarkan kontrol yang sudah diuji, dengan skala yang sama (kemungkinan × dampak).

| Risiko | Awal | Sisa | Yang mengurangi | Yang tersisa dan alasannya |
|---|---:|---:|---|---|
| S-01 Pengambilalihan akun bendahara | 4×5 = 20 | 2×5 = 10 | Batas login per IP dan per akun; TLS; peringatan D1 dan D2; pencabutan sesi | Belum ada autentikasi dua faktor. Sandi lemah yang tertebak dalam lima percobaan tetap berhasil, seperti pada simulasi |
| T-01 Perubahan nominal tanpa izin | 4×5 = 20 | 2×4 = 8 | RBAC di server; perubahan tercatat; laporan bertanda tangan sebagai pembanding; cadangan teruji | Admin yang sah atau akunnya yang dicuri tetap dapat mengubah data. Dampak turun karena perubahan dapat diketahui dan dipulihkan |
| E-01 Anggota memperoleh hak bendahara | 4×5 = 20 | 1×5 = 5 | Peran hanya diubah lewat skrip server; matriks akses diuji otomatis; peran basis data dipisah | Kesalahan kode baru masih mungkin lolos bila tesnya tidak dijalankan |
| I-02 Kebocoran sandi atau rahasia | 3×5 = 15 | 2×5 = 10 | Riwayat Git bersih; rahasia di luar repositori; cadangan dan kunci terenkripsi | Semua rahasia masih berada di satu laptop. Siapa pun yang menguasai akun Windows dapat membacanya |
| E-02 Akses langsung ke fungsi administratif | 3×5 = 15 | 1×5 = 5 | Port 3000 dan 5432 tertutup; pemeriksaan izin di setiap endpoint; peringatan D3 | Penyerang masih dapat mencoba lewat 443, dan setiap percobaan ditolak serta dicatat |

Risiko baru karena lingkungan ini:

- **Gerbang menjadi satu titik kegagalan.** Bila Nginx mati, aplikasi tidak dapat diakses. Diterima karena KasVault melayani satu organisasi.
- **Sertifikat ditandatangani CA lokal.** Browser memberi peringatan sampai `ca.crt` dipercaya. Deployment nyata memerlukan domain dan sertifikat publik.
- **Log berada di komputer yang sama.** Penyerang yang menguasai komputer dapat menghapusnya.

## Menjalankan dan mendemonstrasikan

Persiapan satu kali. Build pertama memerlukan sekitar lima menit.

```powershell
$env:KASVAULT_RAHASIA = "$HOME\.kasvault-secrets\deploy"
npx tsx deploy/kelola.ts naik
docker compose -f deploy/compose.yml --profile uji up -d penyerang warga
npx tsx deploy/uji.ts siapkan
```

| Yang ditunjukkan | Perintah | Lama |
|---|---|---|
| Port, TLS, firewall, hak basis data | `npx tsx deploy/uji.ts kendali` | 1,5 menit |
| Lalu lintas wajar, tanpa peringatan | `npx tsx deploy/uji.ts wajar` | Beberapa detik |
| Empat serangan yang memicu peringatan | `npx tsx deploy/uji.ts serang` | 1,5 menit |
| Melihat peringatan | `docker logs -f kv-deteksi` | - |
| Cadangan dan uji pemulihan | `npx tsx deploy/kelola.ts cadangkan`, lalu `uji-pulih <berkas>` | Beberapa detik |
| Simulasi insiden | `npx tsx deploy/simulasi.ts` | 1 menit |

Beri jeda satu menit antara skenario serangan dan simulasi, karena pembatas login menahan alamat yang sama selama 60 detik. Peringatan yang sama dari sumber yang sama juga ditahan selama lima menit.

Memindai laptop, setelah `npm run dev` dan `pg-praktikum` dimatikan:

```powershell
docker run --rm --add-host laptop:host-gateway kasvault-alat nmap -Pn -sT -p 22,80,443,3000,5432,5514,8080 laptop
```

Memindai riwayat Git:

```powershell
docker run --rm -v "${PWD}:/repo:ro" zricethezav/gitleaks:latest git /repo --redact --no-banner --log-opts="--all"
```
