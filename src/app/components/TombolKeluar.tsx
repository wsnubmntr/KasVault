import { keluar } from "../masuk/actions";

export default function TombolKeluar({
  className = "rounded-xl px-4 py-3 text-sm font-semibold text-red-600 transition hover:bg-red-50",
}: {
  className?: string;
}) {
  return (
    <form action={keluar}>
      <button type="submit" className={className}>
        Keluar
      </button>
    </form>
  );
}
