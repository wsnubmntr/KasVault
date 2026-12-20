import { auth } from "@/lib/auth";
import type { RoleAplikasi } from "@/lib/otorisasi";
import { prisma } from "../lib/prisma";
import { pastikanBasisDataUji } from "./basis-data-uji";

export async function bersihkanDb() {
  pastikanBasisDataUji();

  await prisma.transaksi.deleteMany();
  await prisma.kas.deleteMany(); // KasAnggota ikut terhapus
  await prisma.rateLimit.deleteMany();
  await prisma.user.deleteMany(); // Session dan Account ikut terhapus
}

// Lewat Better Auth, sehingga kata sandinya di-hash seperti akun biasa.
export async function buatAkunUji(
  nama: string,
  role: RoleAplikasi = "PENGGUNA"
) {
  const { user } = await auth.api.signUpEmail({
    body: {
      name: nama,
      email: `${nama}@uji.local`,
      password: process.env.SANDI_UJI!,
    },
  });

  // Pendaftaran selalu menghasilkan PENGGUNA.
  return prisma.user.update({ where: { id: user.id }, data: { role } });
}

// Satu Kas dengan satu anggota dan satu transaksi.
export function buatKasUji(
  id: number,
  nama: string,
  saldoAwal: number,
  userId: string,
  transaksi: {
    id: number;
    jenis: "PEMASUKAN" | "PENGELUARAN";
    deskripsi: string;
    jumlah: number;
  }
) {
  return prisma.kas.create({
    data: {
      id,
      nama,
      periode: "2026/2027",
      saldoAwal,
      anggota: { create: { userId } },
      transaksi: {
        create: { ...transaksi, nomorBukti: "UJI-1", createdById: userId },
      },
    },
  });
}

// ID dibuat tetap agar uji IDOR tidak bergantung pada autoincrement.
export async function isiDataUji() {
  await bersihkanDb();

  const pengguna1 = await buatAkunUji("pengguna1");
  const pengguna2 = await buatAkunUji("pengguna2");
  const admin = await buatAkunUji("admin", "ADMIN");

  await buatKasUji(9001, "Kas Uji Himpunan", 1_000_000, pengguna1.id, {
    id: 9101,
    jenis: "PEMASUKAN",
    deskripsi: "Iuran uji",
    jumlah: 50_000,
  });
  await buatKasUji(9002, "Kas Uji Panitia", 2_000_000, pengguna2.id, {
    id: 9102,
    jenis: "PENGELUARAN",
    deskripsi: "Konsumsi uji",
    jumlah: 75_000,
  });

  return { pengguna1, pengguna2, admin };
}
