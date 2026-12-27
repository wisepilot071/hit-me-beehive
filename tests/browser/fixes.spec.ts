import { expect, test, type Page } from "@playwright/test";
import { openTitle, pastNotice, watch } from "./helpers";

const OPEN = { version: 1, windows: ["mei"], finished: ["temple"], settings: { open: true } };

/** Starts a stage from the map without the sticks and gifts. */
const jump = (page: Page, stage: string) => page.evaluate((stage) => { void (globalThis as any).hitMe.flow.route(stage); }, stage);
const playing = (page: Page) => expect.poll(() => page.evaluate(() => (globalThis as any).hitMe.flow.session?.route.state.clock.time ?? 0), { timeout: 30_000 }).toBeGreaterThan(0.2);

test("pausing after the last fall cannot freeze the next try", async ({ page }) => {
  const troubles = watch(page);
  await openTitle(page, OPEN);
  await pastNotice(page);
  await jump(page, "temple");
  await playing(page);
  await page.evaluate(() => {
    const { session } = (globalThis as any).hitMe.flow, { state } = session.route;
    state.falls = 2;
    state.chair.z = -5;
    const wait = setInterval(() => {
      if (state.phase === "fuse" || state.phase === "silence") state.phaseTime = 99;
      if (state.phase === "barrage") { for (const coat of state.body.coats) coat.up = false; }
      if (state.phase === "over") { clearInterval(wait); void session.pause(); }
    }, 20);
  });
  await expect(page.getByText("The chair rests")).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText("Paused")).toHaveCount(0);
  await page.getByRole("button", { name: "Try again from the last fire" }).click();
  await playing(page);
  expect(troubles).toEqual([]);
});

test("a gamepad can pick a route and press its button", async ({ page }) => {
  await page.addInitScript(() => {
    const pad = { buttons: Array.from({ length: 17 }, () => ({ pressed: false })), axes: [0, 0, 0, 0] };
    Object.assign(globalThis, { pad });
    navigator.getGamepads = () => [pad as unknown as Gamepad, null, null, null];
  });
  await openTitle(page, OPEN);
  await pastNotice(page);
  await page.getByRole("button", { name: "The Gorge" }).focus();
  // Held until the page has seen it: gamepads are asked once per picture, and a busy machine may skip some.
  await page.evaluate(() => { (globalThis as any).pad.buttons[0].pressed = true; });
  await expect(page.locator(".map-side h3")).toHaveText("The Gorge");
});

test("graphics quality can go back to automatic", async ({ page }) => {
  await openTitle(page, OPEN);
  await pastNotice(page);
  const level = () => page.evaluate(() => (globalThis as any).hitMe.stage.level as number), first = await level();
  await page.getByRole("button", { name: "Settings" }).click();
  await page.locator("select").selectOption("low");
  expect(await level()).toBe(3);
  await page.locator("select").selectOption("auto");
  expect(await level()).toBe(first < 3 ? first : 3);
});

test("a key held while the street is being built still carries the chair", async ({ page }) => {
  await openTitle(page, OPEN);
  await pastNotice(page);
  await page.keyboard.down("w");
  await jump(page, "temple");
  await playing(page);
  await page.keyboard.down("w");
  await expect.poll(() => page.evaluate(() => (globalThis as any).hitMe.flow.session.route.state.chair.z), { timeout: 10_000 }).toBeLessThan(2);
});
