import { randomUUID } from "node:crypto";

const nomorPertama = `TRX-${randomUUID()}`;
const nomorKedua = `TRX-${randomUUID()}`;

console.log("Nomor pertama :", nomorPertama);
console.log("Nomor kedua   :", nomorKedua);
console.log("Apakah duplikat?", nomorPertama === nomorKedua);
