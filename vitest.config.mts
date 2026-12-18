import { config as loadDotenv } from "dotenv";
import { resolve } from "node:path";
import { defineConfig } from "vitest/config";
import tsconfigPaths from "vite-tsconfig-paths";

const loadedEnv = loadDotenv({
  path: resolve(process.cwd(), ".env.test"),
  override: true,
  quiet: true,
});

if (loadedEnv.error || !loadedEnv.parsed?.DATABASE_URL) {
  throw new Error(
    "API integration tests require DATABASE_URL in .env.test; no other environment file is used."
  );
}

const databaseUrl = loadedEnv.parsed.DATABASE_URL;
let parsedUrl: URL;

try {
  parsedUrl = new URL(databaseUrl);
} catch {
  throw new Error(
    "DATABASE_URL in .env.test must be a valid PostgreSQL URL; its value is not displayed."
  );
}

const databaseName = decodeURIComponent(
  parsedUrl.pathname.replace(/^\/+/, "")
);

if (
  !["postgres:", "postgresql:"].includes(parsedUrl.protocol) ||
  databaseName !== "produk_test"
) {
  throw new Error(
    "Refusing to run API integration tests: .env.test must target the PostgreSQL database produk_test."
  );
}

if (parsedUrl.username !== "kasvault_test") {
  throw new Error(
    "Refusing to run API integration tests: .env.test must use the PostgreSQL user kasvault_test."
  );
}

process.env.DATABASE_URL = databaseUrl;

export default defineConfig({
  plugins: [tsconfigPaths()],
  envDir: false,
  test: {
    environment: "node",
    include: ["tests/vitest/**/*.test.{js,mjs,ts,tsx}"],
    fileParallelism: false,
    unstubGlobals: true,
  },
});
