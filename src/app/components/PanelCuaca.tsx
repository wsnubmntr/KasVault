import { ambilSuhuKampusTercache } from "@/lib/eksternal/cuaca-cache";

function CuacaTidakTersedia() {
  return (
    <section
      aria-labelledby="cuaca-title"
      className="mb-8 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
    >
      <h2 id="cuaca-title" className="text-lg font-bold text-slate-900">
        Suhu Kampus
      </h2>
      <p role="status" className="mt-2 text-sm text-slate-600">
        Data suhu kampus belum tersedia. Katalog tetap dapat digunakan.
      </p>
    </section>
  );
}

export function PanelCuacaLoading() {
  return (
    <section
      role="status"
      aria-label="Memuat suhu kampus"
      className="mb-8 animate-pulse rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
    >
      <div className="h-6 w-36 rounded-lg bg-slate-200" />
      <div className="mt-4 h-8 w-24 rounded-lg bg-slate-200" />
    </section>
  );
}

export default async function PanelCuaca() {
  let suhu: number | null;

  try {
    suhu = await ambilSuhuKampusTercache();
  } catch (error) {
    console.error("Panel suhu kampus gagal dimuat.", error);
    suhu = null;
  }

  if (suhu === null) {
    return <CuacaTidakTersedia />;
  }

  return (
    <section
      aria-labelledby="cuaca-title"
      className="mb-8 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
    >
      <h2 id="cuaca-title" className="text-lg font-bold text-slate-900">
        Suhu Kampus
      </h2>
      <p className="mt-3 text-2xl font-bold tracking-tight text-slate-900">
        {suhu.toFixed(1)} °C
      </p>
      <p className="mt-2 text-sm text-slate-600">
        Suhu udara saat ini di sekitar kampus.
      </p>
    </section>
  );
}
