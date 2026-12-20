# Aturan Firewall, Segmentasi, dan TLS

## Firewall

Firewall dipasang di container `gerbang`, satu-satunya pintu masuk KasVault. Aturannya ada di [firewall.nft](../deploy/alat/firewall.nft), dan semua yang tidak tercantum ditolak.

KasVault berjalan di Docker Desktop pada Windows, sedangkan `ufw` mengatur host Linux. Karena itu aturan ditulis langsung dengan nftables, yaitu mesin firewall Linux yang juga dipakai `ufw` versi baru. Padanannya:

| Aturan nftables | Padanan `ufw` | Alasan |
|---|---|---|
| `chain masuk ... policy drop` | `ufw default deny incoming` | Port baru tidak terbuka tanpa sengaja |
| `chain keluar ... policy drop` | `ufw default deny outgoing` | Gerbang yang diretas tidak bebas menghubungi alamat lain |
| `tcp dport { 80, 443 } accept` | `ufw allow 80,443/tcp` | HTTP hanya mengalihkan ke HTTPS |
| `ip saddr 172.30.10.0/24 tcp dport 3001 accept` | `ufw allow from 172.30.10.0/24 to any port 3001 proto tcp` | Jalur keluar khusus aplikasi |
| `ip daddr 172.30.10.0/24 tcp dport 3000 accept` (keluar) | `ufw allow out to 172.30.10.0/24 port 3000 proto tcp` | Nginx ke aplikasi |
| `tcp dport 443 accept` (keluar) | `ufw allow out 443/tcp` | Nginx ke layanan kurs dan cuaca |
| `ip saddr @blokir drop` | `ufw insert 1 deny from <ip>` | Penahanan saat insiden |

Melihat aturan yang aktif: `docker exec kv-gerbang nft list ruleset`.

## Segmentasi jaringan

| Container | Jaringan | Tersambung ke internet |
|---|---|---|
| `kv-gerbang` (dan Nginx) | `tepi`, `aplikasi` | Ya |
| `kv-aplikasi` | `aplikasi`, `data` | Tidak, keduanya `internal: true` |
| `kv-basisdata` | `data` | Tidak, `internal: true` |

Aplikasi memerlukan kurs dan cuaca dari internet. Permintaannya melewati port 3001 pada gerbang, yang hanya meneruskan ke `api.frankfurter.dev` dan `api.open-meteo.com` dengan pemeriksaan sertifikat. Alamat lain dijawab 403.

Berkas: [compose.yml](../deploy/compose.yml), [nginx.conf](../deploy/nginx/nginx.conf).

## Hasil

| Pemeriksaan | Sebelum | Sesudah |
|---|---|---|
| Port 3000 pada laptop | Terbuka | Tertutup |
| Port 5432 pada laptop | Terbuka | Tertutup |
| Port 80 dan 443 pada laptop | Tertutup | Terbuka, satu-satunya pintu masuk |
| Port gerbang dari jaringan klien (65.535 port) | - | Hanya 80 dan 443 |
| Aplikasi dan PostgreSQL diakses langsung | - | `filtered` |
| Aplikasi menghubungi alamat internet bebas | - | Gagal; hanya dua layanan yang diizinkan |
| TLS 1.0 dan 1.1 | Tidak ada HTTPS | Ditolak |
| TLS 1.2 dan 1.3 | Tidak ada HTTPS | Diterima |
| HSTS | Tidak ada | Aktif |

Bukti: [scan-before.txt](scan-before.txt), [scan-after.txt](scan-after.txt), [tls-check.txt](tls-check.txt).

## Batasan

- Port 5514 (penerima log) terbuka di `127.0.0.1`. Perangkat lain tidak dapat menjangkaunya, tetapi program di laptop yang sama dapat.
- `npm run dev` dan `pg-praktikum` tetap membuka 3000 dan 5432 bila dinyalakan. Keduanya hanya untuk pengembangan.
- Firewall Windows tidak diubah.
- HSTS berlaku satu hari (`max-age=86400`) karena sertifikatnya masih dari CA lokal.
