# Pengelolaan Secrets

Tidak ada nilai rahasia di repositori. `.env.example` hanya memuat nama variabel.

## Lokasi dan rotasi

Folder rahasia bawaan: `%USERPROFILE%\.kasvault-secrets\deploy`. Dibuat otomatis oleh `npx tsx deploy/kelola.ts siapkan` dengan nilai acak.

| Secret | Lokasi | Cara rotasi | Dampak |
|---|---|---|---|
| `BETTER_AUTH_SECRET` | `aplikasi.env` | Ganti dengan nilai acak baru, lalu `kelola.ts naik` | Semua pengguna harus masuk ulang |
| Sandi basis data aplikasi | `aplikasi.env` (`DATABASE_URL`), `basisdata.env` | `ALTER ROLE kasvault_app PASSWORD ...`, ubah kedua berkas, lalu `kelola.ts naik` | Aplikasi berhenti beberapa detik |
| Sandi pemilik basis data | `migrasi.env`, `basisdata.env` | `ALTER ROLE kasvault_owner PASSWORD ...`, ubah kedua berkas | Tidak ada bagi pengguna |
| Kunci tanda tangan laporan | `kunci/<kid>.pem`, sandi `KUNCI_SANDI` di `aplikasi.env` | `npx tsx scripts/kunci.ts rotasi` | Laporan lama tetap sah |
| Kunci privat cadangan | `cadangan/privat.pem`, sandi di `cadangan/sandi.txt` | `npx tsx deploy/kelola.ts kunci-cadangan rotasi` | Cadangan lama tetap terbuka dengan kunci arsip |
| Kunci TLS dan CA lokal | `tls/` | Buat ulang bila habis atau bocor; sertifikat server berlaku 90 hari | CA baru harus dipercaya ulang di browser |
| Sandi pengguna | Basis data, dalam bentuk hash | `npx tsx deploy/kelola.ts ganti-sandi <email>` | Semua sesi akun itu dicabut |

`scripts/kunci.ts` memakai `KUNCI_DIR` dan `KUNCI_SANDI` dari `.env`. Untuk lingkungan `deploy/`, isi keduanya dengan folder `kunci` dan sandi pada `aplikasi.env`.

Rotasi dilakukan setiap pergantian pengurus, dan segera bila ada dugaan kebocoran. Bila sebuah secret terlanjur masuk Git, **rotasi dulu**. Menghapusnya dari riwayat saja tidak cukup, karena salinannya mungkin sudah ada di tempat lain.

## Pemindaian riwayat Git

| | |
|---|---|
| Alat | Gitleaks |
| Tanggal | 20 Desember 2026 |
| Cakupan | Semua cabang dan tag (`--log-opts="--all"`) |
| Hasil | 46 commit berisi perubahan dipindai, tidak ada temuan |
| Laporan | [gitleaks.json](gitleaks.json), isinya `[]` karena tidak ada temuan |

```powershell
docker run --rm -v "${PWD}:/repo:ro" zricethezav/gitleaks:latest git /repo --redact --no-banner --log-opts="--all"
```

## Batasan

- Semua secret masih berada di satu laptop, termasuk kunci privat cadangan beserta sandinya. Pada pemakaian nyata keduanya harus dipindahkan ke media luring.
- Rotasi sandi basis data dan `BETTER_AUTH_SECRET` belum pernah dijalankan; yang sudah diuji adalah rotasi kunci tanda tangan, rotasi kunci cadangan, dan penggantian sandi pengguna.
- Gitleaks dijalankan manual. Belum ada pemeriksaan otomatis sebelum commit.
