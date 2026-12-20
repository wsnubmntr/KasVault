# Keamanan KasVault

Dokumen ini menjelaskan autentikasi dan otorisasi sejak Modul 10. Sumber kebenaran matriks adalah [`src/lib/otorisasi.ts`](../src/lib/otorisasi.ts); tabel di bawah adalah salinannya.

## Identitas dan sesi

- Better Auth 1.7.30, metode email dan kata sandi, sesi disimpan di tabel `Session`.
- Identitas di server hanya diambil dari `ambilSesi()` pada [`src/lib/dal.ts`](../src/lib/dal.ts). ID pengguna dan peran tidak pernah dibaca dari formulir, body, atau query.
- Pendaftaran selalu menghasilkan peran PENGGUNA. ADMIN hanya dibuat dengan skrip server: `npx tsx prisma/jadikan-admin.ts <email>`.

## Matriks akses

| Izin | Tamu | PENGGUNA | ADMIN |
|---|---|---|---|
| `kas:lihat` (Kas yang diikuti) | Tidak (401) | Ya | Ya |
| `kas:kelola-semua` (Kas yang tidak diikuti) | Tidak (401) | Tidak (404) | Ya |
| `kas:buat` | Tidak (401) | Tidak (403) | Ya |
| `kas:ubah` | Tidak (401) | Tidak (403) | Ya |
| `kas:hapus` | Tidak (401) | Tidak (403) | Ya |
| `kas:kelola-anggota` | Tidak (pesan masuk) | Tidak (pesan ditolak) | Ya |
| `transaksi:lihat` (Kas yang diikuti) | Tidak (401) | Ya | Ya |
| `transaksi:buat` (Kas yang diikuti) | Tidak (pesan masuk) | Ya | Ya |
| `transaksi:ubah` | Tidak (pesan masuk) | Tidak (pesan ditolak) | Ya |
| `transaksi:hapus` | Tidak (pesan masuk) | Tidak (pesan ditolak) | Ya |
| `tujuan:buat` (simulasi, hanya tampilan) | Dialihkan ke `/masuk` | Tidak | Ya |
| `pengguna:lihat` | Tidak (401) | Tidak (403) | Ya |

Izin atau peran yang tidak tercantum selalu ditolak (*deny by default*).

Server Action tidak mengembalikan kode status HTTP, sehingga penolakannya berupa pesan: "Silakan masuk terlebih dahulu.", "Akses ditolak.", atau "Kas tidak ditemukan.".

## Kepemilikan objek

Kas adalah milik bersama, sehingga kepemilikan dinyatakan lewat tabel `KasAnggota`, bukan kolom `pemilikId`. Fungsi `cakupanKas()` dan `cakupanTransaksi()` menghasilkan syarat keanggotaan yang digabungkan ke `where` setiap kueri Kas dan Transaksi. Bagi ADMIN cakupannya kosong.

Objek di luar cakupan dijawab 404, sama seperti objek yang tidak ada, agar keberadaan ID tidak terkonfirmasi.

## Kode status

- 400/422: masukan tidak valid.
- 401: belum masuk atau sesi tidak sah.
- 403: pengguna dikenali, tetapi perannya tidak berwenang.
- 404: objek tidak ada atau di luar cakupan pengguna.

## Batasan yang diketahui

- `src/proxy.ts` hanya pengalihan optimistik; cookie palsu dapat melewatinya dan ditolak oleh DAL.
- Email tidak diverifikasi saat pendaftaran.
- Pesan gagal pada pendaftaran tetap dapat mengisyaratkan bahwa suatu email sudah terdaftar.
- Pembatasan percobaan login belum diuji.
- Belum ada halaman untuk mengubah peran; perubahan peran dilakukan lewat skrip dan berlaku pada permintaan berikutnya karena cache cookie sesi dimatikan.
- Data Tujuan Keuangan masih simulasi di sisi klien.
