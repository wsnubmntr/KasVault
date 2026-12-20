import { Prisma } from "../../../../../generated/prisma/client";
import { prisma } from "../../../../../lib/prisma";
import {
  aksesDitolak,
  bacaJson,
  belumMasuk,
  galatValidasi,
  problem,
} from "@/lib/api/problem";
import { skemaKasBaru, skemaKueriKas } from "@/lib/skema";
import { ambilSesi } from "@/lib/dal";
import { catatKejadian } from "@/lib/log-keamanan";
import { boleh, cakupanKas } from "@/lib/otorisasi";

export async function GET(request: Request) {
  const sesi = await ambilSesi();

  if (!sesi) {
    return belumMasuk();
  }

  const searchParams = new URL(request.url).searchParams;
  const query = skemaKueriKas.safeParse(
    Object.fromEntries(searchParams.entries())
  );

  if (!query.success) {
    return galatValidasi(query.error, 400);
  }

  const { halaman, batas, nama, periode } = query.data;
  const skip = (halaman - 1) * batas;

  if (!Number.isSafeInteger(skip)) {
    return problem({
      status: 400,
      title: "Query tidak valid",
      detail: "Kombinasi halaman dan batas terlalu besar.",
    });
  }

  const where = {
    ...cakupanKas(sesi.user),
    ...(nama
      ? { nama: { contains: nama, mode: "insensitive" as const } }
      : {}),
    ...(periode
      ? { periode: { contains: periode, mode: "insensitive" as const } }
      : {}),
  };

  const [kas, total] = await prisma.$transaction([
    prisma.kas.findMany({
      where,
      skip,
      take: batas,
      orderBy: { id: "asc" },
    }),
    prisma.kas.count({ where }),
  ]);

  return Response.json({
    data: kas.map(({ saldoAwal, ...item }) => ({
      ...item,
      saldoAwal: saldoAwal.toString(),
    })),
    meta: {
      halaman,
      batas,
      total,
    },
  });
}

export async function POST(request: Request) {
  const sesi = await ambilSesi();

  if (!sesi) {
    return belumMasuk();
  }

  if (!boleh(sesi.user, "kas:buat")) {
    return aksesDitolak("Hanya ADMIN yang dapat membuat Kas.", {
      userId: sesi.user.id,
      rute: "POST /api/v1/kas",
    });
  }

  const hasil = await bacaJson(request, skemaKasBaru);

  if (!hasil.success) {
    return hasil.response;
  }

  try {
    const kas = await prisma.kas.create({
      data: hasil.data,
    });

    catatKejadian("data_diubah", { userId: sesi.user.id, aksi: "buat-kas", kasId: kas.id, rute: "POST /api/v1/kas" });

    return Response.json(
      {
        data: {
          ...kas,
          saldoAwal: kas.saldoAwal.toString(),
        },
      },
      {
        status: 201,
        headers: {
          Location: `/api/v1/kas/${kas.id}`,
        },
      }
    );
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return problem({
        status: 409,
        title: "Konflik",
        detail: "Nama kas sudah digunakan.",
      });
    }

    throw error;
  }
}
