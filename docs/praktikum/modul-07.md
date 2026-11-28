# Dokumen Teknis Modul 7 — Debugging dan Telaah Kode

**Nama:** Wisnu Bimantoro  
**NIM:** 105224045  
**Program Studi:** Ilmu Komputer — Universitas Pertamina  
**Repositori:** https://github.com/wsnubmntr/KasVault  
**Branch:** `praktikum/modul-07`

## 1. Lingkungan dan Konfigurasi Debugger

### 1.1 Lingkungan Pengembangan

Praktikum Modul 7 menggunakan proyek KasVault yang dikembangkan dengan Next.js, Prisma ORM, PostgreSQL, dan TypeScript. Proses debugging dilakukan menggunakan Visual Studio Code, Google Chrome, serta terminal PowerShell.

Berikut lingkungan pengembangan yang digunakan:

| Komponen | Versi / Keterangan |
|---|---|
| Sistem Operasi | Windows |
| Node.js | 26.9.0 |
| npm | 11.19.1 |
| Next.js | 16.4.3 |
| Prisma ORM | 7.10.1 |
| Prisma Client | 7.10.1 |
| PostgreSQL | 18 |
| TypeScript | 5.9.3 |
| Zod | 4.6.7 |
| Peramban | Google Chrome |
| Editor | Visual Studio Code |

Aplikasi KasVault menggunakan PostgreSQL sebagai basis data utama. Prisma ORM digunakan untuk mengelola operasi CRUD terhadap entitas `Kas` dan `Transaksi`.

### 1.2 Konfigurasi Debugger VS Code

Debugger VS Code digunakan untuk menelusuri proses eksekusi kode server Next.js. Konfigurasi disimpan dalam berkas `.vscode/launch.json`.

Isi konfigurasi yang digunakan:

```json
{
  "version": "0.2.0",
  "configurations": [
    {
      "name": "Next.js: debug server-side",
      "type": "node",
      "request": "launch",
      "program": "${workspaceFolder}/node_modules/next/dist/bin/next",
      "runtimeArgs": ["--inspect"],
      "skipFiles": ["<node_internals>/**"],
      "serverReadyAction": {
        "action": "debugWithChrome",
        "killOnServerStop": true,
        "pattern": "- Local:.+(https?://.+)",
        "uriFormat": "%s",
        "webRoot": "${workspaceFolder}"
      }
    }
  ]
}
```

Konfigurasi tersebut memungkinkan proses server Next.js dijalankan menggunakan Node.js Inspector sehingga kode server dapat diperiksa melalui debugger VS Code.

Pengujian dilakukan dengan memasang breakpoint pada Server Component `DaftarKas` di berkas `src/app/kas/page.tsx`.

Ketika breakpoint tercapai, beberapa fitur debugger digunakan:

- **Variables:** memeriksa nilai variabel lokal, termasuk status pengguna.
- **Call Stack:** melihat urutan pemanggilan fungsi yang sedang berjalan.
- **Debug Console:** memeriksa ekspresi dan nilai variabel ketika proses berhenti.
- **Continue (F5):** melanjutkan proses eksekusi sampai breakpoint berikutnya atau sampai proses selesai.

Hasil pengujian menunjukkan debugger berhasil menghentikan eksekusi pada fungsi `DaftarKas`. Variabel `isBendahara` juga berhasil diperiksa melalui panel Variables.

### 1.3 Konfigurasi Prisma Query Logging

Untuk membantu proses penelusuran kesalahan pada operasi basis data, Prisma Client dikonfigurasi agar menampilkan query, peringatan, dan kesalahan pada terminal.

Perubahan dilakukan pada `lib/prisma.ts` dengan menambahkan opsi logging:

```ts
new PrismaClient({
  adapter,
  log: ["query", "warn", "error"],
});
```

Fungsi masing-masing konfigurasi adalah:

| Jenis Log | Fungsi |
|---|---|
| `query` | Menampilkan query SQL yang dijalankan Prisma |
| `warn` | Menampilkan peringatan dari Prisma |
| `error` | Menampilkan informasi kesalahan Prisma |

