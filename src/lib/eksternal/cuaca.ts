import "server-only";

import { skemaResponsCuaca } from "./cuaca.schema";

const URL_OPEN_METEO =
  process.env.CUACA_API_URL || "https://api.open-meteo.com/v1/forecast";
const LATITUDE_KAMPUS = "-6.23";
const LONGITUDE_KAMPUS = "106.78";

export async function ambilSuhuKampus(): Promise<number | null> {
  const url = new URL(URL_OPEN_METEO);
  url.search = new URLSearchParams({
    latitude: LATITUDE_KAMPUS,
    longitude: LONGITUDE_KAMPUS,
    current: "temperature_2m",
  }).toString();

  try {
    const response = await fetch(url, {
      signal: AbortSignal.timeout(3000),
    });

    if (!response.ok) {
      console.error(
        `Permintaan Open-Meteo gagal dengan status HTTP ${response.status}.`
      );
      return null;
    }

    const payload: unknown = await response.json();
    const hasil = skemaResponsCuaca.safeParse(payload);

    if (!hasil.success) {
      console.error("Respons Open-Meteo tidak sesuai dengan schema cuaca.");
      return null;
    }

    return hasil.data.current.temperature_2m;
  } catch (error) {
    console.error("Gagal mengambil atau membaca data cuaca Open-Meteo.", error);
    return null;
  }
}
