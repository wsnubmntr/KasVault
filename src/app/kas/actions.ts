
"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "../../../lib/prisma";
import { ambilSesi } from "@/lib/dal";
import { catatKejadian } from "@/lib/log-keamanan";
import { boleh, cakupanKas } from "@/lib/otorisasi";
import { skemaAnggotaKas, skemaHapusAnggotaKas, skemaKas } from "@/lib/skema";
import {
  PESAN_BELUM_MASUK,
  PESAN_DITOLAK,
  type StatusForm,
} from "@/lib/status-form";

export async function tambahKasAction(
  _sebelumnya: StatusForm,
  formData: FormData
): Promise<StatusForm> {
  const sesi = await ambilSesi();

  if (!sesi) {
    return { pesan: PESAN_BELUM_MASUK };
  }

  if (!boleh(sesi.user, "kas:buat")) {
    catatKejadian("akses_ditolak", { userId: sesi.user.id, rute: "tambahKasAction" });
    return { pesan: PESAN_DITOLAK };
  }

  const mentah = Object.fromEntries(formData);

  const nilai = {
    nama: String(mentah.nama ?? ""),
    periode: String(mentah.periode ?? ""),
    saldoAwal: String(mentah.saldoAwal ?? ""),
  };

  const hasil = skemaKas.safeParse(mentah);

  if (!hasil.success) {
    return {
      galat: z.flattenError(hasil.error).fieldErrors,
      pesan: "Periksa kembali isian formulir.",
      nilai,
    };
  }

  try {
    await prisma.kas.create({
      data: {
        nama: hasil.data.nama,
        periode: hasil.data.periode,
        saldoAwal: hasil.data.saldoAwal,
      },
    });
  } catch (error) {
    console.error("tambahKasAction gagal:", error);

    return {
      pesan: "Kas gagal ditambahkan. Periksa apakah nama kas sudah digunakan.",
      nilai,
    };
  }

  catatKejadian("data_diubah", { userId: sesi.user.id, aksi: "buat-kas", kasNama: hasil.data.nama, rute: "tambahKasAction" });

  revalidatePath("/kas");
  revalidatePath("/");
  redirect("/kas");
}

export async function ubahKasAction(
  _sebelumnya: StatusForm,
  formData: FormData
): Promise<StatusForm> {
  const sesi = await ambilSesi();

  if (!sesi) {
    return { pesan: PESAN_BELUM_MASUK };
  }

  if (!boleh(sesi.user, "kas:ubah")) {
    catatKejadian("akses_ditolak", { userId: sesi.user.id, rute: "ubahKasAction" });
    return { pesan: PESAN_DITOLAK };
  }

  const id = Number(formData.get("id"));

  const mentah = {
    nama: String(formData.get("nama") ?? ""),
    periode: String(formData.get("periode") ?? ""),
    saldoAwal: String(formData.get("saldoAwal") ?? ""),
  };

  const nilai = {
    ...mentah,
    id: String(formData.get("id") ?? ""),
  };

  if (!Number.isSafeInteger(id) || id <= 0) {
    return {
      pesan: "ID kas tidak valid.",
      nilai,
    };
  }

  const hasil = skemaKas.safeParse(mentah);

  if (!hasil.success) {
    return {
      galat: z.flattenError(hasil.error).fieldErrors,
      pesan: "Periksa kembali isian formulir.",
      nilai,
    };
  }

  try {
    await prisma.kas.update({
      where: {
        id,
        ...cakupanKas(sesi.user),
      },
      data: {
        nama: hasil.data.nama,
        periode: hasil.data.periode,
        saldoAwal: hasil.data.saldoAwal,
      },
    });
  } catch (error) {
    console.error("ubahKasAction gagal:", error);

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

    return {
      pesan: "Kas gagal diperbarui. Periksa data yang dimasukkan.",
      nilai,
    };
  }

  catatKejadian("data_diubah", { userId: sesi.user.id, aksi: "ubah-kas", kasId: id, rute: "ubahKasAction" });

  revalidatePath("/kas");
  revalidatePath("/");
  redirect("/kas");
}