Setelah konfigurasi diterapkan, pengujian dilakukan dengan membuka halaman KasVault yang mengambil data kas beserta jumlah transaksinya.

Hasilnya, terminal berhasil menampilkan query SQL yang dijalankan oleh Prisma. Dengan demikian, proses komunikasi antara aplikasi dan PostgreSQL dapat diamati melalui log.

### 1.4 Bukti Debugger dan Logging

Bukti dokumentasi yang berhasil disimpan berada pada folder:

`docs/praktikum/evidence/modul-07/`

| Bukti | Nama Berkas |
|---|---|
| Debugger server dan Prisma | `01-debugger-server-prisma.png` |
| Prisma query logging | `03-prisma-query-log.png` |

Bukti pengujian lain yang tersedia:

| Pengujian | Nama Berkas |
|---|---|
| Validasi saldo tidak valid | `04-validasi-saldo-invalid.png` |
| Validasi saldo valid | `05-validasi-saldo-valid.png` |
| Proteksi penghapusan kas | `06-proteksi-hapus-kas.png` |
| Verifikasi integritas database | `07-verifikasi-integritas-database.png` |
| Debug Prisma P2025 | `08-debug-prisma-p2025.png` |
| Reproduksi Prisma P2025 | `09-reproduksi-error-prisma-p2025.png` |
| Verifikasi P2025 melalui Server Action | `11-verifikasi-p2025-server-action.png` |

Pemeriksaan Variables, Call Stack, dan Debug Console juga dilakukan ketika debugger berhenti pada fungsi `DaftarKas`. Namun, tangkapan layar khusus untuk masing-masing panel tersebut tidak tersimpan.

## 2. Daftar Galat

Bagian ini mencatat pengujian fungsional dan penelusuran kesalahan pada aplikasi KasVault. Pengujian disesuaikan dengan entitas `Kas` dan `Transaksi` serta aturan bisnis yang digunakan.

| No. | Kasus Pengujian / Temuan | Gejala / Hasil | Lapisan | Status |
|---|---|---|---|---|
| 1 | Validasi saldo awal tidak valid | Input `abc123` ditolak oleh Zod | Server Action / Validasi | Berhasil diuji |
| 2 | Penghapusan kas yang masih memiliki transaksi | Penghapusan ditolak dan riwayat transaksi tetap tersimpan | Server Action / Database | Berhasil diuji |
| 3 | Prisma P2025 pada pembaruan Kas | Update menggunakan ID yang tidak ditemukan menghasilkan P2025 | Prisma / Database | Berhasil direproduksi |
| 4 | Penanganan P2025 pada `ubahKasAction` | Pesan khusus ditambahkan untuk kondisi record tidak ditemukan | Server Action | Perbaikan diterapkan |
| 5 | Prisma P2025 pada pembaruan Transaksi | Update menggunakan ID yang tidak ditemukan menghasilkan P2025 | Prisma / Database | Berhasil direproduksi |
| 6 | Penanganan P2025 pada `ubahTransaksiAction` | Aplikasi menampilkan pesan bahwa transaksi yang ingin diperbarui tidak ditemukan | Server Action | Berhasil diuji |
| 7 | Potensi benturan nomor bukti transaksi | Penggunaan `Date.now()` dapat menghasilkan nilai sama jika dibuat pada milidetik yang sama | Server Action / Identitas Data | Disimulasikan |
| 8 | Penggantian generator nomor bukti | `randomUUID()` menghasilkan nomor bukti berbeda pada pengujian | Server Action | Berhasil diuji |
| 9 | Kesalahan class Tailwind tombol hapus transaksi | Dua class `disabled:` sebelumnya tergabung tanpa spasi | Client Component / UI | Diperbaiki |

Pengujian validasi dan integritas database merupakan pengujian fungsional aplikasi. Hasilnya dicatat secara terpisah dari temuan kesalahan implementasi.
### 2.1 Validasi Saldo Awal Tidak Valid

Pengujian dilakukan pada formulir tambah kas dengan memasukkan data:

