import { expect, test } from "@playwright/test";

for (const theme of ["light", "dark"] as const)
  for (const width of [375, 768, 1280]) {
    test(`${theme} ${width}px: sample loads, persists and fits`, async ({ page }) => {
      const errors: string[] = [];
      const external: string[] = [];
      page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("request", (r) => !r.url().startsWith("http://127.0.0.1") && !r.url().startsWith("blob:") && external.push(r.url()));
      await page.emulateMedia({ colorScheme: theme });
      await page.setViewportSize({ width, height: 800 });
      await page.goto("./");
      await page.getByRole("button", { name: "Load sample analysis" }).click();
      await expect(page.getByRole("heading", { name: "Client A: retirement income gap" })).toBeVisible();
      await page.reload();
      await expect(page.getByRole("heading", { name: "Client A: retirement income gap" })).toBeVisible();
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      await page.screenshot({ path: `test-results-shots/${theme}-${width}.png`, fullPage: true });
      expect(errors).toEqual([]);
      expect(external).toEqual([]);
    });
  }

test("backup downloads and restores", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("button", { name: "Load sample analysis" }).click();
  await expect(page.getByRole("heading", { name: "Client A: retirement income gap" })).toBeVisible();
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download backup" }).click()]);
  await page.locator('input[type="file"]').setInputFiles(await download.path());
  await page.getByRole("button", { name: "Replace with backup" }).click();
  await expect(page.getByText("Backup restored.")).toBeVisible();
});
