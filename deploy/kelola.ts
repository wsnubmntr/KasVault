// Pengelola lingkungan aman KasVault.
//   npx tsx deploy/kelola.ts siapkan     membuat rahasia, sertifikat, dan kunci di luar repositori
//   npx tsx deploy/kelola.ts naik        membangun dan menyalakan semua layanan
//   npx tsx deploy/kelola.ts turun       mematikan layanan, data tetap tersimpan
//   npx tsx deploy/kelola.ts cadangkan   membuat cadangan basis data terenkripsi
//   npx tsx deploy/kelola.ts uji-pulih <berkas.kvh>   memulihkan ke basis data sementara, lalu membandingkan
//   npx tsx deploy/kelola.ts pulihkan <berkas.kvh>    mengganti basis data yang dipakai aplikasi
//   npx tsx deploy/kelola.ts kunci-cadangan [rotasi | musnahkan <kid>]
//   npx tsx deploy/kelola.ts blokir <ip> | cabut-sesi <email> | ganti-sandi <email>
import { execFileSync, type StdioOptions } from "node:child_process";
import {
  createPublicKey,
  randomBytes,
} from "node:crypto";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

import { hashPassword } from "better-auth/crypto";

import { bacaDaftar, rotasiKunci } from "../src/lib/kripto/gudang-kunci";
import { enkripsiHibrida } from "../src/lib/kripto/hibrida";
import {
  bukaCadangan,
  daftarKunciCadangan,
  musnahkanKunciCadangan,
  rotasiKunciCadangan,
} from "../src/lib/kripto/kunci-cadangan";

const RAHASIA =
  process.env.KASVAULT_RAHASIA ?? join(homedir(), ".kasvault-secrets", "deploy");
const CADANGAN = join(RAHASIA, "cadangan");
const jalur = (...bagian: string[]) => join(RAHASIA, ...bagian);

function docker(args: string[], opsi: { input?: Buffer; stdio?: StdioOptions } = {}) {
  return execFileSync("docker", args, {
    maxBuffer: 512 * 1024 * 1024,
    stdio: ["pipe", "pipe", "inherit"],
    env: { ...process.env, KASVAULT_RAHASIA: RAHASIA, MSYS_NO_PATHCONV: "1" },
    ...opsi,
  });
}

const compose = (...args: string[]) =>
  docker(["compose", "-f", join(__dirname, "compose.yml"), ...args], {
    stdio: ["ignore", "inherit", "inherit"],
  });

const diBasisData = (args: string[], input?: Buffer) =>
  docker(["exec", "-i", "kv-basisdata", ...args], { input });

const acak = () => randomBytes(32).toString("base64url");

function siapkan() {
  if (existsSync(jalur("aplikasi.env"))) {
    console.log(`Rahasia sudah ada di ${RAHASIA}, tidak diubah.`);
    return;
  }

  for (const folder of ["tls", "kunci", "cadangan"]) {
    mkdirSync(jalur(folder), { recursive: true, mode: 0o700 });
  }

  const sandiOwner = acak();
  const sandiApp = acak();
  const sandiKunci = acak();
  const tulis = (nama: string, isi: Record<string, string>) =>
    writeFileSync(
      jalur(nama),
      Object.entries(isi)
        .map(([kunci, nilai]) => `${kunci}=${nilai}\n`)
        .join(""),
      { mode: 0o600, flag: "wx" }
    );

  tulis("basisdata.env", {
    POSTGRES_USER: "kasvault_owner",
    POSTGRES_PASSWORD: sandiOwner,
    POSTGRES_DB: "kasvault",
    APP_PASSWORD: sandiApp,
  });
  tulis("migrasi.env", {
    DATABASE_URL: `postgresql://kasvault_owner:${sandiOwner}@basisdata:5432/kasvault`,
  });
  tulis("aplikasi.env", {
    DATABASE_URL: `postgresql://kasvault_app:${sandiApp}@basisdata:5432/kasvault`,
    BETTER_AUTH_SECRET: acak(),
    BETTER_AUTH_URL: "https://localhost",
    KUNCI_SANDI: sandiKunci,
  });

  if (bacaDaftar(jalur("kunci")).length === 0) {
    rotasiKunci({ direktori: jalur("kunci"), sandi: sandiKunci });
  }

  // Di produksi, privat.pem dan sandinya dipindahkan ke media luring.
  const sandiCadangan = acak();
  writeFileSync(join(CADANGAN, "sandi.txt"), sandiCadangan, { mode: 0o600 });
  rotasiKunciCadangan(CADANGAN, sandiCadangan);

  docker(["build", "-q", "-t", "kasvault-alat", join(__dirname, "alat")]);
  docker([
    "run", "--rm", "-v", `${jalur("tls")}:/tls`, "-w", "/tls", "kasvault-alat", "sh", "-ec",
    `openssl ecparam -name prime256v1 -genkey -noout -out ca.key
     openssl req -x509 -new -key ca.key -sha256 -days 365 -subj "/CN=KasVault CA Lokal" -addext "basicConstraints=critical,CA:TRUE" -addext "keyUsage=critical,keyCertSign" -out ca.crt
     openssl ecparam -name prime256v1 -genkey -noout -out server.key
     openssl req -new -key server.key -subj "/CN=localhost" -out server.csr
     printf 'subjectAltName=DNS:localhost,DNS:gerbang,IP:127.0.0.1\\nextendedKeyUsage=serverAuth\\n' > ext
     openssl x509 -req -in server.csr -CA ca.crt -CAkey ca.key -CAcreateserial -sha256 -days 90 -extfile ext -out server.crt
     rm -f server.csr ext ca.srl`,
  ]);
  console.log(`Rahasia dibuat di ${RAHASIA}. Jangan pindahkan ke repositori.`);
}