| Field | Nilai |
|---|---|
| Nama Kas | Kas Uji Validasi |
| Periode | 2026/2027 |
| Saldo Awal | `abc123` |

Hasil yang diharapkan adalah aplikasi menolak masukan saldo karena tidak sesuai dengan format angka bulat.

Hasil aktual menunjukkan pesan:

`Saldo awal harus berupa angka bulat.`

Aplikasi juga menampilkan pesan `Periksa kembali isian formulir.`

Untuk memastikan data tidak tersimpan, dilakukan pemeriksaan langsung menggunakan PostgreSQL:

```sql
SELECT id, nama, periode
FROM "Kas"
WHERE nama = 'Kas Uji Validasi';
```

Pada pemeriksaan pertama, hasil menunjukkan `0 rows`, sehingga data belum tersimpan akibat validasi gagal.

**Bukti:** `04-validasi-saldo-invalid.png`

### 2.2 Pengujian Integritas Relasi Kas dan Transaksi

KasVault menerapkan relasi satu-ke-banyak antara `Kas` dan `Transaksi`. Satu kas dapat memiliki beberapa transaksi, sedangkan setiap transaksi terhubung ke satu kas melalui atribut `kasId`.

Pada skema Prisma, relasi tersebut menggunakan:

```prisma
kas Kas @relation(
  fields: [kasId],
  references: [id],
  onDelete: Restrict
)
```

Aturan `onDelete: Restrict` dipilih untuk menjaga riwayat transaksi agar tidak ikut terhapus secara tidak sengaja ketika sebuah kas dihapus.

Pengujian dilakukan dengan mencoba menghapus kas yang masih memiliki dua transaksi.

Hasil aktual menunjukkan pesan:

`Kas tidak dapat dihapus karena masih memiliki transaksi.`

Untuk memverifikasi integritas data, dilakukan pemeriksaan menggunakan query PostgreSQL:

```sql
SELECT
  k.id,
  k.nama,
  COUNT(t.id) AS jumlah_transaksi
FROM "Kas" k
LEFT JOIN "Transaksi" t
  ON t."kasId" = k.id
GROUP BY k.id, k.nama
ORDER BY k.id;
```

Hasil pengujian menunjukkan bahwa kas `Kas Kelas Ilmu Komputer` masih memiliki dua transaksi dan tetap tersimpan di basis data.

Pengujian ini membuktikan bahwa aturan penghapusan kas telah mencegah penghapusan data induk yang masih memiliki data transaksi.

**Bukti:** `06-proteksi-hapus-kas.png` dan `07-verifikasi-integritas-database.png`

### 2.3 Reproduksi Galat Prisma P2025

Pengujian P2025 dilakukan untuk memahami kondisi ketika operasi Prisma membutuhkan record yang tidak ditemukan.

P2025 merupakan kode galat Prisma yang menunjukkan bahwa operasi gagal karena record yang dibutuhkan tidak ditemukan.

Untuk mereproduksi kondisi tersebut, dibuat endpoint pengujian sementara yang mencoba memperbarui data kas menggunakan ID `999999999`.

Potongan operasi yang diuji:

```ts
await prisma.kas.update({
  where: { id: 999999999 },
  data: { nama: "Kas Uji P2025" },
});
```

ID tersebut digunakan karena tidak terdapat record kas dengan ID tersebut.

Hasil pengujian menghasilkan:

```text
kode: P2025
```

Pesan kesalahan menunjukkan bahwa operasi update gagal karena record yang dibutuhkan tidak ditemukan.

Pengujian ini dilakukan sebagai reproduksi terkontrol untuk memahami perilaku Prisma, bukan karena telah ditemukan record Kas yang hilang pada penggunaan normal aplikasi.

Setelah pengujian berhasil, endpoint sementara dihapus agar tidak menjadi bagian dari aplikasi.

**Bukti:** `08-debug-prisma-p2025.png`

---

## 3. Catatan Penelusuran

### 3.1 Penelusuran Validasi Input Saldo Awal

