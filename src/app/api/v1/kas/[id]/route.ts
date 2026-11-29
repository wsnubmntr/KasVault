import { Prisma } from "../../../../../../generated/prisma/client";
import { prisma } from "../../../../../../lib/prisma";
import { bacaId, bacaJson, problem } from "@/lib/api/problem";
import { skemaKasUbah } from "@/lib/skema";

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
  const hasilId = await bacaId(context.params);

  if (!hasilId.success) {
    return hasilId.response;
  }

  try {
    const kas = await prisma.kas.findUnique({
      where: { id: hasilId.data },
    });

    if (!kas) {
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
      where: { id: hasilId.data },
      data: hasilBody.data,
    });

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
  const hasilId = await bacaId(context.params);

  if (!hasilId.success) {
    return hasilId.response;
  }

  try {
    await prisma.kas.delete({
      where: { id: hasilId.data },
    });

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
