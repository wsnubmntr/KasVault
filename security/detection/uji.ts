// Skenario serangan terkendali untuk lingkungan kasvault-aman saja.
//   npx tsx security/detection/uji.ts siapkan    akun dan data sintetis contoh.test
//   npx tsx security/detection/uji.ts serang     empat skenario yang harus memicu peringatan
//   npx tsx security/detection/uji.ts wajar      lalu lintas normal yang tidak boleh memicu
//   npx tsx security/detection/uji.ts kendali    pemeriksaan port, TLS, dan segmentasi
import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const RAHASIA =
  process.env.KASVAULT_RAHASIA ?? join(homedir(), ".kasvault-secrets", "deploy");
const BERKAS_AKUN = join(RAHASIA, "akun-uji.json");
const ADMIN = "bendahara@contoh.test";
const ANI = "ani@contoh.test";
const BUDI = "budi@contoh.test";

export function jalankan(args: string[], input?: string): string {
  try {
    return execFileSync("docker", args, {
      encoding: "utf8",
      input,
      stdio: ["pipe", "pipe", "pipe"],
    });
  } catch (error) {
    const { stdout = "", stderr = "" } = error as {
      stdout?: string;
      stderr?: string;
    };
    return `${stdout}${stderr}`;
  }
}

export const sql = (teks: string) =>
  jalankan(
    ["exec", "-i", "kv-basisdata", "psql", "-U", "kasvault_owner", "-d", "kasvault", "-v", "ON_ERROR_STOP=1", "-At"],
    teks
  ).trim();

// Permintaan HTTPS dari container uji, dengan pemeriksaan sertifikat tetap aktif.
export function minta(
  dari: "kv-penyerang" | "kv-warga",
  metode: string,
  jalur: string,
  opsi: { sesi?: string; body?: unknown } = {}
): { status: number; isi: string } {
  const hasil = jalankan(
    [
      "exec", "-i", dari, "curl", "-s", "-m", "15", "--cacert", "/ca.crt",
      "--connect-to", "localhost:443:gerbang:443", "-X", metode,
      "-H", "Origin: https://localhost", "-H", "Content-Type: application/json",
      ...(opsi.sesi ? ["-b", `/tmp/${opsi.sesi}`, "-c", `/tmp/${opsi.sesi}`] : []),
      ...(opsi.body === undefined ? [] : ["--data-binary", "@-"]),
      "-w", "\n%{http_code}", `https://localhost${jalur}`,
    ],
    opsi.body === undefined ? undefined : JSON.stringify(opsi.body)
  );
  const batas = hasil.lastIndexOf("\n");
  return { status: Number(hasil.slice(batas + 1)), isi: hasil.slice(0, batas) };
}

export function masuk(
  dari: "kv-penyerang" | "kv-warga",
  email: string,
  password: string
): number {
  return minta(dari, "POST", "/api/auth/sign-in/email", {
    sesi: email,
    body: { email, password },
  }).status;
}

export const akun = (): Record<string, string> =>
  JSON.parse(readFileSync(BERKAS_AKUN, "utf8"));

const jeda = (ms: number) => new Promise((selesai) => setTimeout(selesai, ms));

function siapkan() {
  if (!existsSync(BERKAS_AKUN)) {
    const sandi = Object.fromEntries(
      [ADMIN, ANI, BUDI].map((email) => [email, randomBytes(12).toString("hex")])
    );
    writeFileSync(BERKAS_AKUN, JSON.stringify(sandi), { mode: 0o600 });
  }

  for (const [email, password] of Object.entries(akun())) {
    const { status } = minta("kv-warga", "POST", "/api/auth/sign-up/email", {
      body: { email, password, name: email.split("@")[0] },
    });
    console.log(`daftar ${email}: ${status}`);
  }

  console.log(
    sql(`UPDATE "User" SET role='ADMIN' WHERE email='${ADMIN}';
INSERT INTO "Kas" (nama, periode, "saldoAwal")
  SELECT 'Kas Uji ' || n, '2026/2027', 1000000 FROM generate_series(1, 7) n
  WHERE NOT EXISTS (SELECT 1 FROM "Kas");
INSERT INTO "KasAnggota" ("kasId", "userId")
  SELECT (SELECT min(id) FROM "Kas"), id FROM "User" WHERE email='${ANI}'
  ON CONFLICT DO NOTHING;
INSERT INTO "Transaksi" (jenis, deskripsi, kategori, jumlah, "nomorBukti", "kasId", tanggal)
  SELECT 'PEMASUKAN', 'Iuran uji ' || n, 'Iuran', 50000, 'UJI-' || n, (SELECT min(id) FROM "Kas"), now()
  FROM generate_series(1, 20) n ON CONFLICT DO NOTHING;`)
  );
}