**Langkah reproduksi:**

1. Jalankan aplikasi KasVault.
2. Masuk menggunakan akun Bendahara.
3. Buka halaman Kas.
4. Isi nama kas dengan `Kas Uji Validasi`.
5. Isi periode dengan `2026/2027`.
6. Isi saldo awal dengan `abc123`.
7. Tekan tombol Simpan Kas.
8. Amati pesan validasi.

**Hasil yang diharapkan:**

Aplikasi menolak saldo awal yang bukan angka bulat dan tidak menyimpan data ke PostgreSQL.

**Hasil aktual:**

Aplikasi menampilkan pesan `Saldo awal harus berupa angka bulat.` Pemeriksaan PostgreSQL pada pengujian pertama menunjukkan `0 rows`.

**Akar penyebab:**

Skema Zod pada `src/lib/skema.ts` memvalidasi format saldo sebelum operasi penyimpanan Prisma dijalankan.

**Keputusan:**

Tidak diperlukan perubahan kode karena validasi telah berjalan sesuai aturan yang diharapkan.

**Bukti:** `04-validasi-saldo-invalid.png`

### 3.2 Penelusuran Integritas Penghapusan Kas

**Langkah reproduksi:**

1. Jalankan aplikasi KasVault.
2. Masuk menggunakan akun Bendahara.
3. Buka halaman daftar kas.
4. Pilih kas yang masih memiliki transaksi.
5. Tekan tombol Hapus.
6. Amati pesan yang ditampilkan.
7. Periksa kembali data menggunakan query PostgreSQL.

**Hasil yang diharapkan:**

Kas yang masih memiliki transaksi tidak dapat dihapus.

**Hasil aktual:**

Aplikasi menampilkan pesan `Kas tidak dapat dihapus karena masih memiliki transaksi.` Data kas dan transaksi tetap tersimpan.

**Akar penyebab dan mekanisme perlindungan:**

Fungsi `hapusKasAction` memeriksa jumlah transaksi melalui relasi `_count.transaksi` sebelum menjalankan operasi penghapusan.

```ts
const kas = await prisma.kas.findUnique({
  where: { id },
  include: {
    _count: {
      select: {
        transaksi: true,
      },
    },
  },
});

if (kas._count.transaksi > 0) {
  return {
    pesan: "Kas tidak dapat dihapus karena masih memiliki transaksi.",
  };
}
```

Aturan `onDelete: Restrict` pada relasi Prisma juga menjadi perlindungan tambahan di tingkat database.

**Keputusan:**

Aturan penghapusan dipertahankan karena transaksi merupakan riwayat keuangan yang perlu dijaga.

**Bukti:** `06-proteksi-hapus-kas.png` dan `07-verifikasi-integritas-database.png`

### 3.3 Penelusuran Prisma P2025 pada Kas

**Langkah reproduksi:**

1. Jalankan PostgreSQL dan aplikasi Next.js.
2. Buat endpoint pengujian sementara pada lingkungan development.
3. Jalankan `prisma.kas.update()` menggunakan ID `999999999`.
4. Buka endpoint pengujian melalui peramban.
5. Periksa respons dan kode galat Prisma.
6. Hapus endpoint sementara setelah pengujian.

**Hasil yang diharapkan:**

Prisma menghasilkan P2025 karena record dengan ID yang digunakan tidak ditemukan.

**Hasil aktual:**

Pengujian menghasilkan kode `P2025`.

**Akar penyebab:**

Operasi `update()` membutuhkan record yang sesuai dengan kondisi `where`. ID `999999999` tidak ditemukan pada tabel Kas.

**Perbaikan:**

Penanganan khusus ditambahkan pada `ubahKasAction` di `src/app/kas/actions.ts`.

```ts
if (
  typeof error === "object" &&
  error !== null &&
  "code" in error &&
  error.code === "P2025"
) {
  return {
    pesan: "Kas yang ingin diperbarui tidak ditemukan.",
    nilai,
  };
}
```

**Hasil verifikasi:**

