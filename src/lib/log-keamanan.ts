import "server-only";

type Jenis =
  | "akses_ditolak"
  | "login_gagal"
  | "login_dibatasi"
  | "login_berhasil"
  | "data_diubah"
  | "laporan_diterbitkan";
type Nilai = string | number;

// Satu kejadian menjadi satu baris JSON. JSON.stringify meng-escape baris baru,
// sehingga masukan pengguna tidak dapat memalsukan baris log.
// Jangan pernah mengirim kata sandi, token, cookie, atau email lengkap ke sini.
export function catatKejadian(jenis: Jenis, data: Record<string, Nilai>) {
  console.warn(
    JSON.stringify({ ...data, waktu: new Date().toISOString(), jenis })
  );
}

// Alamat klien dari reverse proxy. Nginx menimpa header ini, sehingga nilainya
// tidak dapat dipalsukan selama aplikasi hanya dapat dicapai lewat Nginx.
export function alamatKlien(headers: Headers | undefined): string {
  const alamat = headers?.get("x-forwarded-for")?.split(",")[0].trim() ?? "";

  return /^[0-9a-f.:]{2,45}$/i.test(alamat) ? alamat : "-";
}

// ani@contoh.test menjadi a***@contoh.test. Masukan yang bukan email disamarkan
// seluruhnya, karena pengguna kadang salah mengetik kata sandi di kolom email.
export function samarkanEmail(email: string): string {
  const cocok = /^([^\s@])[^\s@]*@([^\s@]{1,100})$/.exec(email);

  return cocok ? `${cocok[1]}***@${cocok[2]}` : "***";
}
