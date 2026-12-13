import { test, expect } from "@playwright/test";

test("Markdown, math, Mermaid, tables and zoom", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /새 Markdown 문서/ }).click();
  await page.getByText("분할", { exact: true }).click();
  await page
    .locator("textarea")
    .fill(
      [
        "# 한글",
        "",
        "$x^2$",
        "",
        "$$a+b$$",
        "",
        "|A|B|",
        "|-|-|",
        "|1|2|",
        "",
        "```mermaid",
        "graph TD",
        "A-->B",
        "```",
        "",
        "<script>alert(1)</script>",
        "![blocked](https://example.org/test.png)",
      ].join("\n"),
    );
  await expect(page.locator("article h1")).toHaveText("한글");
  await expect(page.locator("article .katex")).toHaveCount(2);
  await expect(page.locator("article td")).toHaveCount(2);
  await expect(
    page.locator("article script,article img[src^=http]"),
  ).toHaveCount(0);
  await expect(page.locator(".enlarge svg .node")).toHaveCount(2);
  await expect(page.locator(".enlarge svg .node").first()).toContainText("A");
  await page.locator(".enlarge").click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByText("보기", { exact: true }).click();
  await expect(page.locator("textarea")).not.toBeVisible();
  await page.keyboard.press("Control+3");
  await expect(page.locator("textarea")).toHaveValue(/^# 한글/);
});

test("Dark viewer preserves an unsaved buffer when discarding is cancelled", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.getByRole("button", { name: /새 Markdown 문서/ }).click();
  await page.getByText("분할", { exact: true }).click();
  const editor = page.locator("textarea");
  await editor.fill("수정 중");
  page.once("dialog", (dialog) => dialog.dismiss());
  await page.getByRole("button", { name: /새 Typst 문서/ }).click();
  await expect(editor).toHaveValue("수정 중");
  await expect(page.getByText("저장 안 됨")).toBeVisible();
});
