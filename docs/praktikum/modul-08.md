# DOKUMEN TEKNIS MODUL 8
# REST API DAN OPENAPI — KASVAULT

**Nama:** Wisnu Bimantoro
**NIM:** 105224045
**Program Studi:** Ilmu Komputer
**Universitas:** Universitas Pertamina
**Mata Kuliah:** Praktikum Pengembangan Aplikasi Web
**Modul:** 8 — REST API dan OpenAPI
**Proyek:** KasVault
**Branch:** `praktikum/modul-08`
**Tanggal Dokumentasi:** 29 November 2026

---

## 1. TUJUAN PRAKTIKUM

Praktikum Modul 8 bertujuan untuk mengimplementasikan REST API pada aplikasi KasVault menggunakan Next.js App Router, Prisma ORM, PostgreSQL, dan Zod sebagai validasi data.

API yang dikembangkan berfokus pada pengelolaan data Kas dan transaksi yang berhubungan dengan Kas. Implementasi mencakup operasi pengambilan data, penambahan data, perubahan data, penghapusan data, serta pengambilan transaksi berdasarkan ID Kas.

Selain implementasi endpoint, praktikum ini juga mencakup penanganan kesalahan menggunakan format Problem Details, validasi input, pagination, filtering, dokumentasi API menggunakan OpenAPI 3.1.0, serta pengujian melalui HTTP lokal dan Bruno.

Nominal bertipe Decimal dikirim dalam respons JSON sebagai string untuk menjaga ketepatan nilai dan menghindari kehilangan presisi akibat konversi floating-point.

API Modul 8 pada cakupan praktikum ini belum menerapkan autentikasi API, sesuai ketentuan modul.

## 2. LINGKUNGAN DAN CAKUPAN IMPLEMENTASI

### 2.1 Teknologi yang Digunakan

| Teknologi | Kegunaan |
|---|---|
| Next.js App Router | Implementasi route handler REST API |
| TypeScript | Bahasa pemrograman |
| Prisma ORM | Pengelolaan akses database |
| PostgreSQL | Database aplikasi |
| Zod 4 | Validasi input dan query |
| OpenAPI 3.1.0 | Dokumentasi kontrak API |
| Redocly CLI | Validasi dokumentasi OpenAPI |
| Bruno Desktop 4.4.0 | Pengujian endpoint API |
| PowerShell dan curl.exe | Pengujian HTTP lokal |

### 2.2 Struktur Implementasi

Implementasi API berada pada direktori berikut:

```text
src/
├── app/
│   └── api/
│       └── v1/
│           └── kas/
│               ├── route.ts
│               └── [id]/
│                   ├── route.ts
│                   └── transaksi/
│                       └── route.ts
└── lib/
    ├── api/
    │   └── problem.ts
    └── skema.ts

docs/
├── api/
│   ├── openapi.yaml
│   └── bruno/
│       ├── opencollection.yml
│       ├── environments/
│       └── Kas/
└── praktikum/
    └── modul-08.md
```

Dokumentasi kontrak API disimpan pada `docs/api/openapi.yaml`, sedangkan collection dan konfigurasi pengujian Bruno disimpan pada `docs/api/bruno/`.

### 2.3 Enam Operasi REST API

Implementasi terdiri dari enam operasi utama sebagai berikut.

| No. | Metode dan Endpoint | Fungsi |
|---:|---|---|
| 1 | `GET /api/v1/kas` | Mengambil daftar Kas dengan pagination dan filter nama serta periode. |
| 2 | `POST /api/v1/kas` | Membuat data Kas baru. |
| 3 | `GET /api/v1/kas/{id}` | Mengambil detail Kas berdasarkan ID. |
| 4 | `PATCH /api/v1/kas/{id}` | Memperbarui sebagian atau beberapa field data Kas. |
| 5 | `DELETE /api/v1/kas/{id}` | Menghapus data Kas jika tidak memiliki transaksi terkait. |
| 6 | `GET /api/v1/kas/{id}/transaksi` | Mengambil daftar transaksi berdasarkan ID Kas. |