function cadangkan(): string {
  const dump = diBasisData([
    "pg_dump", "-U", "kasvault_owner", "-d", "kasvault", "-Fc",
  ]);
  const nama = `kasvault-${new Date().toISOString().replace(/[:.]/g, "-")}.kvh`;
  const berkas = join(CADANGAN, nama);
  const publik = createPublicKey(readFileSync(join(CADANGAN, "publik.pem")));
  writeFileSync(berkas, enkripsiHibrida(dump, publik));
  console.log(`Cadangan: ${nama} (${dump.length} byte sebelum enkripsi)`);

  // Salinan kedua, misalnya folder pada diska lain atau folder tersinkron.
  const salinan = process.env.KASVAULT_SALINAN;

  if (salinan) {
    mkdirSync(salinan, { recursive: true });
    copyFileSync(berkas, join(salinan, nama));
    console.log(`Salinan: ${salinan}`);
  }

  return berkas;
}

const sandiCadangan = () =>
  readFileSync(join(CADANGAN, "sandi.txt"), "utf8").trim();

function bacaCadangan(berkas: string): Buffer {
  const { kid, isi } = bukaCadangan(
    CADANGAN,
    sandiCadangan(),
    readFileSync(berkas)
  );
  console.log(`Dibuka dengan kunci ${kid}.`);
  return isi;
}

const psql = (basisData: string, perintah: string) =>
  diBasisData(
    ["psql", "-U", "kasvault_owner", "-d", basisData, "-v", "ON_ERROR_STOP=1", "-At"],
    Buffer.from(perintah)
  ).toString().trim();

// Jumlah baris dan sidik isi setiap tabel, untuk membandingkan dua basis data.
const SIDIK = ["User", "Account", "Kas", "KasAnggota", "Transaksi"]
  .map((tabel) => `SELECT '${tabel} ' || count(*) || ' ' || md5(coalesce(string_agg(t::text, '|' ORDER BY t::text), '')) FROM "${tabel}" t;`)
  .join("\n");

function ujiPulih(berkas: string) {
  const dump = bacaCadangan(berkas);
  psql("postgres", "DROP DATABASE IF EXISTS kasvault_uji_pulih;");
  psql("postgres", "CREATE DATABASE kasvault_uji_pulih;");

  try {
    const mulai = Date.now();
    diBasisData(
      ["pg_restore", "-U", "kasvault_owner", "-d", "kasvault_uji_pulih", "--single-transaction", "--exit-on-error"],
      dump
    );
    const detik = ((Date.now() - mulai) / 1000).toFixed(1);
    const asal = psql("kasvault", SIDIK);
    const hasil = psql("kasvault_uji_pulih", SIDIK);
    console.log(`Waktu uji: ${new Date().toISOString()}\nLama pemulihan: ${detik} detik\n${hasil}`);

    if (asal !== hasil) {
      throw new Error("Isi hasil pemulihan berbeda dari basis data saat ini.");
    }

    console.log("Semua tabel identik dengan basis data asal.");
  } finally {
    psql("postgres", "DROP DATABASE IF EXISTS kasvault_uji_pulih;");
  }
}

