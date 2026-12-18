import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

vi.mock("server-only", () => ({}));

import { ambilSuhuKampus } from "../../src/lib/eksternal/cuaca";

const fetchMock = vi.fn<typeof fetch>();

function responsJson(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("ambilSuhuKampus", () => {
  it("mengembalikan suhu dari respons Open-Meteo yang valid", async () => {
    fetchMock.mockResolvedValueOnce(
      responsJson({ current: { temperature_2m: 29.5 } })
    );

    await expect(ambilSuhuKampus()).resolves.toBe(29.5);
  });

  it.each([429, 500])(
    "mengembalikan null untuk HTTP %i",
    async (status) => {
      fetchMock.mockResolvedValueOnce(responsJson({}, status));

      await expect(ambilSuhuKampus()).resolves.toBeNull();
    }
  );

  it("mengembalikan null jika properti current tidak ada", async () => {
    fetchMock.mockResolvedValueOnce(responsJson({}));

    await expect(ambilSuhuKampus()).resolves.toBeNull();
  });

  it("mengembalikan null jika temperature_2m bukan angka", async () => {
    fetchMock.mockResolvedValueOnce(
      responsJson({ current: { temperature_2m: "29.5" } })
    );

    await expect(ambilSuhuKampus()).resolves.toBeNull();
  });

  it("mengembalikan null jika body bukan JSON valid", async () => {
    fetchMock.mockResolvedValueOnce(new Response("{", { status: 200 }));

    await expect(ambilSuhuKampus()).resolves.toBeNull();
  });

  it("mengembalikan null ketika fetch timeout", async () => {
    fetchMock.mockRejectedValueOnce(
      new DOMException("Request timed out", "TimeoutError")
    );

    await expect(ambilSuhuKampus()).resolves.toBeNull();
  });

  it("mengembalikan null ketika fetch gagal karena jaringan", async () => {
    fetchMock.mockRejectedValueOnce(new Error("Synthetic network failure"));

    await expect(ambilSuhuKampus()).resolves.toBeNull();
  });

  it("mengirim URL, koordinat, parameter cuaca, dan timeout yang benar", async () => {
    const timeoutSpy = vi.spyOn(AbortSignal, "timeout");
    fetchMock.mockResolvedValueOnce(
      responsJson({ current: { temperature_2m: 29.5 } })
    );

    await ambilSuhuKampus();

    const request = fetchMock.mock.calls[0];
    expect(request).toBeDefined();

    if (!request) {
      throw new Error("Fetch seharusnya dipanggil.");
    }

    const [input, options] = request;
    const url = input instanceof Request ? new URL(input.url) : new URL(input.toString());

    expect(url.origin + url.pathname).toBe(
      "https://api.open-meteo.com/v1/forecast"
    );
    expect(url.searchParams.get("latitude")).toBe("-6.23");
    expect(url.searchParams.get("longitude")).toBe("106.78");
    expect(url.searchParams.get("current")).toBe("temperature_2m");
    expect(options?.signal).toBeInstanceOf(AbortSignal);
    expect(timeoutSpy).toHaveBeenCalledWith(3000);
  });
});
