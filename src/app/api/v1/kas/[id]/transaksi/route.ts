import { Prisma } from "../../../../../../../generated/prisma/client";
import { prisma } from "../../../../../../../lib/prisma";
import {
  bacaId,
  belumMasuk,
  galatValidasi,
  problem,
} from "@/lib/api/problem";
import { skemaKueriKas } from "@/lib/skema";
import { ambilSesi } from "@/lib/dal";
import { catatKejadian } from "@/lib/log-keamanan";
import { cakupanKas } from "@/lib/otorisasi";

type RouteContext = {
  params: Promise<{ id: string }>;
};

const skemaKueriPagination = skemaKueriKas.pick({
  halaman: true,
  batas: true,
});

function isPrismaError(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError ||
    error instanceof Prisma.PrismaClientInitializationError ||
    error instanceof Prisma.PrismaClientValidationError
  );
}

export async function GET(request: Request, context: RouteContext) {
  const sesi = await ambilSesi();

  if (!sesi) {
    return belumMasuk();
  }

  const hasilId = await bacaId(context.params);

  if (!hasilId.success) {
    return hasilId.response;
  }

  const query = skemaKueriPagination.safeParse(
    Object.fromEntries(new URL(request.url).searchParams.entries())
  );

  if (!query.success) {
    return galatValidasi(query.error, 400);
  }

  const { halaman, batas } = query.data;
  const skip = (halaman - 1) * batas;

  if (!Number.isSafeInteger(skip)) {
    return problem({
      status: 400,
      title: "Query tidak valid",
      detail: "Kombinasi halaman dan batas terlalu besar.",
    });
  }

  try {
    const kas = await prisma.kas.findFirst({
      where: { id: hasilId.data, ...cakupanKas(sesi.user) },
      select: {
        transaksi: {
          skip,
          take: batas,
          orderBy: [{ tanggal: "desc" }, { id: "desc" }],
        },
        _count: {
          select: { transaksi: true },
        },
      },
    });

    if (!kas) {
      catatKejadian("akses_ditolak", {
        userId: sesi.user.id,
        kasId: hasilId.data,
        rute: "GET /api/v1/kas/[id]/transaksi",
      });
      return problem({
        status: 404,
        title: "Kas tidak ditemukan",
        detail: "Data kas dengan ID tersebut tidak ditemukan.",
      });
    }

    return Response.json({
      data: kas.transaksi.map(({ jumlah, ...transaksi }) => ({
        ...transaksi,
        jumlah: jumlah.toString(),
      })),
      meta: {
        halaman,
        batas,
        total: kas._count.transaksi,
      },
    });
  } catch (error) {
    if (isPrismaError(error)) {
      return problem({
        status: 500,
        title: "Kesalahan server",
        detail: "Daftar transaksi tidak dapat diambil.",
      });
    }

    throw error;
  }
}
