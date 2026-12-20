// Penjaga: pengujian menghapus data, sehingga hanya boleh berjalan di produk_uji.
// Nilai DATABASE_URL tidak ditampilkan karena memuat kata sandi.
export function pastikanBasisDataUji() {
  const nama = URL.parse(process.env.DATABASE_URL ?? "")?.pathname;

  if (nama !== "/produk_uji") {
    throw new Error(
      "DATABASE_URL bukan basis data uji produk_uji. Periksa .env.test."
    );
  }
}
