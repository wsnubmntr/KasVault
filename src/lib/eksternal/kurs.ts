import "server-only";

import { skemaResponsKurs, type Kurs, type MataUang } from "./kurs.schema";

// Frankfurter: kurs referensi harian, gratis dan tanpa API key.
const URL_BAWAAN = "https://api.frankfurter.dev/v1/latest";

export async function ambilKurs(dari: MataUang): Promise<Kurs | null> {
  const url = new URL(process.env.KURS_API_URL || URL_BAWAAN);
  url.search = new URLSearchParams({ base: dari, symbols: "IDR" }).toString();

  try {
    const response = await fetch(url, {
      signal: AbortSignal.timeout(5000),
      next: { revalidate: 3600 },
    });

    if (!response.ok) {
      console.error(`Layanan kurs gagal dengan status ${response.status}.`);
      return null;
    }

    const hasil = skemaResponsKurs.safeParse(await response.json());

    if (!hasil.success) {
      console.error("Respons layanan kurs tidak sesuai skema.");
      return null;
    }

    return {
      dari,
      ke: "IDR",
      kurs: hasil.data.rates.IDR,
      tanggal: hasil.data.date,
    };
  } catch (error) {
    console.error(
      "Layanan kurs tidak dapat dihubungi:",
      error instanceof Error ? error.name : "galat tidak dikenal"
    );
    return null;
  }
}
