
export const PESAN_BELUM_MASUK = "Silakan masuk terlebih dahulu.";
export const PESAN_DITOLAK = "Akses ditolak.";

export type StatusForm = {
  galat?: Record<string, string[] | undefined>;
  pesan?: string;
  nilai?: Record<string, string>;
};
