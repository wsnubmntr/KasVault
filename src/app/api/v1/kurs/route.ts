import { belumMasuk, galatValidasi, problem } from "@/lib/api/problem";
import { ambilSesi } from "@/lib/dal";
import { ambilKurs } from "@/lib/eksternal/kurs";
import { skemaKueriKurs } from "@/lib/eksternal/kurs.schema";

export async function GET(request: Request) {
  if (!(await ambilSesi())) {
    return belumMasuk();
  }

  const kueri = skemaKueriKurs.safeParse(
    Object.fromEntries(new URL(request.url).searchParams.entries())
  );

  if (!kueri.success) {
    return galatValidasi(kueri.error, 400);
  }

  const kurs = await ambilKurs(kueri.data.dari);

  if (!kurs) {
    return problem({
      status: 503,
      title: "Layanan kurs tidak tersedia",
      detail: "Kurs belum dapat diambil. Isi jumlah dalam rupiah secara manual.",
    });
  }

  return Response.json({ data: kurs });
}
