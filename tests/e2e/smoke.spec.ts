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
      await page.getByRole("button", { name: "See a worked example" }).click();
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
  await page.getByRole("button", { name: "See a worked example" }).click();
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

test("facts, breakdown and audit on a phone", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.setViewportSize({ width: 375, height: 800 });
  const fits = async (name: string) => {
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await page.screenshot({ path: `test-results-shots/${name}-375.png`, fullPage: true });
  };
  await page.goto("./");
  await page.getByRole("link", { name: "Start a new analysis" }).click();
  await page.getByLabel("Title").fill("Client C: review cadence");
  await page.getByRole("link", { name: "Next: list the facts" }).click();

  await page.getByRole("button", { name: "Add statement" }).click();
  await expect(page.getByText("Error: Add the statement.")).toBeVisible();
  for (const text of ["Clients expect a yearly review", "Reviews take three hours"]) {
    await page.getByLabel("New statement").fill(text);
    await page.getByRole("button", { name: "Add statement" }).click();
    await expect(page.getByRole("listitem").filter({ hasText: text })).toBeVisible();
  }
  const first = page.getByRole("listitem").filter({ hasText: "Clients expect" });
  await first.getByText("Edit", { exact: true }).click();
  await first.getByLabel("Source").fill("Practice notes");
  await expect(first.getByText("✓ Saved")).toBeVisible();
  await expect(page.getByText("Claims without a source: 1.")).toBeVisible();
  await fits("facts");

  await page.getByRole("link", { name: "Next: break it down" }).click();
  await page.getByLabel("New component").fill("Preparation");
  await page.getByRole("button", { name: "Add component" }).click();
  await page.getByText("Add a part").click();
  await page.getByLabel("Part name").fill("Data gathering");
  await page.getByRole("button", { name: "Add part" }).click();
  await expect(page.getByRole("heading", { name: "Data gathering" })).toBeVisible();
  await page.getByLabel("Edit Preparation").click();
  await page.getByLabel("Contradiction").first().fill("Notes disagree");
  await expect(page.getByText("Contradiction", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("✓ Saved")).toBeVisible();
  // A full-page screenshot resizes the viewport, so it is taken only once autosave has finished.
  await fits("decompose");

  await page.getByRole("link", { name: "Next: test your assumptions" }).click();
  const item = page.getByRole("listitem").filter({ hasText: "Clients expect" });
  await item.getByText("Question it").click();
  await item.getByLabel("Verdict", { exact: true }).selectOption("rejected");
  await expect(item.getByText("Add a reason")).toBeVisible();
  await item.getByLabel("Reason for this verdict").fill("Never asked them");
  await expect(item.getByText("✓ Saved")).toBeVisible();
  await page.reload();
  await expect(page.getByText("Rejected: 1.")).toBeVisible();
  await fits("audit");
  expect(errors).toEqual([]);
});
