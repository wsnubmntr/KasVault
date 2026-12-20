import { z } from "zod";

export const MATA_UANG = ["USD", "EUR", "SGD", "JPY"] as const;

export const skemaKueriKurs = z.strictObject({
  dari: z.enum(MATA_UANG, { error: "Mata uang tidak didukung." }),
});

export const skemaResponsKurs = z.object({
  date: z.iso.date(),
  rates: z.object({ IDR: z.number().positive() }),
});

export type MataUang = (typeof MATA_UANG)[number];
export type Kurs = { dari: MataUang; ke: "IDR"; kurs: number; tanggal: string };
