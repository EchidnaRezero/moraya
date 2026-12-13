import { test, expect } from "@playwright/test";

test("Ctrl+wheel scales the page around the pointer, leaving the toolbar unchanged", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /새 Markdown 문서/ }).click();
  const live = page.locator(".ProseMirror");
  await expect(live).toBeVisible();
  const scale = page.getByRole("button", { name: "기본 배율" });
  const header = await page.locator("header").boundingBox();
  const initial = (await live.boundingBox())!;
  await page.getByRole("button", { name: "확대", exact: true }).click();
  await expect(scale).toHaveText("110%");
  expect((await live.boundingBox())!.width / initial.width).toBeCloseTo(1.1, 2);
  await expect(page.getByText("저장 안 됨")).toHaveCount(0);
  await page.keyboard.press("Control+0");
  await page.keyboard.press("Control+3");
  const source = "# Zoom\n\n" + "hello world\n\n".repeat(100);
  await page.locator("textarea").fill(source);
  await page.keyboard.press("Control+1");
  const doc = page.locator("article");
  await expect(doc).toBeVisible();
  const before = (await doc.boundingBox())!;
  await page.mouse.move(410, 315);
  await page.keyboard.down("Control");
  await page.mouse.wheel(0, -120);
  await page.keyboard.up("Control");
  await expect(scale).toHaveText("110%");
  const after = (await doc.boundingBox())!;
  expect(after.width / before.width).toBeCloseTo(1.1, 2);
  expect(Math.abs(after.y + (315 - before.y) * 1.1 - 315)).toBeLessThan(2);
  expect(Math.abs(after.x + (410 - before.x) * 1.1 - 410)).toBeLessThan(2);
  expect(await page.locator("header").boundingBox()).toEqual(header);
  await page.mouse.wheel(0, 130);
  await expect.poll(async () => (await doc.boundingBox())!.y).toBeLessThan(after.y);
  await expect(scale).toHaveText("110%");
  await page.keyboard.press("Control+-");
  await expect(scale).toHaveText("100%");
  await page.keyboard.press("Control+3");
  await expect(page.locator("textarea")).toHaveValue(source);
});

test("Typst sheets scale proportionally", async ({ page }) => {
  await page.addInitScript(() => Object.assign(window, {
    isTauri: true,
    __TAURI_INTERNALS__: {
      transformCallback: () => 1,
      metadata: { currentWindow: { label: "main" } },
      invoke: async (cmd: string) => cmd === "open_file"
        ? { path: "C:/docs/example.typ", text: "Hello" }
        : cmd === "typst_compile_source"
          ? ['<svg xmlns="http://www.w3.org/2000/svg" width="400" height="600"></svg>']
          : 1,
    },
  }));
  await page.goto("/");
  await page.keyboard.press("Control+1");
  const sheet = page.locator(".pages img");
  await expect(sheet).toBeVisible();
  const base = (await sheet.boundingBox())!;
  await page.keyboard.press("Control+=");
  await expect(page.getByRole("button", { name: "기본 배율" })).toHaveText("110%");
  const next = (await sheet.boundingBox())!;
  expect(next.width / base.width).toBeCloseTo(1.1, 2);
  expect(next.height / base.height).toBeCloseTo(1.1, 2);
});
