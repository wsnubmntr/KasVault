const nomorBukti = `TRX-${Date.now()}`;

const nomorPertama = nomorBukti;
const nomorKedua = nomorBukti;

console.log("Nomor bukti pertama :", nomorPertama);
console.log("Nomor bukti kedua   :", nomorKedua);
console.log("Apakah duplikat?    :", nomorPertama === nomorKedua);
