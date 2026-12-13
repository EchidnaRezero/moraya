import { test, expect } from "@playwright/test";
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const text =
      "# First\n\n[참고 문서](../notes/%ED%95%9C%20%EA%B8%80.md#section)\n\n[없는 파일](missing.md)\n\n[사이트](https://example.org)";
    Object.assign(window, {
      isTauri: true,
      __TAURI_INTERNALS__: {
        transformCallback: () => 1,
        metadata: { currentWindow: { label: "main" } },
        invoke: async (cmd: string, args: { linkedPath: string }) => {
          if (cmd !== "open_file") return 1;
          const target = args.linkedPath;
          if (!target || target === "C:/docs/first.md")
            return { path: "C:/docs/first.md", text };
          if (target === "../notes/한 글.md")
            return {
              path: "C:/notes/한 글.md",
              text:
                "# Second\n\n" + "Line\n\n".repeat(60) + "## Section\n\nHere",
            };
          throw Error("Missing " + target);
        },
      },
    });
  });
  await page.goto("/");
  await expect(page.locator(".ProseMirror h1")).toContainText("First");
});

test("Ctrl-click in the live editor and Alt-Left to return", async ({
  page,
}) => {
  const link = page.locator(".ProseMirror a").first();
  await link.click({ modifiers: ["Control"] });
  await expect(page.locator(".filename")).toContainText("한 글.md");
  await expect(page.locator(".ProseMirror h2")).toBeInViewport();
  await page.keyboard.press("Alt+ArrowLeft");
  await expect(page.locator(".filename")).toContainText("first.md");
});

test("Preview links support back, errors, and cancellation of a dirty buffer", async ({
  page,
}) => {
  await page.getByText("보기", { exact: true }).click();
  await page.getByText("참고 문서", { exact: true }).click();
  await expect(page.locator("article h2")).toBeInViewport();
  await page.getByRole("button", { name: "이전 문서" }).click();
  await page.getByText("없는 파일", { exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("missing.md");
  await page.getByText("사이트", { exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("로컬 문서");
  await page.keyboard.press("Control+2");
  const editor = page.locator("textarea");
  await editor.fill("[이동](another.md)");
  page.once("dialog", (dialog) => dialog.dismiss());
  await page.getByText("이동", { exact: true }).click();
  await expect(editor).toHaveValue("[이동](another.md)");
  await expect(page.locator(".filename")).toContainText("first.md");
});

test("At minimum width the controls fit and fonts are local", async ({
  page,
}) => {
  await page.setViewportSize({ width: 520, height: 360 });
  await page.keyboard.press("Control+2");
  await page.evaluate(() => document.fonts.ready);
  expect(await page.evaluate(() => document.body.scrollWidth)).toBe(520);
  expect(
    await page.evaluate(() =>
      Array.from(document.fonts)
        .filter((x) => x.status === "loaded")
        .map((x) => x.family)
        .join(" "),
    ),
  ).toMatch(/Pretendard/);
  await expect(
    page.getByRole("button", { name: "저장", exact: true }),
  ).toBeVisible();
});

test("Same-document links and UTF-8 heading IDs scroll without reopening the file", async ({
  page,
}) => {
  await page.keyboard.press("Control+2");
  const text =
    "[목차 이동](#한글-제목)\n\n" + "Line\n\n".repeat(60) + "## 한글 제목";
  await page.locator("textarea").fill(text);
  await page.locator("article a").click();
  await expect(page.locator("article h2")).toBeInViewport();
  await expect(page.locator("textarea")).toHaveValue(text);
  await expect(page.locator(".filename")).toContainText("first.md");
});
