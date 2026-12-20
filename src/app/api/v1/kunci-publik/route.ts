import { connection } from "next/server";

import { problem } from "@/lib/api/problem";
import { bacaDaftar, lokasiDariEnv } from "@/lib/kripto/gudang-kunci";

// Kunci publik memang untuk dibagikan, agar laporan dapat diperiksa siapa pun.
export async function GET() {
  await connection();

  try {
    const daftar = bacaDaftar(lokasiDariEnv().direktori);

    return Response.json({
      data: daftar.map(({ kid, status, publik, dibuat }) => ({
        kid,
        status,
        publik,
        dibuat,
      })),
    });
  } catch {
    return problem({
      status: 503,
      title: "Kunci publik belum tersedia",
      detail: "Daftar kunci publik tidak dapat dibaca.",
    });
  }
}
