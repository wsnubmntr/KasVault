# Laporan Keamanan Siber KasVault (Tugas 3)

Tanggal uji: 20 Desember 2026. Semua pengujian dilakukan di laptop sendiri, pada lingkungan `kasvault-aman` (Docker) dengan akun sintetis `contoh.test`.

| Bagian | Isi | Dokumen |
|---|---|---|
| A | Firewall, segmentasi, TLS | [firewall-rules.md](../../security/firewall-rules.md) |
| A | Rahasia | [secrets.md](../../security/secrets.md) |
| A | Klasifikasi data | [data-classification.md](../../security/data-classification.md) |
| A | Cadangan dan uji pemulihan | [backup-restore.md](../../security/backup-restore.md) |
| A | Analisis risiko, cara demo | Dokumen ini |
| B | Log terpusat, aturan deteksi, triase | [alerts-analysis.md](../../security/alerts-analysis.md) |
| B | Playbook tanggap insiden | [PLAYBOOK.md](PLAYBOOK.md) |
| B | Simulasi insiden | [SIMULASI.md](SIMULASI.md) |

## Arsitektur

```mermaid
flowchart LR
  K[Klien] -- "443 TLS 1.2/1.3<br/>80 dialihkan" --> G["Gerbang<br/>firewall nftables + Nginx"]
  G -- "3000, jaringan aplikasi" --> A[Aplikasi Next.js]
  A -- "5432, jaringan data" --> D[(PostgreSQL)]
  A -- "3001, hanya dua layanan" --> G
  G -- HTTPS keluar --> I[Layanan kurs dan cuaca]
  G -. log .-> L[Log terpusat]
  A -. log .-> L
  D -. log .-> L
  L --> T[Deteksi] --> P[Peringatan]
```

Hanya gerbang yang tersambung ke internet. Aplikasi dan PostgreSQL berada di jaringan `internal`.

## Ringkasan hasil uji

| Pemeriksaan | Sebelum | Sesudah | Bukti |
|---|---|---|---|
| Port laptop | 3000 dan 5432 terbuka | Keduanya tertutup, hanya 80 dan 443 untuk KasVault | [sebelum](../../security/scan-before.txt), [sesudah](../../security/scan-after.txt) |
| Jalur ke aplikasi | HTTP tanpa enkripsi | TLS 1.2 atau 1.3, HSTS aktif | [tls-check.txt](../../security/tls-check.txt) |
| Hak basis data aplikasi | Satu akun untuk semua keperluan | Tidak dapat menghapus tabel atau membaca `pg_authid` | [kendali](bukti/a-kendali-sesudah.txt) |
| Rahasia di riwayat Git | Belum pernah dipindai | Tidak ada temuan | [gitleaks.json](../../security/gitleaks.json) |
| Pemulihan cadangan | Belum pernah diuji | Berhasil, 5 tabel identik | [uji pulih](bukti/a-uji-pulih.txt) |

"Sebelum" adalah cara menjalankan KasVault untuk pengembangan: `npm run dev` dan container PostgreSQL dengan port terbuka. Keduanya perlu dimatikan sebelum laptop dipindai saat demo.

Container juga dibatasi: sistem berkas hanya-baca, semua *capability* dilepas lalu diberikan seperlunya, dan `no-new-privileges`. Pengecualiannya PostgreSQL, yang tetap memerlukan sistem berkas tulis dan *capability* bawaan image.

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
npx tsx security/detection/uji.ts siapkan
```

| Yang ditunjukkan | Perintah | Lama |
|---|---|---|
| Port, TLS, firewall, hak basis data | `npx tsx security/detection/uji.ts kendali` | 1,5 menit |
| Lalu lintas wajar, tanpa peringatan | `npx tsx security/detection/uji.ts wajar` | Beberapa detik |
| Empat serangan yang memicu peringatan | `npx tsx security/detection/uji.ts serang` | 1,5 menit |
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