### 2.4 Validasi dan Penanganan Error

Validasi input menggunakan Zod 4 untuk memastikan data yang diterima sesuai dengan aturan aplikasi.

Penanganan kesalahan menggunakan format Problem Details dengan media type:

```text
application/problem+json
```

Format tersebut digunakan untuk memberikan informasi kesalahan yang lebih terstruktur, seperti status HTTP, judul kesalahan, detail, dan informasi validasi.

Aturan status HTTP yang diterapkan:

| Kondisi | Status HTTP |
|---|---:|
| Permintaan berhasil | 200 OK |
| Data berhasil dibuat | 201 Created |
| Penghapusan berhasil tanpa response body | 204 No Content |
| Format ID atau query tidak valid | 400 Bad Request |
| Data tidak ditemukan | 404 Not Found |
| Konflik data atau relasi | 409 Conflict |
| JSON valid tetapi gagal validasi schema | 422 Unprocessable Content |

JSON yang malformed menghasilkan `400 Bad Request`, sedangkan JSON yang valid tetapi tidak memenuhi aturan Zod menghasilkan `422 Unprocessable Content`.

### 2.5 Pagination dan Filtering

Pengaturan pagination pada endpoint daftar Kas dan transaksi:

- `halaman` menggunakan nomor halaman mulai dari 1.
- Nilai default `halaman` adalah 1.
- `batas` menentukan jumlah data per halaman.
- Nilai default `batas` adalah 10.
- Nilai maksimum `batas` adalah 50.

Endpoint daftar Kas juga menyediakan filtering berdasarkan:

- `nama`: pencarian berdasarkan nama Kas.
- `periode`: pencarian berdasarkan periode Kas.

Pencarian dilakukan menggunakan pencocokan substring yang tidak membedakan huruf besar dan kecil.

Respons daftar menggunakan struktur `data` dan `meta`, yang berisi informasi halaman, batas data, dan jumlah total data.

---

## 3. PENGUJIAN API

Pengujian dilakukan melalui dua pendekatan, yaitu pengujian HTTP lokal menggunakan PowerShell dan pengujian menggunakan Bruno Desktop.

Kedua pendekatan dicatat secara terpisah karena memiliki alat dan konfigurasi pengujian yang berbeda.

### 3.1 Pengujian HTTP Lokal Menggunakan PowerShell

Sebanyak 20 kasus utama diuji secara langsung melalui HTTP lokal menggunakan PowerShell.

Hasil pengujian:

| No. | Endpoint | Skenario Pengujian | Hasil Diharapkan | Hasil Aktual |
|---:|---|---|---:|---:|
| 1 | `GET /api/v1/kas` | Mengambil seluruh daftar Kas | 200 | 200 |
| 2 | `GET /api/v1/kas` | Menggunakan pagination | 200 | Berhasil |
| 3 | `GET /api/v1/kas` | Filter berdasarkan nama | 200 | Berhasil |
| 4 | `GET /api/v1/kas?batas=51` | Batas pagination melebihi maksimum | 400 | 400 |
| 5 | `GET /api/v1/kas/1` | Mengambil detail Kas ID 1 | 200 | Berhasil |
| 6 | `GET /api/v1/kas/abc` | Menggunakan ID bukan bilangan | 400 | 400 |
| 7 | `GET /api/v1/kas/99999` | Mengambil Kas yang tidak ditemukan | 404 | 404 |
| 8 | `PATCH /api/v1/kas/1` | Mengirim body kosong `{}` | 422 | 422 |
| 9 | `GET /api/v1/kas/1/transaksi` | Mengambil transaksi terkait Kas | 200 | Berhasil |
| 10 | `GET /api/v1/kas/1/transaksi` | Menggunakan pagination transaksi | 200 | Berhasil |
| 11 | `GET /api/v1/kas/abc/transaksi` | ID Kas bukan bilangan | 400 | 400 |
| 12 | `GET /api/v1/kas/99999/transaksi` | Kas tidak ditemukan | 404 | 404 |
| 13 | `POST /api/v1/kas` | Membuat Kas dummy dengan data valid | 201 | 201 |
| 14 | `POST /api/v1/kas` | Mengirim nama Kas kosong | 422 | 422 |
| 15 | `PATCH /api/v1/kas/7` | Mengubah periode menjadi 2027/2028 | 200 | 200 |
| 16 | `POST /api/v1/kas` | Mengirim JSON malformed | 400 | 400 |
| 17 | `POST /api/v1/kas` | Membuat Kas dengan nama duplikat | 409 | 409 |
| 18 | `DELETE /api/v1/kas/7` | Menghapus Kas dummy | 204 | 204 |
| 19 | `GET /api/v1/kas/7` | Memeriksa Kas setelah dihapus | 404 | 404 |
| 20 | `DELETE /api/v1/kas/1` | Menghapus Kas yang masih memiliki transaksi | 409 | 409 |

