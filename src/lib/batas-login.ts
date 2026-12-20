// Batas percobaan login per akun. Melengkapi rateLimit Better Auth, yang hanya
// berlaku untuk endpoint /api/auth dan tidak untuk auth.api pada Server Action.
// Disimpan di memori: hitungan hilang saat server dimulai ulang.
export const MAKS_PERCOBAAN = 5;
export const JENDELA_MS = 60_000;

const MAKS_ENTRI = 10_000;

type Hitungan = Map<string, { jumlah: number; berakhir: number }>;

// Next.js dapat memuat modul ini terpisah untuk Route Handler dan Server Action.
// globalThis membuat keduanya memakai hitungan yang sama.
const simpanan = globalThis as unknown as { hitunganLogin?: Hitungan };
const percobaan: Hitungan = (simpanan.hitunganLogin ??= new Map());

const kunci = (email: string) => email.trim().toLowerCase();

// Percobaan dihitung sebelum kata sandi diperiksa, agar permintaan serentak
// tidak lolos bersama-sama. Mengembalikan false bila batas terlampaui.
export function bolehMencobaLogin(email: string, sekarang = Date.now()) {
  const id = kunci(email);
  const catatan = percobaan.get(id);

  if (catatan && catatan.berakhir > sekarang) {
    catatan.jumlah += 1;
    return catatan.jumlah <= MAKS_PERCOBAAN;
  }

  if (percobaan.size >= MAKS_ENTRI) {
    for (const [lama, { berakhir }] of percobaan) {
      if (berakhir <= sekarang) percobaan.delete(lama);
    }
  }

  percobaan.set(id, { jumlah: 1, berakhir: sekarang + JENDELA_MS });
  return true;
}

export function hapusHitunganLogin(email: string) {
  percobaan.delete(kunci(email));
}