Penanganan P2025 telah ditambahkan. Pengujian reproduksi awal membuktikan perilaku Prisma ketika record tidak ditemukan.

**Bukti:** `08-debug-prisma-p2025.png` dan `09-reproduksi-error-prisma-p2025.png`

### 3.4 Penelusuran Prisma P2025 pada Transaksi

**Langkah reproduksi:**

1. Jalankan aplikasi KasVault.
2. Masuk menggunakan akun Bendahara.
3. Buka halaman Transaksi.
4. Gunakan halaman pengujian sementara untuk memanggil `ubahTransaksiAction`.
5. Kirim ID `2147483647` dengan data pembaruan yang valid.
6. Amati pesan yang ditampilkan.
7. Hapus halaman pengujian sementara setelah pengujian selesai.

**Hasil yang diharapkan:**

Aplikasi memberikan pesan khusus ketika transaksi yang akan diperbarui tidak ditemukan.

**Hasil aktual:**

Aplikasi menampilkan pesan:

`Transaksi yang ingin diperbarui tidak ditemukan.`

**Akar penyebab:**

Operasi `prisma.transaksi.update()` menghasilkan P2025 ketika record transaksi tidak ditemukan berdasarkan ID yang diberikan.

**Perbaikan:**

Pemeriksaan kode P2025 ditambahkan pada blok `catch` fungsi `ubahTransaksiAction` di `src/app/transaksi/actions.ts`.

```ts
if (
  typeof error === "object" &&
  error !== null &&
  "code" in error &&
  error.code === "P2025"
) {
  return {
    pesan: "Transaksi yang ingin diperbarui tidak ditemukan.",
  };
}
```

**Hasil verifikasi:**

Pengujian melalui halaman sementara berhasil menunjukkan bahwa Server Action mengembalikan pesan khusus untuk transaksi yang tidak ditemukan.

**Bukti:** `11-verifikasi-p2025-server-action.png`

### 3.5 Penelusuran Potensi Benturan Nomor Bukti Transaksi

**Temuan:**

Generator nomor bukti transaksi sebelumnya menggunakan:

```ts
nomorBukti: `TRX-${Date.now()}`
```

Penggunaan `Date.now()` berpotensi menghasilkan nilai yang sama apabila dua proses mendapatkan nilai waktu dalam milidetik yang sama.

**Simulasi reproduksi:**

Dua nomor bukti dibuat dengan menggunakan nilai waktu yang sama. Simulasi menghasilkan nomor bukti identik.

Pengujian ini merupakan simulasi benturan nilai, bukan pengujian dua permintaan transaksi secara bersamaan pada database.

**Akar penyebab:**

Nilai waktu dalam milidetik tidak menjamin keunikan apabila beberapa proses memperoleh nilai yang sama.

**Perbaikan:**

Generator diganti menggunakan `randomUUID()` dari modul `node:crypto`.

```ts
import { randomUUID } from "node:crypto";
```

Penggunaan pada pembuatan transaksi:

```ts
nomorBukti: `TRX-${randomUUID()}`
```

**Hasil verifikasi:**

Dua UUID yang dihasilkan pada pengujian memiliki nilai berbeda. Hasil ini memverifikasi bahwa generator menghasilkan nilai berbeda pada pengujian tersebut, bukan jaminan bahwa seluruh kemungkinan konflik database telah diuji.

**Bukti:** Pengujian telah dilakukan, tetapi tangkapan layar tidak tersimpan.

### 3.6 Perbaikan Class Tailwind Tombol Hapus Transaksi

**Temuan:**

Pada `src/app/transaksi/HapusTransaksiButton.tsx`, ditemukan dua class Tailwind yang sebelumnya tergabung tanpa spasi.

Sebelum perbaikan:

```tsx
disabled:cursor-not-alloweddisabled:opacity-50
```

**Akar penyebab:**

Kesalahan penulisan menyebabkan kedua utility class tidak terbaca sebagai class yang terpisah.

**Perbaikan:**

```tsx
disabled:cursor-not-allowed disabled:opacity-50
```

**Hasil verifikasi:**

