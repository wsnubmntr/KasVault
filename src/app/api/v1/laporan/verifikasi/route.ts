import { z } from "zod";

import { bacaJson, belumMasuk, problem } from "@/lib/api/problem";
import { ambilSesi } from "@/lib/dal";
import { daftarKunciPublik, lokasiDariEnv } from "@/lib/kripto/gudang-kunci";
import { verifikasi } from "@/lib/kripto/tanda-tangan";

const skemaDokumen = z.strictObject({
  versi: z.literal(1),
  algoritma: z.literal("Ed25519"),
  kid: z.string().regex(/^[0-9a-f]{16}$/, "ID kunci tidak valid."),
  isi: z.record(z.string(), z.json()),
  tandaTangan: z.base64().length(88, "Tanda tangan harus 64 byte."),
});

export async function POST(request: Request) {
  if (!(await ambilSesi())) {
    return belumMasuk();
  }

  const hasil = await bacaJson(request, skemaDokumen);

  if (!hasil.success) {
    return hasil.response;
  }

  try {
    const daftar = daftarKunciPublik(lokasiDariEnv().direktori);

    return Response.json({ data: verifikasi(hasil.data, daftar) });
  } catch (error) {
    console.error(
      "Daftar kunci gagal dibaca:",
      error instanceof Error ? error.message : "galat tidak dikenal"
    );

    return problem({
      status: 503,
      title: "Verifikasi belum tersedia",
      detail: "Daftar kunci publik tidak dapat dibaca. Silakan coba lagi.",
    });
  }
}
