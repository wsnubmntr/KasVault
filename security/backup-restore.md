# Cadangan dan Pemulihan

## Kebijakan

| | |
|---|---|
| Isi | Seluruh basis data `kasvault` (`pg_dump` format khusus) |
| Perlindungan | Dienkripsi dengan X25519 dan AES-256-GCM sebelum ditulis ke disk |
| Jadwal | Setiap hari pukul 21.00, dan sebelum perubahan besar |
| Lokasi utama | `%USERPROFILE%\.kasvault-secrets\deploy\cadangan` |
| Lokasi salinan | Folder pada `KASVAULT_SALINAN`, sebaiknya di diska lain atau folder tersinkron. Aman karena berkasnya terenkripsi |
| Masa simpan | 14 cadangan harian terakhir, dihapus manual |
| Target | RPO 24 jam, RTO 30 menit |
| Uji pemulihan | Sebulan sekali dan setelah perubahan skema |

## Memasang jadwal

Jadwal memakai Task Scheduler Windows dan **belum dipasang** di laptop pengembangan. Docker Desktop harus menyala pada jam itu. Jalankan dari folder proyek:

```powershell
[Environment]::SetEnvironmentVariable("KASVAULT_SALINAN", "D:\cadangan-kasvault", "User")
$aksi = New-ScheduledTaskAction -Execute (Get-Command npx.cmd).Source -Argument "tsx deploy/kelola.ts cadangkan" -WorkingDirectory $PWD.Path
Register-ScheduledTask -TaskName "KasVault cadangan" -Action $aksi -Trigger (New-ScheduledTaskTrigger -Daily -At 21:00)
```

## Uji pemulihan

Cadangan dimasukkan ke basis data sementara, lalu jumlah baris dan sidik isi setiap tabel dibandingkan dengan basis data asal.

```powershell
npx tsx deploy/kelola.ts cadangkan
npx tsx deploy/kelola.ts uji-pulih <berkas.kvh>
```

| Waktu (WIB) | Sumber | Lama pemulihan | Hasil |
|---|---|---|---|
| 20 Desember 2026, 16:33:21 | Lokasi utama | 0,3 detik | 5 tabel identik ([bukti](../docs/siber/bukti/a-uji-pulih.txt)) |
| 20 Desember 2026, 17:31:40 | **Lokasi salinan** | 0,4 detik | 5 tabel identik ([bukti](../docs/siber/bukti/a-uji-pulih-salinan.txt)) |
| 20 Desember 2026 | Berkas yang diubah satu bit | - | Ditolak sebelum basis data disentuh |

Pemulihan ke basis data yang sedang dipakai diuji pada [simulasi insiden](../docs/siber/SIMULASI.md).

## Batasan

- Data uji hanya 34 baris, sehingga lama pemulihannya tidak mewakili basis data besar.
- Pada uji ini lokasi salinan masih berada di diska yang sama.
- Cadangan tidak membuktikan siapa pembuatnya, sehingga folder penyimpanannya tetap harus dijaga.
