import { z } from "zod";
import { catatKejadian } from "@/lib/log-keamanan";
import { skemaId } from "@/lib/skema";

type ProblemOptions = {
  status: number;
  title: string;
  type?: string;
  detail?: string;
  instance?: string;
  extensions?: Record<string, unknown>;
};

export function problem({
  status,
  title,
  type = "about:blank",
  detail,
  instance,
  extensions = {},
}: ProblemOptions): Response {
  return Response.json(
    {
      ...extensions,
      type,
      title,
      status,
      ...(detail === undefined ? {} : { detail }),
      ...(instance === undefined ? {} : { instance }),
    },
    {
      status,
      headers: {
        "Content-Type": "application/problem+json",
      },
    }
  );
}

export function belumMasuk(): Response {
  return problem({
    status: 401,
    title: "Autentikasi diperlukan",
    detail: "Silakan masuk terlebih dahulu.",
  });
}

export function aksesDitolak(
  detail: string,
  kejadian: { userId: string; rute: string }
): Response {
  catatKejadian("akses_ditolak", kejadian);

  return problem({
    status: 403,
    title: "Akses ditolak",
    detail,
  });
}

export function galatValidasi(
  error: z.ZodError,
  status = 422
): Response {
  const flattened = z.flattenError(error);

  return problem({
    status,
    title: "Permintaan tidak valid",
    detail: "Satu atau lebih nilai tidak memenuhi aturan validasi.",
    extensions: {
      errors: {
        ...flattened.fieldErrors,
        ...(flattened.formErrors.length > 0
          ? { _form: flattened.formErrors }
          : {}),
      },
    },
  });
}

type HasilBaca<T> =
  | { success: true; data: T }
  | { success: false; response: Response };

export async function bacaJson<T extends z.ZodType>(
  request: Request,
  schema: T
): Promise<HasilBaca<z.output<T>>> {
  let body: unknown;

  try {
    body = await request.json();
  } catch (error) {
    if (!(error instanceof SyntaxError)) {
      throw error;
    }

    return {
      success: false,
      response: problem({
        status: 400,
        title: "JSON tidak valid",
        detail: "Body request harus berisi JSON yang valid.",
      }),
    };
  }

  const hasil = schema.safeParse(body);

  if (!hasil.success) {
    return {
      success: false,
      response: galatValidasi(hasil.error),
    };
  }

  return {
    success: true,
    data: hasil.data,
  };
}

export async function bacaId(
  params: Promise<{ id: string }>
): Promise<HasilBaca<number>> {
  const { id } = await params;
  const hasil = skemaId.safeParse(id);

  if (!hasil.success) {
    return {
      success: false,
      response: galatValidasi(hasil.error, 400),
    };
  }

  return {
    success: true,
    data: hasil.data,
  };
}
