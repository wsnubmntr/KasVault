import { expect, test as setup } from "@playwright/test";

// Masuk sekali per akun; uji lain memakai cookie yang disimpan.
for (const akun of ["pengguna1", "pengguna2", "admin"]) {
  setup(`masuk sebagai ${akun}`, async ({ page }) => {
    await page.goto("/masuk");
    await page.getByLabel("Email").fill(`${akun}@uji.local`);
    await page
      .getByRole("textbox", { name: "Kata sandi" })
      .fill(process.env.SANDI_UJI!);
    await page.getByRole("button", { name: "Masuk ke KasVault" }).click();

    await expect(page).toHaveURL("/");
    await page.context().storageState({ path: `playwright/.auth/${akun}.json` });
  });
}
