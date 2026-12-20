"use server";

import { z } from "zod";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { isAPIError } from "better-auth/api";
import { auth } from "@/lib/auth";
import { skemaMasuk } from "@/lib/skema";
import type { StatusForm } from "@/lib/status-form";

export async function masuk(
  _sebelumnya: StatusForm,
  formData: FormData
): Promise<StatusForm> {
  const hasil = skemaMasuk.safeParse(Object.fromEntries(formData));

  if (!hasil.success) {
    return {
      galat: z.flattenError(hasil.error).fieldErrors,
      pesan: "Periksa kembali data login.",
    };
  }

  const { email, kataSandi } = hasil.data;

  try {
    await auth.api.signInEmail({
      body: {
        email,
        password: kataSandi,
      },
      headers: await headers(),
    });
  } catch (error) {
    if (isAPIError(error) && error.statusCode === 429) {
      return {
        pesan: "Terlalu banyak percobaan masuk. Coba lagi dalam satu menit.",
      };
    }

    // Pesan netral hanya untuk penolakan Better Auth; gangguan server
    // (misalnya database mati) tidak disamarkan sebagai salah kata sandi.
    if (isAPIError(error) && error.statusCode < 500) {
      return { pesan: "Email atau kata sandi salah." };
    }

    console.error("masuk gagal:", error);
    return { pesan: "Layanan masuk sedang bermasalah. Silakan coba lagi." };
  }

  redirect("/");
}

export async function keluar(): Promise<void> {
  try {
    await auth.api.signOut({
      headers: await headers(),
    });
  } catch {
    throw new Error("Logout gagal. Silakan coba kembali.");
  }

  redirect("/masuk");
}
