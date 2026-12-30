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

test("create, autosave, search, duplicate, archive and delete", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto("./");
  await page.getByRole("link", { name: "Start a new analysis" }).click();
  await page.getByLabel("Description").fill("Typed before the title");
  await page.getByLabel("Title").fill("Client B: fee review");
  await expect(page.getByText("Saved in this browser")).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Title")).toHaveValue("Client B: fee review");
  await expect(page.getByLabel("Description")).toHaveValue("Typed before the title");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.screenshot({ path: "test-results-shots/framing-375.png" });

  await page.getByLabel("Title").fill("");
  await expect(page.getByText("Not saved. Fix the highlighted field.")).toBeVisible();
  await page.getByLabel("Title").fill("Client B: fee review");
  // Leave straight away, before the autosave delay.
  await page.getByLabel("Category").fill("Practice");
  await page.getByRole("link", { name: "All analyses" }).click();
  await expect(page.getByText("Practice, updated")).toBeVisible();

  await page.getByLabel("Search").fill("zzz");
  await expect(page.getByRole("heading", { name: "Nothing matches" })).toBeVisible();
  await page.getByRole("button", { name: "Clear search and filters" }).click();
  await page.getByText("Manage").click();
  await page.getByRole("button", { name: "Duplicate" }).click();
  await expect(page.getByRole("heading", { name: "Copy of Client B: fee review" })).toBeVisible();
  await page.screenshot({ path: "test-results-shots/dashboard-375.png", fullPage: true });
  const copy = page.getByRole("listitem").filter({ hasText: "Copy of Client B" });
  await copy.getByText("Manage").click();
  await copy.getByRole("button", { name: "Archive" }).click();
  await expect(copy).toHaveCount(0);
  const original = page.getByRole("listitem").filter({ hasText: "Client B: fee review" });
  if (!(await original.getByRole("button", { name: "Delete…" }).isVisible())) await original.getByText("Manage").click();
  await original.getByRole("button", { name: "Delete…" }).click();
  await original.getByRole("button", { name: "Delete permanently" }).click();
  await expect(original).toHaveCount(0);
});
