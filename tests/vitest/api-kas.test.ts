import { randomUUID } from "node:crypto";
import {
  afterAll,
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({
  redirect: (path: string) => {
    throw new Error(`REDIRECT:${path}`);
  },
}));
vi.mock("next/cache", () => ({
  revalidatePath: () => undefined,
}));

const mockAuthState = vi.hoisted(() => ({
  sesi: undefined as
    | {
        session: { id: string; userId: string };
        user: { id: string; email: string; name: string; role: "ADMIN" | "PENGGUNA" };
      }
    | null
    | undefined,
}));

vi.mock("@/lib/dal", () => ({
  ambilSesi: async () => mockAuthState.sesi,
}));

import { prisma } from "../../lib/prisma";
import {
  GET as getKasList,
  POST as postKas,
} from "../../src/app/api/v1/kas/route";
import {
  DELETE as deleteKas,
  GET as getKasDetail,
  PATCH as patchKas,
} from "../../src/app/api/v1/kas/[id]/route";
import { GET as getKasTransactions } from "../../src/app/api/v1/kas/[id]/transaksi/route";
import {
  ubahTransaksiAction,
  hapusTransaksiAction,
  tambahTransaksiAction,
} from "../../src/app/transaksi/actions";

function gunakanSesiPengguna(userId = "pengguna-test") {
  mockAuthState.sesi = {
    session: { id: "session-pengguna-test", userId },
    user: {
      id: userId,
      email: "pengguna@example.test",
      name: "Pengguna Test",
      role: "PENGGUNA",
    },
  };
}

type KasFixture = Awaited<ReturnType<typeof prisma.kas.create>>;

let fixtureKas: KasFixture | undefined;
let fixturePrefix = "";
let ownedKasNames = new Set<string>();
let ownedUserIds = new Set<string>();

function currentKas(): KasFixture {
  if (!fixtureKas) {
    throw new Error("Kas fixture belum dibuat.");
  }

  return fixtureKas;
}

function newKasName(suffix = randomUUID()): string {
  const name = `${fixturePrefix}-${suffix}`;
  ownedKasNames.add(name);
  return name;
}

async function createKas(name = newKasName()): Promise<KasFixture> {
  ownedKasNames.add(name);
  return prisma.kas.create({
    data: {
      nama: name,
      periode: "2026/2027",
      saldoAwal: "12500.50",
    },
  });
}

function makeRequest(
  path: string,
  method = "GET",
  body?: unknown
): Request {
  return new Request(`http://localhost${path}`, {
    method,
    ...(body === undefined
      ? {}
      : {
          headers: { "Content-Type": "application/json" },
          body: typeof body === "string" ? body : JSON.stringify(body),
        }),
  });
}

async function expectProblem(
  response: Response,
  status: number
): Promise<Record<string, unknown>> {
  expect(response.status).toBe(status);
  expect(response.headers.get("Content-Type")).toContain(
    "application/problem+json"
  );

  const body: unknown = await response.json();
  expect(body).toMatchObject({
    type: "about:blank",
    status,
  });

  return body as Record<string, unknown>;
}

async function unusedKasId(): Promise<string> {
  let id = 2_147_483_647;

  while (await prisma.kas.findUnique({ where: { id } })) {
    id -= 1;
  }

  return String(id);
}

async function createRelatedTransaction(kasId: number) {
  return prisma.transaksi.create({
    data: {
      jenis: "PEMASUKAN",
      deskripsi: "Transaksi sintetis untuk pengujian API",
      kategori: "Lainnya",
      jumlah: "2500.50",
      nomorBukti: `vitest-${randomUUID()}`,
      kasId,
    },
  });
}

beforeEach(async () => {
  mockAuthState.sesi = {
    session: { id: "session-admin-test", userId: "admin-test" },
    user: {
      id: "admin-test",
      email: "admin@example.test",
      name: "Admin Test",
      role: "ADMIN",
    },
  };
  fixtureKas = undefined;
  fixturePrefix = `vitest-api-${randomUUID()}`;
  ownedKasNames = new Set<string>();
  ownedUserIds = new Set<string>();
  fixtureKas = await createKas(`${fixturePrefix}-seed`);
});

