"use server";

import { z } from "zod";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { isAPIError } from "better-auth/api";

import { auth } from "@/lib/auth";
import { skemaRegistrasi } from "@/lib/skema";
import type { StatusForm } from "@/lib/status-form";

export async function registrasi(
  _sebelumnya: StatusForm,
  formData: FormData
): Promise<StatusForm> {
  const name = formData.get("name");
  const email = formData.get("email");
  const password = formData.get("password");
  const confirmPassword = formData.get("confirmPassword");

  if (
    typeof name !== "string" ||
    typeof email !== "string" ||
    typeof password !== "string" ||
    typeof confirmPassword !== "string"
  ) {
    return {
      pesan: "Data registrasi tidak valid.",
    };
  }

  const hasil = skemaRegistrasi.safeParse({
    name,
    email,
    password,
    confirmPassword,
  });

  if (!hasil.success) {
    return {
      galat: z.flattenError(hasil.error).fieldErrors,
      pesan: "Periksa kembali data registrasi.",
    };
  }

  try {
    await auth.api.signUpEmail({
      body: {
        name: hasil.data.name,
        email: hasil.data.email,
        password: hasil.data.password,
      },
      headers: await headers(),
    });
  } catch (error) {
    if (isAPIError(error) && error.statusCode < 500) {
      return {
        pesan: "Registrasi gagal. Periksa data Anda dan coba kembali.",
      };
    }

    console.error("registrasi gagal:", error);
    return {
      pesan: "Layanan registrasi sedang bermasalah. Silakan coba lagi.",
    };
  }

  // Better Auth langsung membuat sesi setelah pendaftaran. redirect() berada
  // di luar try agar tidak tertangkap catch.
  redirect("/");
}
