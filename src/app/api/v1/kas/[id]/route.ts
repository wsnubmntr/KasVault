import { Prisma } from "../../../../../../generated/prisma/client";
import { prisma } from "../../../../../../lib/prisma";
import {
  aksesDitolak,
  bacaId,
  bacaJson,
  belumMasuk,
  problem,
} from "@/lib/api/problem";
import { skemaKasUbah } from "@/lib/skema";
import { ambilSesi } from "@/lib/dal";
import { catatKejadian } from "@/lib/log-keamanan";
import { boleh, cakupanKas } from "@/lib/otorisasi";

type RouteContext = {
  params: Promise<{ id: string }>;
};

function problemPrismaInternal(): Response {
  return problem({
    status: 500,
    title: "Kesalahan server",
    detail: "Operasi kas tidak dapat diproses.",
  });
}

function isPrismaError(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError ||
    error instanceof Prisma.PrismaClientInitializationError ||
    error instanceof Prisma.PrismaClientValidationError
  );
}

function kasTidakDitemukan(): Response {
  return problem({
    status: 404,
    title: "Kas tidak ditemukan",
    detail: "Data kas dengan ID tersebut tidak ditemukan.",
  });
}

export async function GET(_request: Request, context: RouteContext) {
  const sesi = await ambilSesi();

  if (!sesi) {
    return belumMasuk();
  }

  const hasilId = await bacaId(context.params);

  if (!hasilId.success) {
    return hasilId.response;
  }

  try {
    const kas = await prisma.kas.findFirst({
      where: { id: hasilId.data, ...cakupanKas(sesi.user) },
    });

    if (!kas) {
      catatKejadian("akses_ditolak", {
        userId: sesi.user.id,
        kasId: hasilId.data,
        rute: "GET /api/v1/kas/[id]",
      });
      return kasTidakDitemukan();
    }

    return Response.json({
      data: {
        ...kas,
        saldoAwal: kas.saldoAwal.toString(),
      },
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2025") {
        return kasTidakDitemukan();
      }

      return problemPrismaInternal();
    }

    if (isPrismaError(error)) {
      return problemPrismaInternal();
    }

    throw error;
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  const sesi = await ambilSesi();

  if (!sesi) {
    return belumMasuk();
  }

  if (!boleh(sesi.user, "kas:ubah")) {
    return aksesDitolak("Hanya ADMIN yang dapat mengubah Kas.", {
      userId: sesi.user.id,
      rute: "PATCH /api/v1/kas/[id]",
    });
  }

  const hasilId = await bacaId(context.params);

  if (!hasilId.success) {
    return hasilId.response;
  }

  const hasilBody = await bacaJson(request, skemaKasUbah);

  if (!hasilBody.success) {
    return hasilBody.response;
  }

  try {
    const kas = await prisma.kas.update({
      where: { id: hasilId.data, ...cakupanKas(sesi.user) },
      data: hasilBody.data,
    });

    catatKejadian("data_diubah", { userId: sesi.user.id, aksi: "ubah-kas", kasId: kas.id, rute: "PATCH /api/v1/kas/[id]" });

    return Response.json({
      data: {
        ...kas,
        saldoAwal: kas.saldoAwal.toString(),
      },
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2025") {
        return kasTidakDitemukan();
      }

      if (error.code === "P2002") {
        return problem({
          status: 409,
          title: "Konflik",
          detail: "Nama kas sudah digunakan.",
        });
      }

      return problemPrismaInternal();
    }

    if (isPrismaError(error)) {
      return problemPrismaInternal();
    }

    throw error;
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  const sesi = await ambilSesi();

  if (!sesi) {
    return belumMasuk();
  }

  if (!boleh(sesi.user, "kas:hapus")) {
    return aksesDitolak("Hanya ADMIN yang dapat menghapus Kas.", {
      userId: sesi.user.id,
      rute: "DELETE /api/v1/kas/[id]",
    });
  }

  const hasilId = await bacaId(context.params);

  if (!hasilId.success) {
    return hasilId.response;
  }

  try {
    await prisma.kas.delete({
      where: { id: hasilId.data, ...cakupanKas(sesi.user) },
    });

    catatKejadian("data_diubah", { userId: sesi.user.id, aksi: "hapus-kas", kasId: hasilId.data, rute: "DELETE /api/v1/kas/[id]" });

    return new Response(null, { status: 204 });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2025") {
        return kasTidakDitemukan();
      }

      if (error.code === "P2003" || error.code === "P2014") {
        return problem({
          status: 409,
          title: "Kas masih memiliki transaksi",
          detail: "Kas tidak dapat dihapus selama transaksi masih terhubung.",
        });
      }

      return problemPrismaInternal();
    }

    if (isPrismaError(error)) {
      return problemPrismaInternal();
    }

    throw error;
  }
}
