import { createHash, KeyObject, sign, verify } from "node:crypto";

export const ALGORITMA = "Ed25519";
const KONTEKS = "KasVault:Laporan:v1";

export type StatusKunci = "aktif" | "pensiun" | "dicabut";

export type KunciPublik = {
  kid: string;
  status: StatusKunci;
  publik: KeyObject;
};

export type DokumenBertandaTangan = {
  versi: 1;
  algoritma: typeof ALGORITMA;
  kid: string;
  isi: unknown;
  tandaTangan: string;
};

export type HasilVerifikasi =
  | { sah: true; kid: string; statusKunci: StatusKunci }
  | {
      sah: false;
      alasan: "kunci-tidak-dikenal" | "kunci-dicabut" | "tanda-tangan-salah";
    };

// JSON dengan urutan kunci tetap, agar isi yang sama selalu menghasilkan byte
// yang sama walau berkasnya disimpan ulang dengan susunan berbeda.
export function kanonis(nilai: unknown): string {
  if (Array.isArray(nilai)) {
    return `[${nilai.map(kanonis).join(",")}]`;
  }

  if (typeof nilai === "object" && nilai !== null) {
    const isi = nilai as Record<string, unknown>;

    return `{${Object.keys(isi)
      .sort()
      .map((kunci) => `${JSON.stringify(kunci)}:${kanonis(isi[kunci])}`)
      .join(",")}}`;
  }

  return JSON.stringify(nilai);
}

// Konteks dan kid ikut ditandatangani, sehingga tanda tangan tidak dapat
// dipindahkan ke jenis dokumen atau kunci lain.
function pesan(kid: string, isi: unknown): Buffer {
  return Buffer.from(`${KONTEKS}\n${kid}\n${kanonis(isi)}`, "utf8");
}

export function hitungKid(publik: KeyObject): string {
  return createHash("sha256")
    .update(publik.export({ type: "spki", format: "der" }))
    .digest("hex")
    .slice(0, 16);
}

export function tandaTangani(
  isi: unknown,
  kunci: { kid: string; privat: KeyObject }
): DokumenBertandaTangan {
  // Nilai seperti Date diubah lebih dulu menjadi bentuk JSON-nya.
  const isiJson: unknown = JSON.parse(JSON.stringify(isi));

  return {
    versi: 1,
    algoritma: ALGORITMA,
    kid: kunci.kid,
    isi: isiJson,
    tandaTangan: sign(null, pesan(kunci.kid, isiJson), kunci.privat).toString(
      "base64"
    ),
  };
}

export function verifikasi(
  dokumen: Pick<DokumenBertandaTangan, "kid" | "isi" | "tandaTangan">,
  daftar: KunciPublik[]
): HasilVerifikasi {
  const kunci = daftar.find(({ kid }) => kid === dokumen.kid);

  if (!kunci) {
    return { sah: false, alasan: "kunci-tidak-dikenal" };
  }

  if (kunci.status === "dicabut") {
    return { sah: false, alasan: "kunci-dicabut" };
  }

  const cocok = verify(
    null,
    pesan(dokumen.kid, dokumen.isi),
    kunci.publik,
    Buffer.from(dokumen.tandaTangan, "base64")
  );

  return cocok
    ? { sah: true, kid: kunci.kid, statusKunci: kunci.status }
    : { sah: false, alasan: "tanda-tangan-salah" };
}