Class sudah dipisahkan dengan spasi. Pemeriksaan TypeScript dan ESLint setelah perubahan selesai tanpa error. Pengujian visual khusus terhadap kondisi tombol disabled tidak dicatat sebagai pengujian yang telah dilakukan.

**Bukti:** Perubahan kode telah diperiksa, tetapi tangkapan layar sebelum dan sesudah tidak tersimpan.

## 4. Keputusan Teknis

### 4.1 Penggunaan Validasi Zod

KasVault menggunakan Zod untuk memvalidasi masukan sebelum data diproses oleh Prisma.

Pada formulir kas, validasi saldo awal memastikan nilai yang dimasukkan berupa angka bulat dan sesuai batas yang ditentukan.

Pendekatan ini dipilih karena data yang tidak sesuai dapat ditolak sebelum query penyimpanan dijalankan.

### 4.2 Aturan Penghapusan Kas yang Memiliki Transaksi

KasVault memilih aturan penolakan penghapusan kas apabila masih terdapat transaksi yang terhubung.

Keputusan ini menggunakan dua lapisan perlindungan:

1. Pemeriksaan `_count.transaksi` pada Server Action.
2. Constraint `onDelete: Restrict` pada relasi Prisma.

Aturan ini dipilih karena transaksi merupakan riwayat keuangan yang harus dipertahankan. Penghapusan kas yang masih memiliki transaksi dapat mengganggu integritas dan riwayat keuangan organisasi.

### 4.3 Penanganan Galat Prisma P2025

P2025 menunjukkan bahwa operasi Prisma membutuhkan record yang tidak ditemukan.

Penanganan khusus diterapkan pada `ubahKasAction` dan `ubahTransaksiAction`. Dengan demikian, kedua Server Action dapat memberikan pesan yang lebih mudah dipahami ketika record tidak ditemukan.

Kesalahan lain tetap diarahkan ke pesan kesalahan umum yang sesuai, bukan dianggap sebagai P2025.

### 4.4 Penggunaan Prisma Logging

Prisma logging diaktifkan menggunakan `query`, `warn`, dan `error`.

Konfigurasi tersebut membantu pengembang mengamati query SQL, peringatan, serta informasi kesalahan ketika aplikasi berjalan.

Logging digunakan untuk debugging dan tidak dimaksudkan untuk menampilkan detail internal database kepada pengguna aplikasi.

### 4.5 Penggunaan UUID untuk Nomor Bukti

Generator nomor bukti transaksi menggunakan `randomUUID()` dari modul `node:crypto`.

Keputusan ini diambil karena `Date.now()` hanya menghasilkan nilai berdasarkan waktu dalam milidetik sehingga berpotensi mengalami benturan nilai.

UUID memberikan nilai identitas yang jauh lebih unik untuk kebutuhan nomor bukti transaksi.

Database tetap menggunakan constraint unik gabungan pada `kasId` dan `nomorBukti` sebagai perlindungan integritas data.

### 4.6 Penanganan Error Boundary

Pada proyek KasVault, berkas `src/app/transaksi/error.tsx` tersedia sebagai Error Boundary untuk segmen transaksi.

Berkas tersebut merupakan Client Component yang digunakan untuk menangani kesalahan pada segmen halaman transaksi.

Kesalahan yang dapat ditangani secara khusus di Server Action, seperti P2025, dikembalikan sebagai pesan yang sesuai dengan konteks operasi. Kesalahan yang tidak ditangani secara lokal dapat diteruskan ke mekanisme Error Boundary Next.js.

Implementasi tambahan Error Boundary pada segmen lain tidak dicatat sebagai pekerjaan yang telah selesai.

## 5. Telaah Kode

Modul 7 mewajibkan kegiatan telaah Pull Request (PR) bersama pasangan praktikum.

Kegiatan tersebut meliputi pemberian komentar pada baris kode, minimal satu saran perubahan menggunakan suggestion, serta keputusan review yang disertai alasan teknis.

**Status pengerjaan: belum diselesaikan.**

