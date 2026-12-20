
import { z } from "zod";

export const skemaTransaksi = z.object({
  description: z
    .string()
    .trim()
    .min(3, "Nama transaksi minimal 3 karakter.")
    .max(100, "Nama transaksi maksimal 100 karakter."),

  amount: z
    .string()
    .trim()
    .min(1, "Jumlah transaksi wajib diisi.")
    .regex(/^\d+$/, "Jumlah harus berupa angka bulat.")
    .transform(Number)
    .pipe(
      z
        .number()
        .int("Jumlah harus berupa bilangan bulat.")
        .positive("Jumlah harus lebih dari Rp0.")
        .max(100000000, "Jumlah maksimal Rp100.000.000.")
    ),

  type: z.enum(["Pemasukan", "Pengeluaran"], {
    error: "Jenis transaksi tidak valid.",
  }),

  category: z.enum(
    ["Iuran", "Sponsor", "Operasional", "Kegiatan", "Lainnya"],
    { error: "Kategori transaksi tidak valid." }
  ),
});

export type MasukanTransaksi = z.infer<typeof skemaTransaksi>;

export const skemaKas = z.object({
  nama: z
    .string()
    .trim()
    .min(3, "Nama kas minimal 3 karakter.")
    .max(100, "Nama kas maksimal 100 karakter."),

  periode: z
    .string()
    .trim()
    .min(4, "Periode wajib diisi.")
    .max(20, "Periode maksimal 20 karakter."),

  saldoAwal: z
    .string()
    .trim()
    .min(1, "Saldo awal wajib diisi.")
    .regex(/^-?\d+$/, "Saldo awal harus berupa angka bulat.")
    .transform(Number)
    .pipe(
      z
        .number()
        .int("Saldo awal harus berupa bilangan bulat.")
        .nonnegative("Saldo awal tidak boleh negatif.")
        .max(1000000000, "Saldo awal maksimal Rp1.000.000.000.")
    ),
});

export type MasukanKas = z.infer<typeof skemaKas>;

const skemaSaldoAwalApi = z
  .string()
  .trim()
  .regex(
    /^\d{1,10}(?:\.\d{1,2})?$/,
    "Saldo awal harus berupa string desimal nonnegatif dengan maksimal 2 angka desimal."
  )
  .transform((value) => {
    const [integer, fraction = ""] = value.split(".");
    const normalizedInteger = integer.replace(/^0+(?=\d)/, "");
    return `${normalizedInteger}.${fraction.padEnd(2, "0")}`;
  });

const fieldKasApi = {
  nama: z
    .string()
    .trim()
    .min(3, "Nama kas minimal 3 karakter.")
    .max(100, "Nama kas maksimal 100 karakter."),
  periode: z
    .string()
    .trim()
    .min(4, "Periode wajib diisi.")
    .max(20, "Periode maksimal 20 karakter."),
  // API mengirim Decimal sebagai string presisi penuh; teruskan hasil ini ke Prisma tanpa konversi Number.
  saldoAwal: skemaSaldoAwalApi,
};

export const skemaKasBaru = z.strictObject(fieldKasApi);

export const skemaKasUbah = z
  .strictObject({
    nama: fieldKasApi.nama.optional(),
    periode: fieldKasApi.periode.optional(),
    saldoAwal: fieldKasApi.saldoAwal.optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: "Minimal satu field harus dikirim.",
  });

const skemaBilanganQuery = (nilaiDefault: string, batasAtas?: number) =>
  z.preprocess(
    (value) => (value === undefined ? nilaiDefault : value),
    z
      .string()
      .regex(/^[1-9]\d*$/, "Nilai harus berupa bilangan bulat positif.")
      .transform(Number)
      .pipe(
        batasAtas === undefined
          ? z.number().int().positive().max(Number.MAX_SAFE_INTEGER)
          : z.number().int().positive().max(batasAtas)
      )
  );

export const skemaKueriKas = z.strictObject({
  halaman: skemaBilanganQuery("1"),
  batas: skemaBilanganQuery("10", 50),
  nama: z.string().trim().min(1).max(100).optional(),
  periode: z.string().trim().min(1).max(20).optional(),
});

export const skemaId = z
  .string()
  .regex(/^[1-9]\d*$/, "ID harus berupa bilangan bulat positif.")
  .transform(Number)
  .pipe(
    z
      .number()
      .int()
      .positive()
      .max(2_147_483_647, "ID terlalu besar.")
  );

export const skemaMasuk = z.object({
  email: z.email("Format email tidak valid."),
  kataSandi: z.string().min(8, "Kata sandi minimal 8 karakter."),
});

export const skemaKasIdTransaksi = z
  .string()
  .regex(/^[1-9]\d*$/, "Kas tujuan harus berupa angka bulat positif.")
  .transform(Number)
  .pipe(
    z
      .number()
      .int()
      .positive()
      .safe()
  );

export const skemaAnggotaKas = z.object({
  kasId: skemaId,
  email: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.email("Format email tidak valid.")),
});

export const skemaHapusAnggotaKas = z.object({
  kasId: skemaId,
  userId: z.string().min(1),
});

export const skemaRegistrasi = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, "Nama wajib diisi."),
    email: z.email("Format email tidak valid."),
    password: z
      .string()
      .min(8, "Kata sandi minimal 8 karakter.")
      .max(128, "Kata sandi maksimal 128 karakter."),
    confirmPassword: z.string(),
  })
  .refine((value) => value.confirmPassword === value.password, {
    path: ["confirmPassword"],
    message: "Konfirmasi kata sandi harus sama dengan kata sandi.",
  });

export type MasukanRegistrasi = z.infer<typeof skemaRegistrasi>;
