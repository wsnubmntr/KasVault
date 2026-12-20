// Aturan deteksi. Versi 1 adalah aturan awal; versi 2 hasil penyetelan
// berdasarkan false positive pada security/alerts-analysis.md.
const MENIT = 60_000;

const POLA_INJEKSI = {
  1: /union|select|\bor\b|--|<|\.\./i,
  2: /'\s*(or|and)\s+['\d]|\bunion\s+(all\s+)?select\b|<\s*script|\bon\w+\s*=|\.\.\//i,
};

const AMBANG_TEBAK = { 1: 3, 2: 5 };

function uraikanUri(uri) {
  try {
    return decodeURIComponent(uri.replaceAll("+", " "));
  } catch {
    return uri;
  }
}

// Mengubah satu baris log terpusat menjadi kejadian, atau null.
export function bacaKejadian(baris) {
  try {
    const { diterima, layanan, pesan } = JSON.parse(baris);
    const isi = JSON.parse(pesan.trim());

    return typeof isi.jenis === "string"
      ? { ...isi, layanan, ms: Date.parse(isi.waktu ?? diterima) }
      : null;
  } catch {
    return null;
  }
}

export function buatDetektor(versi = 2) {
  const riwayat = new Map();
  const terakhir = new Map();

  // Menyimpan kejadian per kunci dalam jendela waktu.
  function kumpulkan(kunci, kejadian, jendela) {
    const daftar = (riwayat.get(kunci) ?? []).filter(
      ({ ms }) => kejadian.ms - ms < jendela
    );
    daftar.push(kejadian);
    riwayat.set(kunci, daftar);
    return daftar;
  }

  // Satu peringatan per sumber setiap lima menit, agar tidak membanjir.
  function peringatkan(aturan, tingkat, sumber, kejadian, bukti) {
    const kunci = `${aturan}|${sumber}`;

    if (kejadian.ms - (terakhir.get(kunci) ?? -Infinity) < 5 * MENIT) {
      return [];
    }

    terakhir.set(kunci, kejadian.ms);
    return [
      {
        waktu: new Date(kejadian.ms).toISOString(),
        aturan,
        tingkat,
        sumber,
        bukti,
      },
    ];
  }

  return function periksa(kejadian) {
    const { jenis } = kejadian;

    if (jenis === "login_gagal" || jenis === "login_dibatasi") {
      const sumber = `${kejadian.ip} ${kejadian.email}`;
      const daftar = kumpulkan(`gagal|${sumber}`, kejadian, 5 * MENIT);
      const semenit = daftar.filter(({ ms }) => kejadian.ms - ms < MENIT);

      return semenit.length >= AMBANG_TEBAK[versi]
        ? peringatkan("D1-tebak-sandi", "sedang", sumber, kejadian, {
            percobaanSemenit: semenit.length,
          })
        : [];
    }

    if (jenis === "login_berhasil") {
      const sumber = `${kejadian.ip} ${kejadian.email}`;
      const gagal = (riwayat.get(`gagal|${sumber}`) ?? []).filter(
        ({ ms }) => kejadian.ms - ms < 5 * MENIT
      );
      riwayat.delete(`gagal|${sumber}`);

      return gagal.length >= AMBANG_TEBAK[versi] - 1
        ? peringatkan("D2-ambil-alih-akun", "tinggi", sumber, kejadian, {
            gagalSebelumnya: gagal.length,
          })
        : [];
    }

    if (jenis === "akses_ditolak") {
      const daftar = kumpulkan(
        `tolak|${kejadian.userId}`,
        kejadian,
        MENIT
      );
      const objek = new Set(
        daftar.map(({ kasId, transaksiId }) => kasId ?? transaksiId)
      );
      objek.delete(undefined);

      return objek.size >= 5
        ? peringatkan("D3-enumerasi-objek", "tinggi", kejadian.userId, kejadian, {
            objekBerbeda: objek.size,
          })
        : [];
    }

    if (jenis === "permintaan") {
      const uri = uraikanUri(kejadian.uri);

      return POLA_INJEKSI[versi].test(uri)
        ? peringatkan("D4-payload-injeksi", "sedang", kejadian.ip, kejadian, {
            uri: uri.slice(0, 200),
            status: kejadian.status,
          })
        : [];
    }

    return [];
  };
}