Informasi yang perlu dilengkapi setelah kegiatan review dilakukan:

- Tautan PR Modul 7 milik sendiri.
- Tautan PR pasangan praktikum.
- Nama pasangan telaah.
- Minimal tiga komentar baris yang benar-benar diberikan.
- Minimal satu komentar menggunakan blok suggestion.
- Keputusan review berupa Approve atau Request Changes.
- Ringkasan komentar yang diterima dan tindak lanjutnya.
- Bukti PR telah digabungkan ke branch tujuan.

### Format pencatatan komentar review

| Baris | Kategori | Masalah | Perbaikan |
|---|---|---|---|
| Belum diisi | Validasi | Menunggu hasil review | Menunggu hasil review |
| Belum diisi | Keamanan | Menunggu hasil review | Menunggu hasil review |
| Belum diisi | Kualitas kode | Menunggu hasil review | Menunggu hasil review |

Bagian ini belum dapat dinyatakan selesai sebelum kegiatan review benar-benar dilakukan bersama pasangan praktikum.

## 6. Kendala dan Penyelesaian

Selama pelaksanaan praktikum, terdapat beberapa kendala teknis yang ditemukan.

### 6.1 PostgreSQL Tidak Dapat Dihubungi

Ketika aplikasi dijalankan, Prisma menghasilkan kesalahan koneksi `ECONNREFUSED`.

Setelah dilakukan pemeriksaan, container PostgreSQL Docker dalam keadaan berhenti.

**Penyelesaian:**

Container PostgreSQL dijalankan kembali menggunakan:

```powershell
docker start pg-praktikum
```

Kemudian koneksi diperiksa menggunakan:

```powershell
Test-NetConnection localhost -Port 5432
```

Hasil pemeriksaan menunjukkan `TcpTestSucceeded: True`. Setelah itu aplikasi dapat kembali mengakses database.

### 6.2 Kesalahan Import Prisma pada Pengujian P2025

Ketika pengujian Prisma dilakukan menggunakan `tsx`, muncul kesalahan karena modul `server-only` tidak dapat diimpor melalui jalur pengujian tersebut.

**Penyelesaian:**

Pengujian dipindahkan melalui Route Handler Next.js sementara sehingga Prisma dapat dijalankan melalui konteks server Next.js yang sesuai.

Setelah pengujian berhasil, endpoint sementara dihapus.

### 6.3 Kesalahan Jalur Import

Pada pembuatan Route Handler sementara, jalur relatif menuju `lib/prisma.ts` sempat tidak sesuai.

**Penyelesaian:**

Jalur import diperbaiki berdasarkan struktur direktori proyek. Setelah perbaikan, pemeriksaan TypeScript berhasil dijalankan tanpa error.

### 6.4 Kesalahan Penggantian Kode melalui PowerShell

Penggantian blok `catch` pertama kali gagal karena pola teks tidak cocok dengan isi file sebenarnya.

**Penyelesaian:**

Isi blok kode diperiksa terlebih dahulu, kemudian digunakan pencocokan regular expression agar penggantian hanya dilakukan pada blok `catch` milik `ubahKasAction`.

### 6.5 Error ESLint pada File Pengujian Sementara

ESLint menemukan penggunaan tipe `any` pada file pengujian sementara `scripts/test-prisma-p2025.ts`.

**Penyelesaian:**

Karena file tersebut hanya digunakan untuk percobaan awal dan sudah tidak diperlukan, file pengujian dihapus. Pemeriksaan ESLint dan TypeScript kemudian berhasil dijalankan tanpa error.

### 6.6 Hasil Validasi Akhir

Setelah perubahan dilakukan, pemeriksaan TypeScript, ESLint, dan pemeriksaan perbedaan whitespace berikut berhasil dijalankan:

```powershell
npx tsc --noEmit
```

```powershell
npm run lint
```

Kedua perintah selesai tanpa menampilkan error.

---

## 7. Catatan Pemanfaatan AI

AI digunakan sebagai alat bantu untuk memahami proses debugging, menyusun langkah pengujian, membantu pemeriksaan kode, dan menyusun dokumentasi.

