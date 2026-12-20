import { expect, test } from "@playwright/test";

test.describe("sebagai admin", () => {
  test.use({ storageState: "playwright/.auth/admin.json" });

  test("menambah Kas, lalu Kas tampil di daftar", async ({ page }, info) => {
    const nama = `Kas E2E ${info.retry}`; // nama Kas harus unik

    await page.goto("/kas");
    await page.getByLabel("Nama Kas").fill(nama);
    await page.getByLabel("Periode").fill("2026/2027");
    await page.getByLabel("Saldo Awal (Rp)").fill("250000");
    await page.getByRole("button", { name: "Simpan Kas" }).click();

    const baris = page.getByRole("row").filter({ hasText: nama });
    await expect(baris).toContainText("250.000");
  });
});

test.describe("sebagai pengguna1", () => {
  test.use({ storageState: "playwright/.auth/pengguna1.json" });

  test("mencatat transaksi, lalu transaksi tampil di daftar", async ({
    page,
  }, info) => {
    const nama = `Donasi E2E ${info.retry}`;

    await page.goto("/transaksi");
    await page.getByLabel("Kas tujuan").selectOption("Kas Uji Himpunan");
    await page.getByLabel("Nama transaksi").fill(nama);
    await page.getByLabel("Jumlah (Rp)").fill("125000");
    await page.getByRole("button", { name: "Simpan Transaksi" }).click();

    const baris = page.getByRole("row").filter({ hasText: nama });
    await expect(baris).toContainText("125.000");
  });
});
