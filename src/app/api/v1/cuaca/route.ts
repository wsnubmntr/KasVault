import { ambilSuhuKampus } from "@/lib/eksternal/cuaca";
import { problem } from "@/lib/api/problem";

type ResponsCuaca = {
  data: {
    temperature_2m: number;
  };
};

export async function GET(): Promise<Response> {
  const temperature = await ambilSuhuKampus();

  if (temperature === null) {
    return problem({
      status: 503,
      title: "Layanan cuaca tidak tersedia",
      detail: "Data suhu kampus sementara tidak tersedia.",
    });
  }

  const body: ResponsCuaca = {
    data: {
      temperature_2m: temperature,
    },
  };

  return Response.json(body);
}
