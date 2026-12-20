# Klasifikasi Data KasVault

| Kelas | Bila bocor atau berubah |
|---|---|
| **Rahasia** | Akun atau seluruh sistem dapat dikuasai |
| **Terbatas** | Data pribadi atau keuangan anggota terungkap |
| **Internal** | Kerugian kecil, tetapi tidak untuk umum |
| **Publik** | Tidak merugikan bila dibaca; tetap tidak boleh diubah orang lain |

| Data | Tempat | Kelas | Perlindungan |
|---|---|---|---|
| Kata sandi pengguna | `Account.password` | Rahasia | Hash scrypt dari Better Auth; tidak pernah masuk log |
| Token sesi | `Session.token`, cookie | Rahasia | Cookie `HttpOnly` dan `Secure` pada HTTPS; dapat dicabut |
| Kunci privat tanda tangan | `KUNCI_DIR` | Rahasia | PKCS#8 terenkripsi, di luar repositori, dipasang hanya-baca |
| Kunci privat cadangan | `cadangan/privat.pem` | Rahasia | PKCS#8 terenkripsi, tidak pernah masuk container |
| Sandi basis data, `BETTER_AUTH_SECRET`, `KUNCI_SANDI` | `*.env` di folder rahasia | Rahasia | Di luar repositori, lihat [secrets.md](secrets.md) |
| Nama dan email pengguna | `User` | Terbatas | Daftar pengguna hanya untuk ADMIN; email disamarkan di log |
| Keanggotaan Kas | `KasAnggota` | Terbatas | Dikelola ADMIN |
| Kas dan transaksi | `Kas`, `Transaksi` | Terbatas | Hanya anggota Kas dan ADMIN; perubahan dicatat; jaringan `data` tertutup |
| Cadangan basis data | `cadangan/*.kvh` | Terbatas | X25519 dan AES-256-GCM, lihat [backup-restore.md](backup-restore.md) |
| Laporan Kas yang diunduh | Perangkat anggota | Terbatas | Ditandatangani Ed25519. Setelah diunduh, kerahasiaannya bergantung pada anggota |
| Log keamanan | Volume `log` | Internal | Tanpa kata sandi, token, dan email lengkap; hanya dapat dibaca dari server |
| Kode sumber, dokumentasi, kunci publik | GitHub, `/api/v1/kunci-publik` | Publik | Riwayat Git |

Semua data dikirim ke klien lewat TLS 1.2 atau 1.3.

## Batasan

- Isi tabel PostgreSQL tidak dienkripsi per kolom. Orang yang menguasai laptop dapat membacanya.
- Belum ada masa simpan dan penghapusan otomatis untuk log dan akun lama.
