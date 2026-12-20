import { existsSync, readFileSync } from "node:fs";
import { parse } from "dotenv";
import { defineConfig } from "vitest/config";
import tsconfigPaths from "vite-tsconfig-paths";

// Hanya .env.test yang dibaca, sehingga nilai dari .env tidak pernah terbawa.
// Di CI berkas ini tidak ada dan nilainya berasal dari environment.
const envUji = existsSync(".env.test")
  ? parse(readFileSync(".env.test"))
  : {};

export default defineConfig({
  plugins: [tsconfigPaths()],
  envDir: false,
  test: {
    unstubGlobals: true,
    coverage: {
      provider: "v8",
      include: [
        "src/lib/**/*.ts",
        "src/app/**/actions.ts",
        "src/app/**/route.ts",
      ],
      reporter: ["text", "html"],
      thresholds: { lines: 70, branches: 60 },
    },
    projects: [
      {
        extends: true,
        test: {
          name: "unit",
          include: ["tests/vitest/**/*.test.ts"],
        },
      },
      {
        extends: true,
        test: {
          name: "integrasi",
          include: ["tests/integrasi/**/*.test.ts"],
          env: envUji,
          setupFiles: ["./tests/setup-integrasi.ts"],
          // Semua berkas memakai satu basis data.
          fileParallelism: false,
        },
      },
    ],
  },
});
