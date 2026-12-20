import { prisma } from "../../../../../lib/prisma";
import { aksesDitolak, belumMasuk } from "@/lib/api/problem";
import { ambilSesi } from "@/lib/dal";
import { boleh } from "@/lib/otorisasi";

export async function GET() {
  const sesi = await ambilSesi();

  if (!sesi) {
    return belumMasuk();
  }

  if (!boleh(sesi.user, "pengguna:lihat")) {
    return aksesDitolak("Peran Anda tidak memiliki izin melihat pengguna.", {
      userId: sesi.user.id,
      rute: "GET /api/v1/pengguna",
    });
  }

  const data = await prisma.user.findMany({
    // DTO minimal: tanpa kata sandi, token, atau data sesi.
    select: { id: true, name: true, email: true, role: true },
    orderBy: { createdAt: "asc" },
  });

  return Response.json({ data });
}
