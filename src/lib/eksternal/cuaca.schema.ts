import { z } from "zod";

export const skemaResponsCuaca = z.object({
  current: z.object({
    temperature_2m: z.number(),
  }),
});

export type ResponsCuaca = z.infer<typeof skemaResponsCuaca>;
