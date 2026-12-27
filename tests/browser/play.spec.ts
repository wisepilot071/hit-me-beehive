import { expect, test } from "@playwright/test";
import { glance, openTitle, pastNotice, steer, watch } from "./helpers";

test("a new player gets hit, wakes a window and reaches the next route", async ({ page }) => {
  const troubles = watch(page);
  await openTitle(page);
  await pastNotice(page);
  await page.getByRole("button", { name: "Carry on" }).click();
  await page.getByRole("button", { name: "Use these" }).click();
  await expect.poll(async () => (await glance(page))?.phase, { timeout: 30_000 }).toBe("walk");
  const seen = new Set<string>();
  for (;;) {
    const now = await glance(page);
    if (!now) break;
    seen.add(now.phase);
    if (now.phase === "walk") await steer(page, now, now.woke > 0 || now.hits === 0 ? 0 : now.banked > 0 ? -7.2 : 0, now.hits === 0 ? -5 : now.woke > 0 ? -25.5 : now.banked > 0 ? -18.5 : -13);
    else for (const key of ["w", "a", "s", "d"]) await page.keyboard.up(key);
    await page.waitForTimeout(120);
  }
  expect([...seen]).toEqual(expect.arrayContaining(["walk", "fuse", "silence", "barrage", "cheer"]));
  await expect(page.getByText("Temple Yard: stamped")).toBeVisible({ timeout: 15_000 });
  await page.getByRole("button", { name: "Next: Red Snow Lane" }).click();
  await page.getByRole("button", { name: "Shake the cup" }).click();
  await page.getByRole("button", { name: "So be it" }).click();
  await expect(page.locator(".gift")).toHaveCount(3);
  expect(troubles).toEqual([]);
});

test("progress survives a reload, and every route can be opened for judges", async ({ page }) => {
  const troubles = watch(page);
  await openTitle(page);
  await page.evaluate(() => localStorage.setItem("hit-me", JSON.stringify({ version: 1, windows: ["mei", "lin"], finished: ["temple"], settings: { open: true } })));
  await page.reload();
  await pastNotice(page);
  await expect(page.getByText("2 of 35 windows lit")).toBeVisible();
  for (const name of ["Night Market", "The Gorge", "Inside the Hive", "The Old Harbour", "The School Field"]) {
    await page.getByRole("button", { name }).dispatchEvent("click");
    await expect(page.getByRole("button", { name: /Carry the chair/ })).toBeEnabled();
  }
  expect(troubles).toEqual([]);
});

test("the game still works when the browser blocks saving", async ({ page }) => {
  const troubles = watch(page);
  await page.addInitScript(() => { Object.defineProperty(globalThis, "localStorage", { get() { throw new Error("blocked"); } }); });
  await openTitle(page);
  await pastNotice(page);
  await expect(page.getByText("Which helmet is yours?")).toBeVisible();
  expect(troubles).toEqual([]);
});

test("a friend's link offers the same barrage", async ({ page }) => {
  await page.goto("./#dare=A.bearer.a1.rs");
  await pastNotice(page);
  await expect(page.getByText("1,000 rockets on Red Snow Lane")).toBeVisible();
});

test("a wrong link is ignored", async ({ page }) => {
  await page.goto("./#dare=nowhere.easy.zz.zz");
  await pastNotice(page);
  await expect(page.getByText("Which helmet is yours?")).toBeVisible();
});

test("a browser without 3D gets a clear message", async ({ page }) => {
  await page.addInitScript(() => { HTMLCanvasElement.prototype.getContext = () => null; });
  await page.goto("./");
  await expect(page.getByText("This browser cannot draw 3D pictures.")).toBeVisible();
});