async function gantiSandi(email: string) {
  const baru = randomBytes(15).toString("base64url");
  const hasil = psql(
    "kasvault",
    `\\set email ${email}
UPDATE "Account" SET password = '${await hashPassword(baru)}' WHERE "providerId" = 'credential' AND "userId" IN (SELECT id FROM "User" WHERE email = :'email');
DELETE FROM "Session" WHERE "userId" IN (SELECT id FROM "User" WHERE email = :'email');`
  );

  if (!hasil.startsWith("UPDATE 1")) {
    throw new Error("Akun tidak ditemukan.");
  }

  writeFileSync(jalur("sandi-sementara.txt"), `${email} ${baru}\n`, { mode: 0o600 });
  console.log(`Sandi diganti dan sesi dicabut. Sandi sementara: ${jalur("sandi-sementara.txt")}`);
}

function pulihkan(berkas: string) {
  const mulai = Date.now();
  // Dekripsi lebih dulu: cadangan yang rusak gagal sebelum data disentuh.
  const dump = bacaCadangan(berkas);

  docker(["stop", "kv-aplikasi"]);
  try {
    diBasisData(
      [
        "pg_restore", "-U", "kasvault_owner", "-d", "kasvault",
        "--clean", "--if-exists", "--single-transaction", "--exit-on-error",
      ],
      dump
    );
    // Sesi lama ikut terpulihkan dari cadangan, sehingga harus dicabut.
    psql("kasvault", 'DELETE FROM "Session";');
  } finally {
    docker(["start", "kv-aplikasi"]);
  }

  for (;;) {
    const sehat = docker([
      "inspect", "-f", "{{.State.Health.Status}}", "kv-aplikasi",
    ]).toString().trim();

    if (sehat === "healthy") break;
    if (Date.now() - mulai > 120_000) throw new Error("Aplikasi tidak kunjung sehat.");
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 500);
  }

  console.log(`Pulih dalam ${((Date.now() - mulai) / 1000).toFixed(1)} detik.`);
}

async function utama() {
const [perintah, nilai = "", tambahan = ""] = process.argv.slice(2);

  switch (perintah) {
    case "siapkan":
      siapkan();
      break;
    case "naik":
      siapkan();
      compose("up", "-d", "--build", "--wait");
      break;
    case "turun":
      compose("--profile", "uji", "down");
      break;
    case "cadangkan":
      cadangkan();
      break;
    case "pulihkan":
      pulihkan(nilai);
      break;
    case "blokir":
      if (!/^\d{1,3}(\.\d{1,3}){3}$/.test(nilai)) throw new Error("Alamat IPv4 tidak valid.");
      docker(["exec", "kv-gerbang", "nft", "add", "element", "inet", "kasvault", "blokir", `{ ${nilai} timeout 1h }`]);
      console.log(`${nilai} diblokir di firewall selama 1 jam.`);
      break;
    case "cabut-sesi":
      console.log(
        diBasisData(
          ["psql", "-U", "kasvault_owner", "-d", "kasvault", "-v", `email=${nilai}`],
          Buffer.from(`DELETE FROM "Session" WHERE "userId" IN (SELECT id FROM "User" WHERE email = :'email');\n`)
        ).toString().trim()
      );
      break;
    case "ganti-sandi":
      if (!/^[a-z0-9._-]+@[a-z0-9.-]+$/.test(nilai)) throw new Error("Email tidak valid.");
      await gantiSandi(nilai);
      break;
    case "kunci-cadangan":
      if (nilai === "rotasi") rotasiKunciCadangan(CADANGAN, sandiCadangan());
      else if (nilai === "musnahkan") musnahkanKunciCadangan(CADANGAN, tambahan);
      else if (nilai) throw new Error("Perintah: kunci-cadangan [rotasi | musnahkan <kid>]");
      console.table(daftarKunciCadangan(CADANGAN, sandiCadangan()));
      break;
    case "uji-pulih":
      ujiPulih(nilai);
      break;
    default:
      throw new Error("Perintah: siapkan | naik | turun | cadangkan | kunci-cadangan | uji-pulih | pulihkan | blokir | cabut-sesi | ganti-sandi");
  }
}

utama().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
