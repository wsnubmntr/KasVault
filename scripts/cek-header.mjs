// Memeriksa security headers. Keluar dengan kode 1 bila ada yang hilang.
// Pakai: node scripts/cek-header.mjs (atau TARGET=http://localhost:3100/ ...)
const res = await fetch(process.env.TARGET ?? "http://localhost:3000/");

const wajib = [
  "content-security-policy",
  "x-content-type-options",
  "referrer-policy",
  "permissions-policy",
];

let gagal = 0;

for (const header of wajib) {
  const ada = res.headers.has(header);
  console.log(`${ada ? "OK    " : "HILANG"} ${header}`);
  if (!ada) gagal++;
}

if (res.headers.has("x-powered-by")) {
  console.log(`BOCOR  x-powered-by: ${res.headers.get("x-powered-by")}`);
  gagal++;
}

process.exitCode = gagal ? 1 : 0;
