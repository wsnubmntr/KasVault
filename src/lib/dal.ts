import "server-only";

import { cache } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { auth } from "@/lib/auth";
import {
  normalisasiIdentitasBetterAuth,
  type SesiAplikasi,
} from "./otorisasi";

// Untuk Server Action dan Route Handler: tanpa sesi sah menghasilkan null.
export const ambilSesi = cache(async (): Promise<SesiAplikasi | null> => {
  const hasil = await auth.api.getSession({
    headers: await headers(),
  });

  return normalisasiIdentitasBetterAuth(hasil);
});

// Untuk halaman: tanpa sesi langsung dialihkan ke /masuk.
export async function sesiWajib(): Promise<SesiAplikasi> {
  const sesi = await ambilSesi();

  if (!sesi) {
    redirect("/masuk");
  }

  return sesi;
}
