
"use server";

import { randomUUID } from "node:crypto";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { skemaKasIdTransaksi, skemaTransaksi } from "@/lib/skema";
import { ambilSesi } from "@/lib/dal";
import { catatKejadian } from "@/lib/log-keamanan";
import { boleh, cakupanKas, cakupanTransaksi } from "@/lib/otorisasi";
import { prisma } from "../../../lib/prisma";
import {
  PESAN_BELUM_MASUK,
  PESAN_DITOLAK,
  type StatusForm,
} from "@/lib/status-form";

export async function tambahTransaksiAction(
  _sebelumnya: StatusForm,
  formData: FormData
): Promise<StatusForm> {
  const sesi = await ambilSesi();

  if (!sesi) {
    return { pesan: PESAN_BELUM_MASUK };
  }

  if (!boleh(sesi.user, "transaksi:buat")) {
    catatKejadian("akses_ditolak", { userId: sesi.user.id, rute: "tambahTransaksiAction" });
    return { pesan: PESAN_DITOLAK };
  }

  const mentah = Object.fromEntries(formData);

  const nilai = {
    description: String(mentah.description ?? ""),
    amount: String(mentah.amount ?? ""),
    type: String(mentah.type ?? ""),
    category: String(mentah.category ?? ""),
  };

  const hasil = skemaTransaksi.safeParse(mentah);

  if (!hasil.success) {
    return {
      galat: z.flattenError(hasil.error).fieldErrors,
      pesan: "Periksa kembali isian formulir.",
      nilai,
    };
  }

  const kasIdMentah = formData.get("kasId");
  const hasilKasId = skemaKasIdTransaksi.safeParse(kasIdMentah);

  if (!hasilKasId.success) {
    return {
      pesan: "Pilih Kas tujuan transaksi.",
      galat: {
        kasId: z.flattenError(hasilKasId.error).formErrors,
      },
      nilai,
    };
  }
  const kasId = hasilKasId.data;

  try {
    const kas = await prisma.kas.findFirst({
      where: { id: kasId, ...cakupanKas(sesi.user) },
      select: { id: true },
    });

    if (!kas) {
      catatKejadian("akses_ditolak", {
        userId: sesi.user.id,
        kasId,
        rute: "tambahTransaksiAction",
      });
      return {
        pesan: "Kas tidak ditemukan.",
        nilai,
      };
    }

    await prisma.transaksi.create({
      data: {
        deskripsi: hasil.data.description,
        jumlah: hasil.data.amount,
        jenis:
          hasil.data.type === "Pemasukan"
            ? "PEMASUKAN"
            : "PENGELUARAN",
        kategori: hasil.data.category,
        nomorBukti: `TRX-${randomUUID()}`,
        kasId: kas.id,
        createdById: sesi.user.id,
      },
    });
  } catch (error) {
    console.error("tambahTransaksiAction gagal:", error);

    return {
      pesan: "Transaksi gagal ditambahkan. Silakan coba lagi.",
      nilai,
    };
  }

  catatKejadian("data_diubah", { userId: sesi.user.id, aksi: "buat-transaksi", kasId, rute: "tambahTransaksiAction" });

  revalidatePath("/transaksi");
  revalidatePath("/kas");
  revalidatePath("/");
  redirect("/transaksi");
}

export async function ubahTransaksiAction(
  _sebelumnya: StatusForm,
  formData: FormData
): Promise<StatusForm> {
  const sesi = await ambilSesi();

  if (!sesi) {
    return { pesan: PESAN_BELUM_MASUK };
  }

  if (!boleh(sesi.user, "transaksi:ubah")) {
    catatKejadian("akses_ditolak", { userId: sesi.user.id, rute: "ubahTransaksiAction" });
    return { pesan: PESAN_DITOLAK };
  }

  const id = Number(formData.get("id"));

  const mentah = {
    description: String(formData.get("description") ?? ""),
    amount: String(formData.get("amount") ?? ""),
    type: String(formData.get("type") ?? ""),
    category: String(formData.get("category") ?? ""),
  };

  const nilai = {
    ...mentah,
    id: String(formData.get("id") ?? ""),
  };

  if (!Number.isSafeInteger(id) || id <= 0) {
    return {
      pesan: "ID transaksi tidak valid.",
      nilai,
    };
  }

  const hasil = skemaTransaksi.safeParse(mentah);

  if (!hasil.success) {
    return {
      galat: z.flattenError(hasil.error).fieldErrors,
      pesan: "Periksa kembali isian formulir.",
      nilai,
    };
  }

  try {
    await prisma.transaksi.update({
      where: {
        id,
        ...cakupanTransaksi(sesi.user),
      },
      data: {
        deskripsi: hasil.data.description,
        jumlah: hasil.data.amount,
        jenis:
          hasil.data.type === "Pemasukan"
            ? "PEMASUKAN"
            : "PENGELUARAN",
        kategori: hasil.data.category,
      },
    });
  } catch (error) {
    console.error("ubahTransaksiAction gagal:", error);

    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2025"
    ) {
      return {
        pesan: "Transaksi yang ingin diperbarui tidak ditemukan.",
        nilai,
      };
    }

    return {
      pesan: "Transaksi gagal diperbarui. Silakan periksa data.",
      nilai,
    };
  }

  catatKejadian("data_diubah", { userId: sesi.user.id, aksi: "ubah-transaksi", transaksiId: id, rute: "ubahTransaksiAction" });

  revalidatePath("/transaksi");
  revalidatePath("/kas");
  revalidatePath("/");
  redirect("/transaksi");
}

export async function hapusTransaksiAction(
  _sebelumnya: StatusForm,
  formData: FormData
): Promise<StatusForm> {
  const sesi = await ambilSesi();

  if (!sesi) {
    return { pesan: PESAN_BELUM_MASUK };
  }

  if (!boleh(sesi.user, "transaksi:hapus")) {
    catatKejadian("akses_ditolak", { userId: sesi.user.id, rute: "hapusTransaksiAction" });
    return { pesan: PESAN_DITOLAK };
  }

  const id = Number(formData.get("id"));

  if (!Number.isSafeInteger(id) || id <= 0) {
    return {
      pesan: "ID transaksi tidak valid.",
    };
  }

  try {
    const transaksi = await prisma.transaksi.findFirst({
      where: {
        id,
        ...cakupanTransaksi(sesi.user),
      },
    });

    if (!transaksi) {
      return {
        pesan: "Transaksi tidak ditemukan.",
      };
    }

    await prisma.transaksi.delete({
      where: {
        id,
        ...cakupanTransaksi(sesi.user),
      },
    });
  } catch (error) {
    console.error("hapusTransaksiAction gagal:", error);

    return {
      pesan: "Transaksi gagal dihapus. Silakan coba lagi.",
    };
  }

  catatKejadian("data_diubah", { userId: sesi.user.id, aksi: "hapus-transaksi", transaksiId: id, rute: "hapusTransaksiAction" });

  revalidatePath("/transaksi");
  revalidatePath("/kas");
  revalidatePath("/");
  redirect("/transaksi");
}
