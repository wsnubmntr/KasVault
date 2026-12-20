import { expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/server", () => ({ connection: vi.fn() }));
vi.mock("../../lib/prisma", () => ({ prisma: { $queryRaw: vi.fn() } }));

import { prisma } from "../../lib/prisma";
import { GET } from "../../src/app/api/health/route";

it("basis data hidup: 200 dan tidak disimpan di cache", async () => {
  vi.mocked(prisma.$queryRaw).mockResolvedValue([]);
  const respons = await GET();

  expect(respons.status).toBe(200);
  expect(respons.headers.get("Cache-Control")).toBe("no-store");
  expect(await respons.json()).toMatchObject({ status: "ok" });
});

it("basis data mati: 503 tanpa rincian galat", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.mocked(prisma.$queryRaw).mockRejectedValue(
    new Error("connect ECONNREFUSED db.rahasia:5432")
  );
  const respons = await GET();

  expect(respons.status).toBe(503);
  expect(await respons.json()).toEqual({
    status: "gagal",
    komponen: "database",
  });
});
