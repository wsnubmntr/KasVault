import "server-only";

import { cacheLife, cacheTag } from "next/cache";

import { ambilSuhuKampus } from "./cuaca";

type HasilCuacaTercache =
  | { status: "tersedia"; suhu: number }
  | { status: "tidak-tersedia" };

async function ambilHasilCuacaTercache(): Promise<HasilCuacaTercache> {
  "use cache";

  cacheTag("cuaca");

  let suhu: number | null;

  try {
    suhu = await ambilSuhuKampus();
  } catch (error) {
    console.error("Service suhu kampus gagal dijalankan.", error);
    suhu = null;
  }

  if (suhu === null) {
    cacheLife({ stale: 0, revalidate: 0, expire: 1 });
    return { status: "tidak-tersedia" };
  }

  cacheLife("minutes");
  return { status: "tersedia", suhu };
}

export async function ambilSuhuKampusTercache(): Promise<number | null> {
  const hasil = await ambilHasilCuacaTercache();
  return hasil.status === "tersedia" ? hasil.suhu : null;
}
