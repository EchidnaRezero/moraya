import { test, expect } from "@playwright/test";

test("Width follows the pane, persists and resets without editing the document", async ({ page }) => {
  await page.setViewportSize({ width: 1520, height: 780 });
  await page.goto("/");
  await page.getByRole("button", { name: /새 Markdown 문서/ }).click();
  const slider = page.getByRole("slider", { name: "본문 폭" });
  const live = page.locator(".ProseMirror");
  const width = (selector: string) =>
    page.locator(selector).evaluate((el) => el.getBoundingClientRect().width);
  await expect(live).toBeVisible();
  await expect(slider).toHaveValue("100");
  expect(await width(".ProseMirror")).toBeGreaterThan(1480);
  await slider.focus();
  await page.keyboard.press("Home");
  await expect(slider).toHaveValue("45");
  expect(await width(".ProseMirror")).toBeLessThan(690);
  await expect(page.getByText("저장 안 됨")).toHaveCount(0);
  await page.reload();
  await page.getByRole("button", { name: /새 Markdown 문서/ }).click();
  await expect(slider).toHaveValue("45");
  await page.keyboard.press("Control+3");
  const source = "# Width\n\n```text\n" + "0123456789".repeat(14) + "\n```";
  await page.locator("textarea").fill(source);
  await page.keyboard.press("Control+1");
  await expect(page.locator("article pre")).toBeVisible();
  expect(await width("article")).toBeLessThan(690);
  await page.getByRole("button", { name: "창 너비에 맞추기" }).click();
  expect(await width("article pre")).toBeGreaterThan(1400);
  await page.keyboard.press("Control+2");
  await expect(page.locator("textarea")).toHaveValue(source);
  expect(await width("article")).toBeLessThan(770);
  await page.setViewportSize({ width: 520, height: 360 });
  await expect(slider).toBeVisible();
  expect(await page.evaluate(() => document.body.scrollWidth)).toBe(520);
});
