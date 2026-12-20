import { prisma } from "../lib/prisma";
import { isiDataUji } from "../tests/fixture";

isiDataUji()
  .then(() =>
    console.log("Seed uji selesai: 3 akun, 2 Kas, dan 2 transaksi sintetis.")
  )
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
