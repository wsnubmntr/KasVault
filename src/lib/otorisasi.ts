export type RoleAplikasi = "ADMIN" | "PENGGUNA";

export type PenggunaAplikasi = {
  id: string;
  email: string;
  name: string;
  role: RoleAplikasi;
};

export type SesiAplikasi = {
  session: {
    id: string;
    userId: string;
  };
  user: PenggunaAplikasi;
};

// Matriks akses: satu-satunya sumber izin. Izin yang tidak tercantum ditolak.
// Salinan untuk pembaca ada di docs/keamanan.md.
const IZIN = {
  "kas:lihat": ["PENGGUNA", "ADMIN"],
  "kas:kelola-semua": ["ADMIN"],
  "kas:buat": ["ADMIN"],
  "kas:ubah": ["ADMIN"],
  "kas:hapus": ["ADMIN"],
  "kas:kelola-anggota": ["ADMIN"],
  "transaksi:lihat": ["PENGGUNA", "ADMIN"],
  "transaksi:buat": ["PENGGUNA", "ADMIN"],
  "transaksi:ubah": ["ADMIN"],
  "transaksi:hapus": ["ADMIN"],
  "tujuan:buat": ["ADMIN"],
  "pengguna:lihat": ["ADMIN"],
} as const satisfies Record<string, readonly RoleAplikasi[]>;

export type Izin = keyof typeof IZIN;

export function boleh(
  pengguna: Pick<PenggunaAplikasi, "role">,
  izin: Izin
): boolean {
  // Object.hasOwn menjaga deny by default bila izin datang dari kode tanpa tipe.
  return (
    Object.hasOwn(IZIN, izin) &&
    (IZIN[izin] as readonly RoleAplikasi[]).includes(pengguna.role)
  );
}

// Cakupan objek: selain ADMIN, hanya Kas yang diikuti lewat KasAnggota.
// Hasilnya wajib digabungkan ke klausa `where` setiap kueri Kas.
export function cakupanKas(
  pengguna: Pick<PenggunaAplikasi, "id" | "role">
) {
  return boleh(pengguna, "kas:kelola-semua")
    ? {}
    : { anggota: { some: { userId: pengguna.id } } };
}

// Transaksi mengikuti cakupan Kas induknya.
export function cakupanTransaksi(
  pengguna: Pick<PenggunaAplikasi, "id" | "role">
) {
  return { kas: cakupanKas(pengguna) };
}

export function normalisasiRole(role: unknown): RoleAplikasi | null {
  if (role === "ADMIN" || role === "PENGGUNA") {
    return role;
  }

  return null;
}

function objekRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export function normalisasiIdentitasBetterAuth(
  nilai: unknown
): SesiAplikasi | null {
  if (!objekRecord(nilai)) {
    return null;
  }

  const session = nilai.session;
  const user = nilai.user;

  if (!objekRecord(session) || !objekRecord(user)) {
    return null;
  }

  if (
    typeof session.id !== "string" ||
    typeof session.userId !== "string" ||
    typeof user.id !== "string" ||
    typeof user.email !== "string" ||
    typeof user.name !== "string"
  ) {
    return null;
  }

  const role = normalisasiRole(user.role);

  if (!role) {
    return null;
  }

  return {
    session: {
      id: session.id,
      userId: session.userId,
    },
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      role,
    },
  };
}