Seluruh 20 kasus utama mendapatkan hasil sesuai dengan status yang diharapkan.

**Hasil pengujian HTTP lokal: 20 dari 20 kasus lulus (100%).**

Satu pengujian tambahan juga dilakukan di luar 20 kasus utama:

| Endpoint | Skenario | Hasil |
|---|---|---:|
| `PATCH /api/v1/kas/5` | Memperbarui Kas yang tidak ditemukan | 404 |

Pengujian tambahan tersebut juga menghasilkan respons sesuai harapan.

### 3.2 Pengujian Menggunakan Bruno Desktop

Pengujian berikutnya dilakukan menggunakan Bruno Desktop versi 4.4.0.

Spesifikasi OpenAPI diimpor untuk menghasilkan collection API. Collection kemudian disimpan pada direktori:

```text
docs/api/bruno/
```

Environment yang digunakan:

| Variabel | Nilai |
|---|---|
| Nama Environment | Local development server |
| `baseUrl` | `http://localhost:3000` |

Enam skenario utama yang diuji melalui Bruno:

| No. | Method | Endpoint / Input | Hasil Diharapkan | Hasil Aktual |
|---:|---|---|---:|---:|
| 1 | GET | `/api/v1/kas` | 200 | 200 |
| 2 | GET | `/api/v1/kas/abc` | 400 | 400 |
| 3 | GET | `/api/v1/kas/99999` | 404 | 404 |
| 4 | GET | `/api/v1/kas?batas=51` | 400 | 400 |
| 5 | POST | `/api/v1/kas` dengan nama kosong | 422 | 422 |
| 6 | DELETE | `/api/v1/kas/1` yang memiliki transaksi | 409 | 409 |

Pengujian menghasilkan status HTTP sesuai dengan hasil yang diharapkan.

Script assertion juga ditambahkan pada request Bruno untuk memeriksa status HTTP dan media type Problem Details pada respons error.

Contoh assertion:

```javascript
test("Status harus 400 Bad Request", function() {
  expect(res.status).to.equal(400);
});

test("Response menggunakan Problem Details", function() {
  expect(res.headers["content-type"]).to.include("application/problem+json");
});
```

Untuk pengujian GET yang berhasil, assertion memeriksa status `200 OK` serta keberadaan properti `data` dan `meta`.

Collection Bruno disimpan agar request dan konfigurasi environment dapat digunakan kembali.

### 3.3 Ringkasan Hasil Pengujian

Berdasarkan pengujian yang telah dilakukan:

| Alat Pengujian | Jumlah Kasus | Hasil |
|---|---:|---|
| PowerShell HTTP lokal | 20 | 20 lulus |
| Bruno Desktop | 6 | 6 respons sesuai harapan |
| Pengujian tambahan PowerShell | 1 | Lulus |

