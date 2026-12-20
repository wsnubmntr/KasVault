import { expect, test } from "@playwright/test";

const berkasSesi = (akun: string) => `playwright/.auth/${akun}.json`;

test.describe("tanpa login", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  for (const rute of ["/kas", "/transaksi", "/transaksi/9101"]) {
    test(`halaman ${rute} dialihkan ke /masuk`, async ({ page }) => {
      await page.goto(rute);
      await expect(page).toHaveURL("/masuk");
      await expect(page.getByText("Kas Uji Himpunan")).toHaveCount(0);
    });
  }

  test("POST /api/v1/kas ditolak 401 dan Kas tidak dibuat", async ({
    page,
    browser,
  }) => {
    const nama = "Kas Tanpa Sesi";
    const respons = await page.request.post("/api/v1/kas", {
      data: { nama, periode: "2026/2027", saldoAwal: "1" },
    });
    expect(respons.status()).toBe(401);

    const admin = await browser.newContext({
      storageState: berkasSesi("admin"),
    });
    const daftar = await admin.request.get("/api/v1/kas", { params: { nama } });
    expect(daftar.status()).toBe(200);
    expect((await daftar.json()).meta.total).toBe(0);
    await admin.close();
  });

  test("kata sandi salah ditolak tanpa membuat sesi", async ({ page }) => {
    await page.goto("/masuk");
    await page.getByLabel("Email").fill("pengguna1@uji.local");
    await page.getByRole("textbox", { name: "Kata sandi" }).fill("salah-sekali");
    await page.getByRole("button", { name: "Masuk ke KasVault" }).click();

    await expect(page.getByText("Email atau kata sandi salah.")).toBeVisible();
    expect(await page.context().cookies()).toEqual([]);
  });

  test("header keamanan terpasang", async ({ page }) => {
    const header = (await page.request.get("/masuk")).headers();

    expect(header["content-security-policy"]).toContain("object-src 'none'");
    expect(header["x-content-type-options"]).toBe("nosniff");
    expect(header["strict-transport-security"]).toContain("max-age=");
    expect(header["x-powered-by"]).toBeUndefined();
  });
});

test.describe("sebagai pengguna1", () => {
  test.use({ storageState: berkasSesi("pengguna1") });

  test("peran salah: daftar pengguna ditolak 403", async ({ page }) => {
    const respons = await page.request.get("/api/v1/pengguna");

    expect(respons.status()).toBe(403);
    expect(await respons.text()).not.toContain("@uji.local");
  });

  test("peran salah: membuat Kas ditolak 403", async ({ page }) => {
    const respons = await page.request.post("/api/v1/kas", {
      data: { nama: "Kas Pengguna", periode: "2026/2027", saldoAwal: "1" },
    });
    expect(respons.status()).toBe(403);
  });

  for (const akhiran of ["", "/transaksi", "/laporan"]) {
    test(`Kas milik pengguna2${akhiran} menghasilkan 404 tanpa data`, async ({
      page,
    }) => {
      const respons = await page.request.get(`/api/v1/kas/9002${akhiran}`);

      expect(respons.status()).toBe(404);
      expect(await respons.text()).not.toMatch(/Panitia|Konsumsi/);
    });
  }

  test("halaman transaksi milik pengguna2 tidak menampilkan data", async ({
    page,
  }) => {
    await page.goto("/transaksi/9101");
    await expect(page.getByText("Iuran uji").first()).toBeVisible();

    await page.goto("/transaksi/9102");
    await expect(
      page.getByRole("heading", { name: "Halaman Tidak Ditemukan" })
    ).toBeVisible();
    await expect(page.getByText("Konsumsi uji")).toHaveCount(0);
  });

  test("kasId pada formulir diganti ke Kas milik pengguna2: ditolak", async ({
    page,
  }) => {
    await page.goto("/transaksi");
    await page
      .getByLabel("Kas tujuan")
      .locator("option", { hasText: "Kas Uji Himpunan" })
      .evaluate((pilihan: HTMLOptionElement) => (pilihan.value = "9002"));
    await page.getByLabel("Kas tujuan").selectOption("9002");
    await page.getByLabel("Nama transaksi").fill("Transaksi sisipan");
    await page.getByLabel("Jumlah (Rp)").fill("1000");
    await page.getByRole("button", { name: "Simpan Transaksi" }).click();

    await expect(page.getByText("Kas tidak ditemukan.")).toBeVisible();
    await page.reload();
    await expect(page.getByText("Transaksi sisipan")).toHaveCount(0);
  });
});

// Tanpa kontrol ini, uji 403 dan 404 bisa lulus hanya karena endpoint rusak.
test.describe("kontrol positif", () => {
  test.describe("admin", () => {
    test.use({ storageState: berkasSesi("admin") });

    test("dapat membaca daftar pengguna", async ({ page }) => {
      const respons = await page.request.get("/api/v1/pengguna");

      expect(respons.status()).toBe(200);
      expect(await respons.text()).toContain("pengguna1@uji.local");
    });
  });

  test.describe("pengguna2", () => {
    test.use({ storageState: berkasSesi("pengguna2") });

    test("dapat membaca Kas miliknya", async ({ page }) => {
      const respons = await page.request.get("/api/v1/kas/9002");

      expect(respons.status()).toBe(200);
      expect(await respons.text()).toContain("Kas Uji Panitia");
    });
  });
});