Seluruh saran yang digunakan tetap diperiksa melalui kode sumber, terminal, aplikasi, dan database.

### 7.1 Bagian yang Dibantu AI

Aktivitas yang dibantu AI meliputi:

1. Penyusunan konfigurasi debugger VS Code melalui `.vscode/launch.json`.
2. Penambahan konfigurasi Prisma query logging.
3. Penyusunan langkah pengujian validasi input.
4. Penyusunan query PostgreSQL untuk memeriksa integritas relasi Kas dan Transaksi.
5. Penyusunan pengujian terkontrol untuk mereproduksi Prisma P2025.
6. Penambahan penanganan khusus P2025 pada `ubahKasAction` dan `ubahTransaksiAction`.
7. Evaluasi potensi benturan nomor bukti transaksi dan penggunaan UUID.
8. Pemeriksaan perubahan kode melalui ESLint dan TypeScript.
9. Penyusunan dokumentasi teknis praktikum.

### 7.2 Kesalahan dan Evaluasi Hasil Bantuan AI

Tidak seluruh saran dapat langsung diterapkan. Beberapa kendala yang ditemukan selama proses pengerjaan antara lain:

- Jalur import Prisma pada Route Handler sementara sempat tidak tepat.
- Penggantian blok kode menggunakan PowerShell tidak berhasil pada percobaan pertama karena pola teks tidak cocok.
- Pengujian langsung menggunakan `tsx` tidak dapat mengimpor modul `server-only`.
- File pengujian sementara mengandung penggunaan tipe `any` yang ditolak oleh ESLint.

Kesalahan tersebut diperiksa melalui keluaran terminal, struktur direktori, dan pemeriksaan kode sebelum dilakukan perbaikan.

### 7.3 Verifikasi Perubahan

Pemeriksaan akhir dilakukan menggunakan:

```powershell
npx tsc --noEmit
```

```powershell
npm run lint
```

Selain itu, hasil pengujian diperiksa melalui aplikasi KasVault, terminal Prisma, dan query PostgreSQL.

AI digunakan sebagai pendamping dalam proses pengerjaan. Keputusan perubahan kode dan pemeriksaan hasil tetap didasarkan pada hasil pengujian proyek.

Catatan penting: pengujian fungsional, simulasi benturan nomor bukti, dan reproduksi P2025 tidak otomatis membuktikan bahwa seluruh persyaratan minimal tiga galat dari kode usulan AI telah terpenuhi. Klasifikasi tersebut masih perlu dicocokkan dengan issue dan asal kode yang benar-benar digunakan.

## Kesimpulan

Praktikum Modul 7 memberikan pengalaman dalam menelusuri kesalahan pada aplikasi Next.js melalui debugger VS Code, Prisma query logging, serta pemeriksaan langsung terhadap PostgreSQL.

Pada proyek KasVault, validasi saldo awal berhasil menolak masukan yang tidak sesuai dan mekanisme penghapusan kas mampu mempertahankan integritas relasi dengan transaksi.

Galat Prisma P2025 berhasil direproduksi menggunakan ID yang tidak ditemukan. Penanganan khusus juga diterapkan pada `ubahKasAction` dan `ubahTransaksiAction`, kemudian diuji melalui jalur aplikasi untuk transaksi.

Selain itu, generator nomor bukti transaksi diperbaiki dari `Date.now()` menjadi `randomUUID()`, dan kesalahan penulisan class Tailwind pada tombol hapus transaksi telah diperbaiki.

Pemeriksaan TypeScript dan ESLint berhasil dijalankan tanpa error.

Namun, penyelesaian seluruh persyaratan Modul 7 masih memerlukan pencocokan minimal tiga galat yang benar-benar berasal dari kode usulan AI beserta issue dan bukti reproduksinya, serta pelaksanaan Pull Request dan telaah kode bersama pasangan praktikum.

Dengan demikian, dokumentasi ini mencatat hasil pekerjaan yang telah dilakukan sekaligus bagian yang masih perlu diselesaikan.