Kasus pengujian Bruno memiliki beberapa skenario yang sama dengan pengujian PowerShell. Oleh karena itu, hasil keduanya tidak dijumlahkan sebagai kasus pengujian independen.

Pengujian mencakup operasi pengambilan data, pembuatan data, perubahan data, penghapusan data, validasi input, pagination, serta penanganan konflik relasi.

---

## 4. CONTOH PERINTAH PENGUJIAN CURL

Berikut beberapa contoh perintah yang dapat digunakan untuk menguji endpoint melalui Windows PowerShell.

```powershell
$baseUrl = "http://localhost:3000"

# GET daftar Kas
curl.exe -i "$baseUrl/api/v1/kas"

# GET daftar Kas dengan pagination
curl.exe -i "$baseUrl/api/v1/kas?halaman=1&batas=2"

# GET Kas dengan ID tidak valid
curl.exe -i "$baseUrl/api/v1/kas/abc"

# GET Kas yang tidak ditemukan
curl.exe -i "$baseUrl/api/v1/kas/99999"

# GET transaksi berdasarkan ID Kas
curl.exe -i "$baseUrl/api/v1/kas/1/transaksi"

# GET transaksi dengan pagination
curl.exe -i "$baseUrl/api/v1/kas/1/transaksi?halaman=1&batas=1"

# PATCH dengan body tidak valid
curl.exe -i -X PATCH "$baseUrl/api/v1/kas/1" `
  -H "Content-Type: application/json" `
  --data-raw '{}'
```

Perintah yang melakukan mutasi database hanya boleh dijalankan menggunakan data dummy pada database pengujian yang disetujui.

Tidak diperkenankan melakukan penghapusan atau perubahan terhadap data asli yang masih digunakan aplikasi.

---

## 5. DOKUMENTASI OPENAPI DAN VALIDASI

Dokumentasi kontrak API disimpan pada:

```text
docs/api/openapi.yaml
```

Dokumentasi menggunakan OpenAPI 3.1.0 dan mencakup enam operasi REST API KasVault.

Isi dokumentasi meliputi:

- Informasi API dan server.
- Daftar endpoint dan HTTP method.
- Parameter path dan query.
- Request body.
- Struktur response.
- Status HTTP.
- Format Problem Details.
- Skema data Kas dan transaksi.
- Pengaturan pagination.
- Penjelasan bahwa API Modul 8 belum menggunakan autentikasi.

### 5.1 Hasil Redocly Lint

Validasi dilakukan menggunakan Redocly CLI versi 2.84.0.

Perintah yang digunakan:

```powershell
npx @redocly/cli lint docs/api/openapi.yaml
```

Hasil validasi:

| Pemeriksaan | Hasil |
|---|---|
| OpenAPI validation | Valid |
| Errors | 0 |
| Warnings | 2 |

Dua warning yang ditemukan:

**1. Warning `info-license`**

Dokumen OpenAPI belum mencantumkan informasi lisensi pada bagian `info`.

**2. Warning `no-server-example.com`**

URL server menggunakan:

```text
http://localhost:3000
```

URL tersebut digunakan karena API dijalankan pada lingkungan pengembangan lokal.

Kedua warning tersebut tidak menyebabkan kegagalan validasi. Redocly menyatakan dokumentasi API valid dengan 0 errors dan 2 warnings.

### 5.2 Hasil Pemeriksaan TypeScript

Pemeriksaan TypeScript dilakukan menggunakan:

```powershell
npx tsc --noEmit
```

Perintah tersebut selesai tanpa menampilkan pesan error.

Dengan demikian, pemeriksaan TypeScript berhasil dilakukan tanpa error yang terdeteksi.

---

## 6. KENDALA DAN PENYELESAIAN

### 6.1 Respons ID Invalid Berbeda pada Server Lama

Pada pengujian awal, server pengembangan lama mengembalikan status `422` untuk ID yang tidak valid.

Setelah diperiksa, helper `bacaId()` dan route handler telah menetapkan respons `400` untuk ID invalid.

