import { test, expect } from "@playwright/test";

test("Rendered heading and bold selection round trip through source", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: /새 Markdown 문서/ }).click();
  const editor = page.locator(".ProseMirror");
  await editor.click();
  await page.keyboard.insertText("제목");
  await page.getByRole("button", { name: "제목 1", exact: true }).click();
  await expect(editor.locator("h1")).toHaveText(/^(# )?제목$/);
  await page.keyboard.press("End");
  await page.keyboard.press("Enter");
  await page.keyboard.insertText("본문");
  await page.keyboard.press("Shift+Home");
  await page.getByRole("button", { name: "굵게" }).click();
  await expect(editor.locator("strong")).toHaveText("본문");
  await page.keyboard.press("Control+3");
  await expect(page.locator("textarea")).toHaveValue(
    /^# 제목\n+\*\*본문\*\*\s*$/,
  );
  await page.keyboard.press("Control+4");
  await expect(editor.locator("strong")).toHaveText("본문");
});

test("Open, undo and save without losing frontmatter or the final keystroke", async ({
  page,
}) => {
  const original = "---\nkey: value\n---\n# Heading\n\nText\n";
  await page.addInitScript((text) => {
    Object.assign(window, {
      isTauri: true,
      __TAURI_INTERNALS__: {
        transformCallback: () => 1,
        metadata: { currentWindow: { label: "main" } },
        invoke: async (cmd: string, args: { text: string }) => {
          if (cmd === "open_file") return { path: "sample.md", text };
          if (cmd === "save_file") {
            sessionStorage.setItem("saved", args.text);
            return { path: "sample.md", text: args.text };
          }
          return 1;
        },
      },
    });
  }, original);
  await page.goto("/");
  const editor = page.locator(".ProseMirror");
  await expect(editor.locator("h1")).toHaveText(/^(# )?Heading$/);
  await expect(page.getByText("저장 안 됨")).toHaveCount(0);
  await editor.locator("p").last().click();
  await page.keyboard.press("End");
  await page.keyboard.type("!");
  await page.keyboard.press("Control+z");
  await expect(page.getByText("저장 안 됨")).toHaveCount(0);
  await page.keyboard.press("Control+s");
  await expect
    .poll(() => page.evaluate(() => sessionStorage.getItem("saved")))
    .toBe(original);
  await page.keyboard.press("Control+y");
  await page.keyboard.press("Control+s");
  await expect
    .poll(() => page.evaluate(() => sessionStorage.getItem("saved")))
    .toMatch(/^---\nkey: value\n---\n# Heading\n+Text!\s*$/);
});

test("Editing preserves math, a table and a Mermaid diagram", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: /새 Markdown 문서/ }).click();
  await page.keyboard.press("Control+3");
  const input = page.locator("textarea");
  const text = [
    "# Title",
    "",
    "Inline $x^2$",
    "",
    "| A | B |",
    "| --- | --- |",
    "| 1 | 2 |",
    "",
    "```mermaid",
    "graph TD",
    "A-->B",
    "```",
    "",
  ].join("\n");
  await input.fill(text);
  await page.keyboard.press("Control+4");
  const editor = page.locator(".ProseMirror");
  await expect(editor.locator("table")).toBeVisible();
  await expect(editor.locator(".katex").first()).toBeVisible();
  await expect(editor.locator(".mermaid-preview svg").first()).toBeVisible();
  await editor.locator("h1").click();
  await page.keyboard.press("End");
  await page.keyboard.insertText("!");
  await page.keyboard.press("Control+3");
  await expect(input).toHaveValue(
    /# Title![\s\S]*x\^2[\s\S]*\|[\s\S]*mermaid[\s\S]*A-->B/,
  );
});