afterEach(async () => {
  if (ownedUserIds.size > 0) {
    await prisma.kasAnggota.deleteMany({
      where: { userId: { in: [...ownedUserIds] } },
    });
    await prisma.user.deleteMany({
      where: { id: { in: [...ownedUserIds] } },
    });
  }
  if (ownedKasNames.size === 0) {
    return;
  }

  const ownedKas = await prisma.kas.findMany({
    where: { nama: { in: [...ownedKasNames] } },
    select: { id: true },
  });
  const ownedIds = ownedKas.map(({ id }) => id);

  if (ownedIds.length === 0) {
    return;
  }

  await prisma.transaksi.deleteMany({
    where: { kasId: { in: ownedIds } },
  });
  await prisma.kas.deleteMany({
    where: { id: { in: ownedIds } },
  });
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("API Kas", () => {
  it("unauthorized boundary: pengguna tanpa session ditolak GET Kas", async () => {
    mockAuthState.sesi = null;
    const response = await getKasList(makeRequest("/api/v1/kas"));
    expect(response.status).toBe(401);
  });

  it("unauthorized boundary: pengguna tanpa session ditolak POST Kas", async () => {
    mockAuthState.sesi = null;
    const response = await postKas(
      makeRequest("/api/v1/kas", "POST", {
        nama: "Tidak boleh",
        periode: "2026/2027",
        saldoAwal: "100",
      })
    );
    expect(response.status).toBe(401);
  });

  it("unauthorized boundary: PENGGUNA ditolak POST Kas", async () => {
    gunakanSesiPengguna();
    const response = await postKas(
      makeRequest("/api/v1/kas", "POST", {
        nama: "Tidak boleh",
        periode: "2026/2027",
        saldoAwal: "100",
      })
    );
    expect(response.status).toBe(403);
  });

  it("unauthorized boundary: PENGGUNA ditolak PATCH Kas", async () => {
    gunakanSesiPengguna();
    const response = await patchKas(
      makeRequest(`/api/v1/kas/${currentKas().id}`, "PATCH", {
        nama: "Tidak boleh",
      }),
      { params: Promise.resolve({ id: String(currentKas().id) }) }
    );
    expect(response.status).toBe(403);
  });

  it("unauthorized boundary: PENGGUNA ditolak DELETE Kas", async () => {
    gunakanSesiPengguna();
    const response = await deleteKas(
      new Request(`http://localhost/api/v1/kas/${currentKas().id}`, {
        method: "DELETE",
      }),
      { params: Promise.resolve({ id: String(currentKas().id) }) }
    );
    expect(response.status).toBe(403);
  });

  it("unauthorized boundary: PENGGUNA ditolak membaca Kas tanpa membership", async () => {
    gunakanSesiPengguna();
    const response = await getKasDetail(
      makeRequest(`/api/v1/kas/${currentKas().id}`),
      { params: Promise.resolve({ id: String(currentKas().id) }) }
    );
    expect(response.status).toBe(404);
  });

  it("unauthorized boundary: PENGGUNA ditolak membaca transaksi Kas tanpa membership", async () => {
    gunakanSesiPengguna();
    const response = await getKasTransactions(
      makeRequest(`/api/v1/kas/${currentKas().id}/transaksi`),
      { params: Promise.resolve({ id: String(currentKas().id) }) }
    );
    expect(response.status).toBe(404);
  });

  it("unauthorized boundary: PENGGUNA ditolak update transaksi", async () => {
    gunakanSesiPengguna();
    const form = new FormData();
    form.set("id", "1");
    form.set("description", "Tidak boleh");
    form.set("amount", "100");
    form.set("type", "Pemasukan");
    form.set("category", "Iuran");
    expect((await ubahTransaksiAction({}, form)).pesan).toBe("Akses ditolak.");
  });

  it("unauthorized boundary: PENGGUNA ditolak delete transaksi", async () => {
    gunakanSesiPengguna();
    const form = new FormData();
    form.set("id", "1");
    expect((await hapusTransaksiAction({}, form)).pesan).toBe("Akses ditolak.");
  });

  it("unauthorized boundary: PENGGUNA ditolak create transaksi pada Kas tanpa membership", async () => {
    gunakanSesiPengguna();
    const form = new FormData();
    form.set("kasId", String(currentKas().id));
    form.set("description", "Tidak boleh");
    form.set("amount", "100");
    form.set("type", "Pemasukan");
    form.set("category", "Iuran");
    const status = await tambahTransaksiAction({}, form);
    expect(status.pesan).toBe("Kas tidak ditemukan.");
  });

  it("positive boundary: ADMIN dapat membuat Kas", async () => {
    const response = await postKas(
      makeRequest("/api/v1/kas", "POST", {
        nama: newKasName(),
        periode: "2026/2027",
        saldoAwal: "100",
      })
    );
    expect(response.status).toBe(201);
  });

  it("positive boundary: PENGGUNA dapat membaca Kas yang menjadi anggotanya", async () => {
    const userId = randomUUID();
    ownedUserIds.add(userId);
    await prisma.user.create({
      data: {
        id: userId,
        name: "Pengguna Member",
        email: `member-${randomUUID()}@example.test`,
        role: "PENGGUNA",
      },
    });
    await prisma.kasAnggota.create({
      data: { userId, kasId: currentKas().id },
    });
    gunakanSesiPengguna(userId);

    const response = await getKasDetail(
      makeRequest(`/api/v1/kas/${currentKas().id}`),
      { params: Promise.resolve({ id: String(currentKas().id) }) }
    );
    expect(response.status).toBe(200);
  });

  it("positive boundary: PENGGUNA dapat membuat transaksi pada Kas yang menjadi anggotanya", async () => {
    const userId = randomUUID();
    ownedUserIds.add(userId);
    await prisma.user.create({
      data: {
        id: userId,
        name: "Pengguna Member",
        email: `member-${randomUUID()}@example.test`,
        role: "PENGGUNA",
      },
    });
    await prisma.kasAnggota.create({
      data: { userId, kasId: currentKas().id },
    });
    gunakanSesiPengguna(userId);

    const form = new FormData();
    form.set("kasId", String(currentKas().id));
    form.set("description", "Transaksi member");
    form.set("amount", "100");
    form.set("type", "Pemasukan");
    form.set("category", "Iuran");

    await expect(tambahTransaksiAction({}, form)).rejects.toThrow(
      "REDIRECT:/transaksi"
    );

    const transaksi = await prisma.transaksi.findFirst({
      where: { kasId: currentKas().id, createdById: userId },
    });
    expect(transaksi).not.toBeNull();
  });

  it("GET daftar Kas mengembalikan data dan saldo Decimal sebagai string", async () => {
    const kas = currentKas();
    const response = await getKasList(
      makeRequest(`/api/v1/kas?nama=${encodeURIComponent(fixturePrefix)}`)
    );
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.data).toHaveLength(1);
    expect(body.data[0]).toMatchObject({
      id: kas.id,
      nama: kas.nama,
      saldoAwal: "12500.5",
    });
    expect(typeof body.data[0].saldoAwal).toBe("string");
    expect(body.meta).toMatchObject({ halaman: 1, batas: 10, total: 1 });
  });

  it("GET daftar Kas menerapkan pagination", async () => {
    await createKas(`${fixturePrefix}-second`);

    const pageOne = await getKasList(
      makeRequest(
        `/api/v1/kas?nama=${encodeURIComponent(fixturePrefix)}&halaman=1&batas=1`
      )
    );
    const pageTwo = await getKasList(
      makeRequest(
        `/api/v1/kas?nama=${encodeURIComponent(fixturePrefix)}&halaman=2&batas=1`
      )
    );
    const bodyOne = await pageOne.json();
    const bodyTwo = await pageTwo.json();

    expect(pageOne.status).toBe(200);
    expect(pageTwo.status).toBe(200);
    expect(bodyOne.data).toHaveLength(1);
    expect(bodyTwo.data).toHaveLength(1);
    expect(bodyOne.meta).toMatchObject({ halaman: 1, batas: 1, total: 2 });
    expect(bodyTwo.meta).toMatchObject({ halaman: 2, batas: 1, total: 2 });
    expect(bodyOne.data[0].id).not.toBe(bodyTwo.data[0].id);
  });

  it("GET daftar Kas menolak query invalid", async () => {
    const response = await getKasList(
      makeRequest("/api/v1/kas?batas=51")
    );

    await expectProblem(response, 400);
  });

  it("POST Kas membuat data, mengembalikan Decimal string, dan Location", async () => {
    const nama = newKasName();
    const response = await postKas(
      makeRequest("/api/v1/kas", "POST", {
        nama,
        periode: "2026/2027",
        saldoAwal: "45678.90",
      })
    );
    const body = await response.json();

    expect(response.status).toBe(201);
    expect(response.headers.get("Location")).toBe(
      `/api/v1/kas/${body.data.id}`
    );
    expect(body.data).toMatchObject({
      nama,
      periode: "2026/2027",
      saldoAwal: "45678.9",
    });
    expect(typeof body.data.saldoAwal).toBe("string");
  });

  it("POST Kas menolak JSON malformed", async () => {
    const response = await postKas(
      makeRequest(
        "/api/v1/kas",
        "POST",
        '{"nama":'
      )
    );

    await expectProblem(response, 400);
  });

  it("POST Kas menolak body yang gagal validasi", async () => {
    const response = await postKas(
      makeRequest("/api/v1/kas", "POST", {
        nama: "x",
        periode: "2026",
        saldoAwal: "-1",
      })
    );
    const body = await expectProblem(response, 422);

    expect(body.errors).toBeDefined();
  });

  it("POST Kas menolak nama duplikat", async () => {
    const response = await postKas(
      makeRequest("/api/v1/kas", "POST", {
        nama: currentKas().nama,
        periode: "2026/2027",
        saldoAwal: "100",
      })
    );
    const body = await expectProblem(response, 409);

    expect(body.detail).toBe("Nama kas sudah digunakan.");
  });

  it("GET detail Kas mengembalikan data dengan saldo Decimal sebagai string", async () => {
    const kas = currentKas();
    const response = await getKasDetail(
      makeRequest(`/api/v1/kas/${kas.id}`),
      { params: Promise.resolve({ id: String(kas.id) }) }
    );
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.data).toMatchObject({
      id: kas.id,
      nama: kas.nama,
      saldoAwal: "12500.5",
    });
    expect(typeof body.data.saldoAwal).toBe("string");
  });

  it("GET detail Kas menolak ID invalid", async () => {
    const response = await getKasDetail(
      makeRequest("/api/v1/kas/abc"),
      { params: Promise.resolve({ id: "abc" }) }
    );

    await expectProblem(response, 400);
  });

  it("GET detail Kas mengembalikan 404 jika tidak ditemukan", async () => {
    const id = await unusedKasId();
    const response = await getKasDetail(
      makeRequest(`/api/v1/kas/${id}`),
      { params: Promise.resolve({ id }) }
    );

    await expectProblem(response, 404);
  });

  it("PATCH Kas memperbarui data dan mengembalikan saldo Decimal sebagai string", async () => {
    const kas = currentKas();
    const response = await patchKas(
      makeRequest(`/api/v1/kas/${kas.id}`, "PATCH", {
        saldoAwal: "98765.43",
      }),
      { params: Promise.resolve({ id: String(kas.id) }) }
    );
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.data.saldoAwal).toBe("98765.43");
    expect(typeof body.data.saldoAwal).toBe("string");
  });

  it("PATCH Kas menolak body invalid atau kosong", async () => {
    const kas = currentKas();
    const response = await patchKas(
      makeRequest(`/api/v1/kas/${kas.id}`, "PATCH", {}),
      { params: Promise.resolve({ id: String(kas.id) }) }
    );

    await expectProblem(response, 422);
  });

  it("PATCH Kas mengembalikan 404 jika Kas tidak ditemukan", async () => {
    const id = await unusedKasId();
    const response = await patchKas(
      makeRequest(`/api/v1/kas/${id}`, "PATCH", { periode: "2027/2028" }),
      { params: Promise.resolve({ id }) }
    );

    await expectProblem(response, 404);
  });

  it("DELETE Kas berhasil dengan status 204 dan tanpa body", async () => {
    const kas = currentKas();
    const response = await deleteKas(
      makeRequest(`/api/v1/kas/${kas.id}`, "DELETE"),
      { params: Promise.resolve({ id: String(kas.id) }) }
    );

    expect(response.status).toBe(204);
    expect(await response.text()).toBe("");
  });

  it("DELETE Kas yang memiliki transaksi mengembalikan konflik", async () => {
    const kas = currentKas();
    await createRelatedTransaction(kas.id);

    const response = await deleteKas(
      makeRequest(`/api/v1/kas/${kas.id}`, "DELETE"),
      { params: Promise.resolve({ id: String(kas.id) }) }
    );
    const body = await expectProblem(response, 409);

    expect(body.title).toBe("Kas masih memiliki transaksi");
  });

  it("GET transaksi berdasarkan Kas mengembalikan data dan jumlah sebagai string", async () => {
    const kas = currentKas();
    await createRelatedTransaction(kas.id);

    const response = await getKasTransactions(
      makeRequest(`/api/v1/kas/${kas.id}/transaksi`),
      { params: Promise.resolve({ id: String(kas.id) }) }
    );
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.data).toHaveLength(1);
    expect(body.data[0]).toMatchObject({
      kasId: kas.id,
      jumlah: "2500.5",
    });
    expect(typeof body.data[0].jumlah).toBe("string");
    expect(body.meta).toMatchObject({ halaman: 1, batas: 10, total: 1 });
  });

  it("GET transaksi mengembalikan 404 jika Kas tidak ditemukan", async () => {
    const id = await unusedKasId();
    const response = await getKasTransactions(
      makeRequest(`/api/v1/kas/${id}/transaksi`),
      { params: Promise.resolve({ id }) }
    );

    await expectProblem(response, 404);
  });
});
