import { test, expect } from "@playwright/test";
test("open the active secret page from the mobile editor and keep edits on exit", async ({
  page: p,
}) => {
  await p.setViewportSize({ width: 320, height: 700 });
  await p.goto("/");
  await p.getByLabel("Preview Moonlit Academy").click();
  await p.getByText("Use this template").click();
  await p.getByTitle("View sections").click();
  await p.getByText("Section 4", { exact: true }).click();
  await p.locator(".top .secondary").click();
  await expect(p.locator(".overlay .sealed")).toBeInViewport();
  await p.locator(".overlay .sealed").click();
  await expect(
    p.locator(".overlay").getByText("Your secret timetable"),
  ).toBeInViewport();
  await p.getByText("Back to editor").click();
  await p.getByLabel("Project name").fill("Our castle");
  await p.getByTitle("Back to projects").click();
  await expect(p.getByRole("heading", { name: "Our castle" })).toBeVisible();
});
test("landing navigation reveals the walkthrough and its handwritten name", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator('nav a[href="#how"]').click();
  await expect(page.locator("#how")).toHaveClass(/arrived/);
  const name = page.locator("#how .face").filter({ hasText: "Sofia!" });
  await expect(name).toBeInViewport();
  await expect(name).toHaveCSS("clip-path", "inset(0px 0% 0px 0px)");
  await page.locator("#how a").click();
  await expect(page.locator(".gallery h2")).toBeInViewport();
});
test("reduced motion keeps photos still and navigation immediate", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.locator(".cover")).toHaveCount(12);
  await expect(page.locator("html")).toHaveCSS("scroll-behavior", "auto");
  await page.mouse.move(100, 140);
  await expect(page.locator(".s0")).toHaveCSS("transform", "none");
  await expect(page.locator(".hero .swirl path")).toHaveCSS(
    "animation-name",
    "none",
  );
  await page.locator(".hero a").click();
  await expect(page.locator(".gallery h2")).toBeInViewport();
});
test("gallery, filters and interactive previews", async ({ page: p }) => {
  await p.goto("/");
  await expect(p.locator(".cover")).toHaveCount(12);
  await p.getByText("Birthday", { exact: true }).click();
  await expect(p.locator(".cover")).toHaveCount(5);
  await p.getByText("All", { exact: true }).click();
  for (const [j, label] of [
    "Blow out",
    "Our little",
    "Tap to open",
    "Turn the page",
    "✦",
    "Read my note",
  ].entries()) {
    await p.locator(".cover").nth(j).click();
    const frame = p.locator(".overlay");
    await frame.locator(".hot").filter({ hasText: label }).first().click();
    if (j === 0) await expect(frame.locator(".fire")).toHaveCount(0);
    else if (j === 4) await expect(frame.locator(".memory")).toBeVisible();
    else
      await expect
        .poll(() => frame.locator(".story").evaluate((el) => el.scrollTop))
        .toBeGreaterThan(50);
    await p.getByLabel("Close", { exact: true }).click();
  }
});
test("love collection, keepsakes and reversible secret page", async ({
  page: p,
}) => {
  await p.goto("/");
  await p.getByText("Love", { exact: true }).click();
  await expect(p.locator(".cover")).toHaveCount(3);
  await p.locator(".cover").first().click();
  const frame = p.locator(".overlay");
  await expect(frame.locator(".scene")).toHaveCount(6);
  await frame.getByLabel("Keepsake 1", { exact: true }).click();
  await expect(frame.locator(".memory")).toContainText("jam");
  await frame.locator(".memory").click();
  await expect(frame.getByText("Your picnic invitation")).toHaveCount(0);
  await frame.locator(".sealed").click();
  await expect(frame.getByText("Your picnic invitation")).toBeVisible();
  await frame.getByText("Seal again").click();
  await expect(frame.locator(".sealed")).toBeVisible();
});
test("edit, move, undo, redo and restore", async ({ page: p }) => {
  await p.goto("/");
  await p.locator(".cover").first().click();
  await p.getByText("Use this template").click();
  await p.getByText("Add text").click();
  const input = p.locator(".rightPanel textarea").first();
  await input.fill("To Lily ♡");
  await p.getByTitle("Undo").click();
  await expect(input).toHaveValue("Your text");
  await p.getByTitle("Redo").click();
  const face = p.locator(".stage").getByText("To Lily ♡");
  const box = (await face.boundingBox())!;
  await p.mouse.move(box.x + 30, box.y + 10);
  await p.mouse.down();
  await p.mouse.move(box.x + 60, box.y + 100, { steps: 10 });
  await p.mouse.up();
  await expect
    .poll(async () => (await face.boundingBox())!.y)
    .toBeGreaterThan(box.y + 50);
  await expect(p.getByText("Saved locally")).toBeVisible();
  await p.reload();
  await expect(p.locator(".stage").getByText("To Lily ♡")).toBeVisible();
  await p.getByTitle("Back to projects").click();
  await expect(p.locator(".cover")).toHaveCount(1);
  await p.getByTitle("Duplicate").click();
  await expect(p.locator(".cover")).toHaveCount(2);
});
test("mobile", async ({ page: p }) => {
  for (const width of [320, 390, 768, 1440]) {
    await p.setViewportSize({ width, height: 800 });
    await p.goto("/");
    await expect(p.locator(".cover")).toHaveCount(12);
    expect(
      await p.evaluate(() => document.body.scrollWidth),
    ).toBeLessThanOrEqual(width);
  }
  await p.setViewportSize({ width: 320, height: 660 });
  await p.locator(".cover").first().click();
  await p.getByText("Use this template").click();
  await p.getByText("Elements", { exact: true }).click();
  await p.getByText("Add text").click();
  await p.locator(".mobileStyle").click();
  await p.locator(".expanded textarea").first().fill("Here for you");
  await p.locator(".hidePanel").click();
  await expect(p.locator(".stage").getByText("Here for you")).toBeVisible();
});
import { createDoc } from "../app/model";
import { generate } from "../server/export";
test("standalone published gift runs without the editor", async ({
  page: p,
}) => {
  const doc = createDoc(0);
  const { files } = await generate(
    doc,
    "",
    async () => {
      throw Error("unexpected download");
    },
    "",
  );
  await p.route("https://gift.test/**", (route) => {
    const path = new URL(route.request().url()).pathname;
    const content = files["public" + (path === "/" ? "/index.html" : path)];
    return content
      ? route.fulfill({
          body: content,
          contentType: path.endsWith(".css")
            ? "text/css"
            : path.endsWith(".js")
              ? "text/javascript"
              : path.endsWith(".woff2")
                ? "font/woff2"
                : path.endsWith(".webp")
                  ? "image/webp"
                  : "text/html",
        })
      : route.abort();
  });
  await p.goto("https://gift.test/");
  await expect(p.locator(".fire")).toHaveCount(5);
  await p.getByText("Blow out", { exact: false }).click();
  await expect(p.locator(".fire")).toHaveCount(0);
  await expect(p.locator(".particles")).toBeVisible();
});
test("select, style, duplicate and navigate sections", async ({ page: p }) => {
  await p.goto("/");
  await p.locator(".cover").first().click();
  await p.getByText("Use this template").click();
  await p.locator(".stage").getByText("Sofia!").click();
  await p.locator(".rightPanel textarea").first().fill("Isha!");
  await expect(p.locator(".stage").getByText("Isha!")).toBeVisible();
  await p.locator(".rightPanel").getByText("Copy").click();
  await expect(p.locator(".stage").getByText("Isha!")).toHaveCount(2);
  await p.getByText("Sections", { exact: true }).click();
  await p.getByText("Section 2", { exact: true }).click();
  await expect(p.locator(".stage").getByText("For you,")).toBeVisible();
});
