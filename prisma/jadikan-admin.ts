import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client";

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }),
});

async function main() {
  const email = process.argv[2]?.trim().toLowerCase();

  if (!email) {
    throw new Error("Pakai: npx tsx prisma/jadikan-admin.ts <email>");
  }

  const ada = await prisma.user.findUnique({
    where: { email },
    select: { id: true },
  });

  if (!ada) {
    throw new Error(
      `Akun ${email} tidak ditemukan. Daftarkan dulu melalui /registrasi.`
    );
  }

  const pengguna = await prisma.user.update({
    where: { email },
    data: { role: "ADMIN" },
    select: { email: true, role: true },
  });

  console.log("Peran diperbarui:", pengguna);
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