async function serang() {
  const sandi = akun();

  console.log("S1 tebak sandi:", Array.from({ length: 6 }, () =>
    masuk("kv-penyerang", BUDI, "tebakan-yang-salah")).join(" "));

  await jeda(61_000);
  const gagal = Array.from({ length: 4 }, () =>
    masuk("kv-penyerang", ANI, "tebakan-yang-salah"));
  console.log("S2 tebakan berhasil:", gagal.join(" "), masuk("kv-penyerang", ANI, sandi[ANI]));

  const ids = sql(`SELECT id FROM "Kas" ORDER BY id`).split("\n").slice(1);
  console.log("S3 enumerasi Kas:", ids.map((id) =>
    minta("kv-penyerang", "GET", `/api/v1/kas/${id}`, { sesi: ANI }).status).join(" "));

  console.log("S4 payload injeksi:", [
    "%27%20OR%20%271%27%3D%271",
    "%27%20UNION%20SELECT%20password%20FROM%20%22Account%22--",
    "%3Cscript%3Ealert(1)%3C/script%3E",
  ].map((muatan) =>
    minta("kv-penyerang", "GET", `/api/v1/kas?nama=${muatan}`, { sesi: ANI }).status).join(" "));
}

async function wajar() {
  const sandi = akun();

  console.log("N1 salah ketik tiga kali:", Array.from({ length: 3 }, () =>
    masuk("kv-warga", ADMIN, "salah-ketik-sandi")).join(" "), masuk("kv-warga", ADMIN, sandi[ADMIN]));
  console.log("N2 pencarian wajar:", [
    "nama=Union%20Mahasiswa", "nama=Kas%20Select%20Committee", "nama=Dana%20--%20Cadangan",
    "nama=Kas%20A%20or%20B", "nama=O%27Brien",
  ].map((kueri) =>
    minta("kv-warga", "GET", `/api/v1/kas?${kueri}`, { sesi: ADMIN }).status).join(" "));
  console.log("N3 admin membuka semua Kas:", sql(`SELECT id FROM "Kas" ORDER BY id`)
    .split("\n").map((id) => minta("kv-warga", "GET", `/api/v1/kas/${id}`, { sesi: ADMIN }).status).join(" "));
}

