import { connection } from "next/server";

import { prisma } from "../../../../lib/prisma";

const headers = { "Cache-Control": "no-store" };

// Dipanggil tanpa login oleh Docker dan platform deployment.
export async function GET() {
  await connection();

  try {
    await prisma.$queryRaw`SELECT 1`;

    return Response.json(
      { status: "ok", waktu: new Date().toISOString() },
      { headers }
    );
  } catch {
    // Rincian galat dapat memuat alamat basis data, sehingga tidak dikirim.
    console.error("health check: basis data tidak dapat dihubungi");

    return Response.json(
      { status: "gagal", komponen: "database" },
      { status: 500, headers }
    );
  }
}