export async function hapusKasAction(
  _sebelumnya: StatusForm,
  formData: FormData
): Promise<StatusForm> {
  const sesi = await ambilSesi();

  if (!sesi) {
    return { pesan: PESAN_BELUM_MASUK };
  }

  if (!boleh(sesi.user, "kas:hapus")) {
    catatKejadian("akses_ditolak", { userId: sesi.user.id, rute: "hapusKasAction" });
    return { pesan: PESAN_DITOLAK };
  }

  const id = Number(formData.get("id"));

  if (!Number.isSafeInteger(id) || id <= 0) {
    return {
      pesan: "ID kas tidak valid.",
    };
  }

  try {
    const kas = await prisma.kas.findFirst({
      where: { id, ...cakupanKas(sesi.user) },
      include: {
        _count: {
          select: {
            transaksi: true,
          },
        },
      },
    });

    if (!kas) {
      return {
        pesan: "Data kas tidak ditemukan.",
      };
    }

    if (kas._count.transaksi > 0) {
      return {
        pesan: "Kas tidak dapat dihapus karena masih memiliki transaksi.",
      };
    }

    await prisma.kas.delete({
      where: { id, ...cakupanKas(sesi.user) },
    });
  } catch (error) {
    console.error("hapusKasAction gagal:", error);

    return {
      pesan: "Kas gagal dihapus. Silakan coba lagi.",
    };
  }

  catatKejadian("data_diubah", { userId: sesi.user.id, aksi: "hapus-kas", kasId: id, rute: "hapusKasAction" });

  revalidatePath("/kas");
  revalidatePath("/");
  redirect("/kas");
}

export async function tambahAnggotaKasAction(
  _sebelumnya: StatusForm,
  formData: FormData
): Promise<StatusForm> {
  const sesi = await ambilSesi();

  if (!sesi) {
    return { pesan: PESAN_BELUM_MASUK };
  }

  if (!boleh(sesi.user, "kas:kelola-anggota")) {
    catatKejadian("akses_ditolak", { userId: sesi.user.id, rute: "tambahAnggotaKasAction" });
    return { pesan: PESAN_DITOLAK };
  }

  const nilai = { email: String(formData.get("email") ?? "") };
  const hasil = skemaAnggotaKas.safeParse(Object.fromEntries(formData));

  if (!hasil.success) {
    return { pesan: hasil.error.issues[0].message, nilai };
  }

  const { kasId, email } = hasil.data;

  try {
    const [kas, pengguna] = await Promise.all([
      prisma.kas.findFirst({
        where: { id: kasId, ...cakupanKas(sesi.user) },
        select: { id: true },
      }),
      prisma.user.findUnique({ where: { email }, select: { id: true } }),
    ]);

    if (!kas) {
      return { pesan: "Kas tidak ditemukan.", nilai };
    }

    if (!pengguna) {
      return { pesan: "Akun dengan email tersebut belum terdaftar.", nilai };
    }

    const kunci = { userId: pengguna.id, kasId: kas.id };

    await prisma.kasAnggota.upsert({
      where: { userId_kasId: kunci },
      update: {},
      create: kunci,
    });
  } catch (error) {
    console.error("tambahAnggotaKasAction gagal:", error);

    return { pesan: "Anggota gagal ditambahkan. Silakan coba lagi.", nilai };
  }

  catatKejadian("data_diubah", { userId: sesi.user.id, aksi: "tambah-anggota", kasId, rute: "tambahAnggotaKasAction" });

  revalidatePath("/kas");
  return {};
}

export async function hapusAnggotaKasAction(
  _sebelumnya: StatusForm,
  formData: FormData
): Promise<StatusForm> {
  const sesi = await ambilSesi();

  if (!sesi) {
    return { pesan: PESAN_BELUM_MASUK };
  }

  if (!boleh(sesi.user, "kas:kelola-anggota")) {
    catatKejadian("akses_ditolak", { userId: sesi.user.id, rute: "hapusAnggotaKasAction" });
    return { pesan: PESAN_DITOLAK };
  }

  const hasil = skemaHapusAnggotaKas.safeParse(Object.fromEntries(formData));

  if (!hasil.success) {
    return { pesan: "Data anggota tidak valid." };
  }

  const { kasId, userId } = hasil.data;

  try {
    const { count } = await prisma.kasAnggota.deleteMany({
      where: { kasId, userId, kas: cakupanKas(sesi.user) },
    });

    if (count === 0) {
      return { pesan: "Anggota tidak ditemukan." };
    }
  } catch (error) {
    console.error("hapusAnggotaKasAction gagal:", error);

    return { pesan: "Anggota gagal dihapus. Silakan coba lagi." };
  }

  catatKejadian("data_diubah", { userId: sesi.user.id, aksi: "keluarkan-anggota", kasId, anggotaId: userId, rute: "hapusAnggotaKasAction" });

  revalidatePath("/kas");
  return {};
}
