import { skemaKas } from "../src/lib/skema";

const pengujian = [
  { nama: "Input kosong", data: { nama: "Kas Uji", periode: "2026/2027", saldoAwal: "" } },
  { nama: "Input huruf", data: { nama: "Kas Uji", periode: "2026/2027", saldoAwal: "abc123" } },
  { nama: "Input negatif", data: { nama: "Kas Uji", periode: "2026/2027", saldoAwal: "-5000" } },
  { nama: "Input normal", data: { nama: "Kas Uji", periode: "2026/2027", saldoAwal: "500000" } },
  { nama: "Melebihi batas", data: { nama: "Kas Uji", periode: "2026/2027", saldoAwal: "1500000000" } },
];

for (const item of pengujian) {
  const hasil = skemaKas.safeParse(item.data);
  console.log(item.nama, hasil.success ? "VALID" : "DITOLAK");
}