Perbedaan tersebut disebabkan oleh proses Next.js lama yang masih melayani request menggunakan perubahan kode sebelumnya.

Setelah server pengembangan direstart, pengujian HTTP menghasilkan status `400` sesuai aturan validasi ID.

### 6.2 Validasi Body Request

Validasi body menggunakan Zod untuk memastikan data yang diterima sesuai dengan aturan aplikasi.

Dua jenis kesalahan dibedakan:

- JSON malformed menghasilkan `400 Bad Request`.
- JSON valid tetapi tidak memenuhi schema menghasilkan `422 Unprocessable Content`.

Pemisahan tersebut membuat penanganan error lebih jelas.

### 6.3 Konflik Penghapusan Kas

Penghapusan Kas yang masih memiliki transaksi menghasilkan `409 Conflict`.

Hal ini terjadi karena relasi database menggunakan aturan `onDelete: Restrict`.

Dengan demikian, data Kas tidak dapat dihapus selama masih memiliki transaksi yang terhubung.

### 6.4 Penyimpanan Collection Bruno

Pada awal pengujian, collection Bruno tersimpan di direktori pengguna Windows.

Agar collection dapat disimpan bersama repository KasVault, file collection dan environment disalin ke:

```text
docs/api/bruno/
```

Penyimpanan ini bertujuan agar konfigurasi pengujian dapat digunakan kembali dan menjadi bagian dari dokumentasi teknis proyek.

### 6.5 Verifikasi Database

Pengujian mutasi mencakup pembuatan Kas dummy ID `7`, perubahan periode, serta penghapusan Kas dummy tersebut.

Pengujian juga memastikan Kas ID `1` yang masih memiliki transaksi menghasilkan `409 Conflict` ketika diminta untuk dihapus.

Hasil yang dicatat dalam laporan berdasarkan respons HTTP yang diperoleh selama pengujian.

---

## 7. CATATAN PEMANFAATAN AI

AI digunakan sebagai alat bantu selama pelaksanaan praktikum Modul 8.

Pemanfaatannya mencakup:

1. Membantu memahami kebutuhan dan struktur REST API.
2. Membantu menyusun validasi menggunakan Zod.
3. Membantu menyusun format respons Problem Details.
4. Membantu menyiapkan dokumentasi OpenAPI.
5. Membantu menyusun skenario pengujian HTTP dan Bruno.
6. Membantu menyusun serta merapikan dokumentasi teknis.

Implementasi dan pengujian tetap diperiksa melalui project KasVault dan server lokal.

Hasil pengujian yang dicantumkan dalam laporan didasarkan pada respons HTTP yang diperoleh selama pelaksanaan pengujian, bukan hasil yang dibuat berdasarkan asumsi.

---

## 8. KESIMPULAN

Berdasarkan pelaksanaan Praktikum Modul 8, aplikasi KasVault telah memiliki enam operasi REST API untuk mengelola data Kas dan transaksi yang berhubungan dengan Kas.

Implementasi mencakup pengambilan data, pembuatan data, pembaruan data, penghapusan data, pagination, filtering, validasi menggunakan Zod, serta penanganan kesalahan menggunakan format Problem Details.

Pengujian HTTP lokal melalui PowerShell menghasilkan 20 dari 20 kasus utama yang sesuai dengan hasil yang diharapkan. Selain itu, enam skenario juga telah diuji menggunakan Bruno Desktop dengan respons HTTP sesuai harapan.

Dokumentasi API telah disusun menggunakan OpenAPI 3.1.0 dan divalidasi menggunakan Redocly CLI dengan hasil 0 errors dan 2 warnings. Pemeriksaan TypeScript juga selesai tanpa error.

Dengan demikian, implementasi REST API KasVault pada Praktikum Modul 8 telah memenuhi cakupan implementasi dan dokumentasi yang dikerjakan, serta menyediakan collection Bruno untuk pengujian API secara berulang.
