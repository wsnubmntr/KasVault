import { describe, expect, it } from "vitest";

import { skemaKasBaru, skemaTransaksi } from "@/lib/skema";

const kas = {
  nama: "Kas Himpunan",
  periode: "2026/2027",
  saldoAwal: "500000.50",
};

describe("skemaKasBaru", () => {
  it.each([
    ["data lengkap", {}, {}],
    ["nama tepat 3 karakter", { nama: "abc" }, {}],
    ["nama tepat 100 karakter", { nama: "a".repeat(100) }, {}],
    ["saldo nol", { saldoAwal: "0" }, { saldoAwal: "0.00" }],
    ["nama dengan spasi di tepi", { nama: " abc " }, { nama: "abc" }],
  ])("menerima %s", (_, ubahan, hasil) => {
    expect(skemaKasBaru.parse({ ...kas, ...ubahan })).toEqual({
      ...kas,
      ...ubahan,
      ...hasil,
    });
  });

  it.each([
    ["nama 2 karakter", { nama: "ab" }, "nama"],
    ["nama 101 karakter", { nama: "a".repeat(101) }, "nama"],
    ["nama hanya spasi", { nama: "     " }, "nama"],
    ["periode kosong", { periode: undefined }, "periode"],
    ["saldo negatif", { saldoAwal: "-1" }, "saldoAwal"],
    ["saldo 11 digit", { saldoAwal: "10000000000" }, "saldoAwal"],
    ["saldo bertipe number", { saldoAwal: 500000 }, "saldoAwal"],
  ])("menolak %s pada field yang tepat", (_, ubahan, field) => {
    const hasil = skemaKasBaru.safeParse({ ...kas, ...ubahan });

    expect(hasil.error?.issues.map(({ path }) => path)).toEqual([[field]]);
  });

  it("menolak field tambahan (mass assignment)", () => {
    const hasil = skemaKasBaru.safeParse({ ...kas, id: 99 });

    expect(hasil.error?.issues).toMatchObject([
      { code: "unrecognized_keys", keys: ["id"] },
    ]);
  });
});

const transaksi = {
  description: "Iuran anggota",
  amount: "50000",
  type: "Pemasukan",
  category: "Iuran",
};

describe("skemaTransaksi", () => {
  it.each([
    ["Rp1", "1", 1],
    ["Rp100.000.000", "100000000", 100_000_000],
  ])("menerima jumlah %s", (_, amount, hasil) => {
    expect(skemaTransaksi.parse({ ...transaksi, amount }).amount).toBe(hasil);
  });

  it.each([
    ["jumlah nol", { amount: "0" }, "amount"],
    ["jumlah di atas batas", { amount: "100000001" }, "amount"],
    ["jumlah negatif", { amount: "-5" }, "amount"],
    ["nama 2 karakter", { description: "ab" }, "description"],
    ["jenis di luar pilihan", { type: "Pinjaman" }, "type"],
    ["kategori di luar pilihan", { category: "Pribadi" }, "category"],
  ])("menolak %s pada field yang tepat", (_, ubahan, field) => {
    const hasil = skemaTransaksi.safeParse({ ...transaksi, ...ubahan });

    expect(hasil.error?.issues.map(({ path }) => path)).toEqual([[field]]);
  });
});
