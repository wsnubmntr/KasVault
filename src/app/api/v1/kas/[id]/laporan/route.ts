import { Prisma } from "../../../../../../../generated/prisma/client";
import { prisma } from "../../../../../../../lib/prisma";
import { bacaId, belumMasuk, problem } from "@/lib/api/problem";
import { ambilSesi } from "@/lib/dal";
import { kunciAktif, lokasiDariEnv } from "@/lib/kripto/gudang-kunci";
import { tandaTangani } from "@/lib/kripto/tanda-tangan";
import { catatKejadian } from "@/lib/log-keamanan";
import { cakupanKas } from "@/lib/otorisasi";

type RouteContext = {
  params: Promise<{ id: string }>;
};

const RUTE = "GET /api/v1/kas/[id]/laporan";

export async function GET(_request: Request, context: RouteContext) {
  const sesi = await ambilSesi();

  if (!sesi) {
    return belumMasuk();
  }

  const hasilId = await bacaId(context.params);

  if (!hasilId.success) {
    return hasilId.response;
  }

  const kas = await prisma.kas.findFirst({
    where: { id: hasilId.data, ...cakupanKas(sesi.user) },
    include: { transaksi: { orderBy: [{ tanggal: "asc" }, { id: "asc" }] } },
  });

  if (!kas) {
    catatKejadian("akses_ditolak", {
      userId: sesi.user.id,
      kasId: hasilId.data,
      rute: RUTE,
    });

    return problem({
      status: 404,
      title: "Kas tidak ditemukan",
      detail: "Data kas dengan ID tersebut tidak ditemukan.",
    });
  }

  const jumlahkan = (jenis: "PEMASUKAN" | "PENGELUARAN") =>
    kas.transaksi
      .filter((transaksi) => transaksi.jenis === jenis)
      .reduce(
        (total, transaksi) => total.plus(transaksi.jumlah),
        new Prisma.Decimal(0)
      );
  const pemasukan = jumlahkan("PEMASUKAN");
  const pengeluaran = jumlahkan("PENGELUARAN");

  const isi = {
    jenis: "laporan-kas",
    diterbitkan: new Date().toISOString(),
    kas: { id: kas.id, nama: kas.nama, periode: kas.periode },
    saldoAwal: kas.saldoAwal.toFixed(2),
    totalPemasukan: pemasukan.toFixed(2),
    totalPengeluaran: pengeluaran.toFixed(2),
    saldoAkhir: kas.saldoAwal.plus(pemasukan).minus(pengeluaran).toFixed(2),
    transaksi: kas.transaksi.map((transaksi) => ({
      nomorBukti: transaksi.nomorBukti,
      tanggal: transaksi.tanggal.toISOString(),
      jenis: transaksi.jenis,
      deskripsi: transaksi.deskripsi,
      kategori: transaksi.kategori,
      jumlah: transaksi.jumlah.toFixed(2),
    })),
  };

  let dokumen;

  try {
    dokumen = tandaTangani(isi, kunciAktif(lokasiDariEnv()));
  } catch (error) {
    // Laporan tanpa tanda tangan tidak pernah dikirim.
    console.error(
      "Laporan gagal ditandatangani:",
      error instanceof Error ? error.message : "galat tidak dikenal"
    );

    return problem({
      status: 503,
      title: "Laporan belum tersedia",
      detail: "Layanan tanda tangan sedang bermasalah. Silakan coba lagi.",
    });
  }

  catatKejadian("laporan_diterbitkan", {
    userId: sesi.user.id,
    kasId: kas.id,
    kid: dokumen.kid,
    rute: RUTE,
  });

  return Response.json(dokumen, {
    headers: {
      "Cache-Control": "no-store",
      "Content-Disposition": `attachment; filename="laporan-kas-${kas.id}.json"`,
    },
  });
}
