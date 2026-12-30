import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const screens = ["", "analysis/framing/", "analysis/facts/", "analysis/decompose/", "analysis/audit/", "analysis/rebuild/",
  "analysis/compare/", "analysis/plan/", "analysis/export/", "analysis/history/"];

async function loadSample(page: Page) {
  await page.goto("./");
  await page.getByRole("button", { name: "See a worked example" }).click();
  await expect(page.getByRole("heading", { name: "Client A: retirement income gap" })).toBeVisible();
}
const open = (page: Page, screen: string) => page.goto(`./${screen}${screen ? "?id=sample-client-a" : ""}`);
const fits = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

for (const theme of ["light", "dark"] as const)
  test(`${theme}: every screen is accessible and fits a small phone`, async ({ page }) => {
    test.setTimeout(120_000);
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    await page.emulateMedia({ colorScheme: theme });
    await page.setViewportSize({ width: 320, height: 700 });
    await loadSample(page);
    for (const screen of screens) {
      await open(page, screen);
      await expect(page.locator("main h1")).toBeVisible();
      await expect(page.getByRole("status")).toHaveCount(0);
      // Open every collapsed editor so its fields are checked too.
      await page.evaluate(() => document.querySelectorAll("details").forEach((d) => (d.open = true)));
      const result = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
      expect(result.violations.map((v) => `${screen} ${v.id}: ${v.nodes.map((n) => n.target).join(", ")}`)).toEqual([]);
      expect(await fits(page), `${screen} overflows`).toBe(true);
    }
    expect(errors).toEqual([]);
  });

test("rebuild, compare, plan, export, history and templates", async ({ page }) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 375, height: 800 });
  await loadSample(page);

  await open(page, "analysis/rebuild/");
  await page.getByLabel("New solution block").fill("Phase the retirement date");
  await page.getByRole("button", { name: "Add block" }).click();
  await page.getByLabel("Edit Phase the retirement date").click();
  await page.getByRole("checkbox", { name: /All S\$6,000/ }).check();
  await expect(page.getByText("Depends on an unverified claim")).toBeVisible();
  await expect(page.getByText("✓ Saved")).toBeVisible();

  await open(page, "analysis/compare/");
  const cost = page.getByRole("group", { name: "Cost" });
  await cost.getByLabel("Conventional").selectOption("2");
  await cost.getByLabel("Rebuilt").selectOption("4");
  await page.getByLabel("Recommendation and reasoning").fill("Measure spending first.");
  await expect(page.getByRole("row", { name: /Cost 2 4 Rebuilt is better/ })).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Recommendation and reasoning")).toHaveValue("Measure spending first.");

  await open(page, "analysis/plan/");
  await page.getByLabel("New action").fill("Call the client");
  await page.getByRole("button", { name: "Add action" }).click();
  await expect(page.getByRole("heading", { name: "4. Call the client" })).toBeVisible();

  await open(page, "analysis/export/");
  await expect(page.getByRole("article")).toContainText("Measure spending first.");
  await expect(page.getByRole("article")).toContainText("Version 1");
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download Markdown" }).click()]);
  expect(download.suggestedFilename()).toContain("v1.md");
  await expect(page.getByText("Version 1 downloaded.")).toBeVisible();
  await page.screenshot({ path: "test-results-shots/export-375.png", fullPage: true });
  await page.emulateMedia({ media: "print" });
  await page.pdf({ path: "test-results-shots/print.pdf", format: "A4" });
  await page.emulateMedia({ media: "screen" });

  await open(page, "analysis/history/");
  await expect(page.getByText("Exported version 1")).toBeVisible();
  await page.getByLabel("Name this version").fill("Before client meeting");
  await page.getByRole("button", { name: "Save version" }).click();
  await page.getByRole("button", { name: "Restore Before client meeting" }).click();
  await page.getByRole("button", { name: "Restore version" }).click();
  await expect(page.getByText("Version restored.")).toBeVisible();

  await open(page, "");
  await page.getByLabel("Manage Client A: retirement income gap").click();
  await page.getByRole("button", { name: "Save as template" }).click();
  await expect(page.getByRole("heading", { name: "Templates" })).toBeVisible();
  await page.getByRole("button", { name: /Use template/ }).click();
  await expect(page.getByText("New analysis created from the template.")).toBeVisible();
  await page.screenshot({ path: "test-results-shots/templates-375.png", fullPage: true });
});

test("a new analysis can be started with the keyboard", async ({ page }) => {
  await page.goto("./");
  const link = page.getByRole("link", { name: "Start a new analysis" });
  await expect(link).toBeVisible();
  for (let i = 0; i < 8 && !(await link.evaluate((e) => e === document.activeElement)); i++) await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  await expect(page.getByLabel("Title")).toBeVisible();
});

test("a newcomer is told what to do", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto("./");
  await expect(page.getByText("First-principles thinking means")).toBeVisible();
  await page.screenshot({ path: "test-results-shots/help-home.png", fullPage: true });
  await page.getByRole("link", { name: "Start a new analysis" }).click();
  await expect(page.getByText("Step 1 of 8")).toBeVisible();
  await expect(page.getByText("Better: “I want money left")).toBeVisible();
  await page.screenshot({ path: "test-results-shots/help-problem.png" });
  await page.getByLabel("Title").fill("Commute");
  await page.getByRole("link", { name: "Next: list the facts" }).click();
  await expect(page.getByText("Verified fact (you can show proof)")).toBeVisible();
  await expect(page.getByText("Probably true, not checked yet.")).toBeVisible();
  await page.screenshot({ path: "test-results-shots/help-facts.png" });
});
