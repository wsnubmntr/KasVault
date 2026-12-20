import { execFileSync } from "node:child_process";
import { config } from "dotenv";

import { pastikanBasisDataUji } from "../tests/basis-data-uji";

// Mengosongkan produk_uji, menerapkan migrasi, lalu mengisi data sintetis.
// `override` mencegah DATABASE_URL lain dari terminal ikut terpakai.
config({ path: ".env.test", override: true, quiet: true });
pastikanBasisDataUji();

const jalankan = (...argumen: string[]) =>
  execFileSync(process.execPath, argumen, { stdio: "inherit" });

jalankan("node_modules/prisma/build/index.js", "migrate", "reset", "--force");
// Kondisi react-server membuat paket server-only dapat dimuat di luar Next.js.
jalankan("--conditions=react-server", "--import=tsx", "prisma/seed-uji.ts");
