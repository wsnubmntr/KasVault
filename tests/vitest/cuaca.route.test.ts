import {
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

const cuacaMock = vi.hoisted(() => ({
  ambilSuhuKampus: vi.fn<() => Promise<number | null>>(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/eksternal/cuaca", () => cuacaMock);

import { GET } from "../../src/app/api/v1/cuaca/route";

beforeEach(() => {
  cuacaMock.ambilSuhuKampus.mockReset();
});

describe("GET /api/v1/cuaca", () => {
  it("mengembalikan suhu dengan HTTP 200", async () => {
    cuacaMock.ambilSuhuKampus.mockResolvedValueOnce(29.5);

    const response = await GET();

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      data: { temperature_2m: 29.5 },
    });
    expect(cuacaMock.ambilSuhuKampus).toHaveBeenCalledOnce();
  });

  it("mengembalikan Problem Details dengan HTTP 503 ketika suhu tidak tersedia", async () => {
    cuacaMock.ambilSuhuKampus.mockResolvedValueOnce(null);

    const response = await GET();
    const body: unknown = await response.json();

    expect(response.status).toBe(503);
    expect(response.headers.get("Content-Type")).toContain(
      "application/problem+json"
    );
    expect(body).toMatchObject({
      type: "about:blank",
      title: "Layanan cuaca tidak tersedia",
      status: 503,
      detail: "Data suhu kampus sementara tidak tersedia.",
    });
    expect(cuacaMock.ambilSuhuKampus).toHaveBeenCalledOnce();
  });
});