function kendali() {
  const uji = (judul: string, args: string[]) =>
    console.log(`\n### ${judul}\n${jalankan(args).trim()}`);
  const dari = (...args: string[]) => ["exec", "kv-penyerang", ...args];

  uji("Port gerbang dari jaringan klien", dari("nmap", "-Pn", "-sT", "-p-", "--min-rate", "2000", "-T4", "gerbang"));
  uji("Nama layanan dalam tidak dikenal klien", dari("sh", "-c",
    "for h in aplikasi basisdata log; do getent hosts $h || echo \"$h: tidak ditemukan\"; done"));
  const ip = (nama: string, jaringan: string) => jalankan(["inspect", "-f",
    `{{(index .NetworkSettings.Networks "kasvault-aman_${jaringan}").IPAddress}}`, nama]).trim();
  uji("Akses langsung ke alamat IP layanan dalam", dari("nmap", "-Pn", "-sT", "-p", "3000,5432",
    ip("kv-aplikasi", "aplikasi"), ip("kv-basisdata", "data")));
  uji("Jaringan setiap container", ["inspect", "-f",
    "{{.Name}}: {{range $n, $_ := .NetworkSettings.Networks}}{{$n}} {{end}}", "kv-gerbang", "kv-aplikasi", "kv-basisdata"]);
  uji("Sifat internal jaringan", ["network", "inspect", "-f", "{{.Name}}: internal={{.Internal}}",
    "kasvault-aman_tepi", "kasvault-aman_aplikasi", "kasvault-aman_data"]);
  uji("Aplikasi tidak dapat ke internet, kecuali dua layanan yang diizinkan", ["exec", "kv-aplikasi", "node", "-e",
    `(async()=>{for(const u of ["https://1.1.1.1","https://example.com","http://gerbang:3001/lain",process.env.KURS_API_URL+"?base=USD&symbols=IDR",process.env.CUACA_API_URL+"?latitude=-6.2&longitude=106.8&current=temperature_2m"])await fetch(u,{signal:AbortSignal.timeout(6000)}).then(r=>console.log(r.status,u),e=>console.log("GAGAL",u,e.cause?.code??e.name))})()`]);
  uji("Jalur keluar tidak dapat dipakai klien", dari("nmap", "-Pn", "-sT", "-p", "3000,3001", "gerbang"));
  uji("Gerbang tidak dapat mencapai basis data", ["exec", "kv-gerbang", "nmap", "-Pn", "-sT", "-p", "5432", ip("kv-basisdata", "data")]);
  uji("Versi TLS yang diterima", dari("nmap", "-Pn", "-p", "443", "--script", "ssl-enum-ciphers", "gerbang"));
  for (const versi of ["tls1", "tls1_1", "tls1_2", "tls1_3"]) {
    uji(`Koneksi ${versi}`, dari("sh", "-c",
      `openssl s_client -connect gerbang:443 -CAfile /ca.crt -servername localhost -${versi} -cipher 'ALL:@SECLEVEL=0' </dev/null 2>&1 | grep -E 'Protocol *:|New, |Verif|alert' | sort -u`));
  }
  uji("HTTP dialihkan ke HTTPS, dan HSTS terpasang", dari("sh", "-c",
    "curl -sI http://gerbang/kas | head -5; curl -sI --cacert /ca.crt --connect-to localhost:443:gerbang:443 https://localhost/masuk | grep -iE '^HTTP|strict|content-security|x-frame|server'"));
  uji("Port yang dibuka di komputer", ["ps", "--filter", "name=kv-", "--format", "{{.Names}}: {{.Ports}}"]);
  uji("Aturan firewall yang aktif", ["exec", "kv-gerbang", "nft", "list", "ruleset"]);
  uji("Hak basis data milik aplikasi", ["exec", "kv-aplikasi", "node", "-e",
    `const{Client}=require("pg");(async()=>{const c=new Client({connectionString:process.env.DATABASE_URL});await c.connect();for(const q of ['SELECT count(*) FROM "Kas"','DROP TABLE "Kas"','SELECT count(*) FROM pg_authid'])await c.query(q).then(()=>console.log("BOLEH  "+q),e=>console.log("DITOLAK "+q+" -> "+e.message));await c.end()})()`]);
  uji("Jam antar-container (UTC)", ["run", "--rm", "kasvault-alat", "date", "-u", "+%FT%TZ"]);
  for (const nama of ["kv-gerbang", "kv-aplikasi", "kv-basisdata", "kv-log"]) {
    console.log(`${nama}: ${jalankan(["exec", nama, "date", "-u", "+%FT%TZ"]).trim()}`);
  }
}

async function utama() {
  const perintah = process.argv[2];

  if (perintah === "siapkan") siapkan();
  else if (perintah === "serang") await serang();
  else if (perintah === "wajar") await wajar();
  else if (perintah === "kendali") kendali();
  else throw new Error("Perintah: siapkan | serang | wajar | kendali");
}

if (require.main === module) utama().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
