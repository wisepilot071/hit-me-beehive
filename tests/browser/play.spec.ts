import { expect, test } from "@playwright/test";
import { jump, OPEN, openTitle, pastNotice, playing, watch } from "./helpers";

test("a new player gets hit, beats the first devil, takes its power and builds", async ({ page }) => {
  // A real race, a real fire and a real fight, and the tower fires again if the first try falls short.
  test.setTimeout(300_000);
  const troubles = watch(page);
  await openTitle(page);
  await pastNotice(page);
  await expect(page.getByText("A true festival in Taiwan")).toBeVisible();
  await page.getByRole("button", { name: "Go on" }).click();
  await expect(page.getByText("Eight devils of sickness")).toBeVisible();
  await page.getByRole("button", { name: "Run", exact: true }).click();
  await playing(page);
  const seen = new Set<string>();
  // Runs with the keys, seen from the camera, as a person would: to the square, into the rings, through the devil.
  for (const end = Date.now() + 210_000; Date.now() < end;) {
    const now = await page.evaluate(() => {
      const { session } = (globalThis as any).hitMe.flow, { night, app } = session, { player, plaza, devil, phase, charge } = night, ring = night.bolts.list.filter((bolt: any) => bolt.kind === 1).sort((a: any, b: any) => Math.hypot(a.toX - player.x, a.toZ - player.z) - Math.hypot(b.toX - player.x, b.toZ - player.z))[0];
      const goal = phase === "devil" && charge >= 5 ? devil : ring ? { x: ring.toX, z: ring.toZ } : { x: plaza.x, z: plaza.z + 3 }, dx = goal.x - player.x, dz = goal.z - player.z, { yaw } = app.camera;
      return { phase, side: Math.cos(yaw) * dx - Math.sin(yaw) * dz, ahead: -Math.sin(yaw) * dx - Math.cos(yaw) * dz, strike: phase === "devil" && charge >= 5 && Math.hypot(dx, dz) < 10, powers: player.powers.length };
    });
    seen.add(now.phase);
    if (now.phase === "build") break;
    for (const [key, on] of [["w", now.ahead > 0.6], ["s", now.ahead < -0.6], ["a", now.side < -0.6], ["d", now.side > 0.6]] as const) await (on ? page.keyboard.down(key) : page.keyboard.up(key));
    if (now.strike) await page.keyboard.press("f");
    await page.waitForTimeout(70);
  }
  expect([...seen]).toEqual(expect.arrayContaining(["race", "fire", "wake", "devil", "gift", "build"]));
  await expect(page.getByText("Light for the town")).toBeVisible();
  await page.getByRole("button", { name: /New street lamps/ }).click();
  await expect(page.getByText(/Level 2 starts in/)).toBeVisible();
  // The next level comes by itself.
  await expect(page.locator(".tower-chip.now i")).toHaveText("2", { timeout: 25_000 });
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("hit-me")!).night)).toMatchObject({ tower: 1, powers: ["thunder"], projects: ["lamps"] });
  expect(troubles).toEqual([]);
});

test("a night goes on after a reload", async ({ page }) => {
  const troubles = watch(page), night = { tower: 3, hits: [120, 90, 80, 70, 60, 50, 40, 30], hitsAt: [30, 40, 50, 0, 0, 0, 0, 0], light: 77, powers: ["thunder", "orb", "heal"], grades: { thunder: 2 }, projects: ["lamps", "blossom"] };
  await openTitle(page, { ...OPEN, night, reached: 3 });
  await pastNotice(page);
  await page.getByRole("button", { name: "Run to level 4" }).click();
  await playing(page);
  await expect(page.locator(".score .big")).toHaveText("120");
  await expect(page.locator(".tower-chip.now i")).toHaveText("4");
  expect(troubles).toEqual([]);
});

test("every level can be opened for judges", async ({ page }) => {
  await openTitle(page, OPEN);
  await pastNotice(page);
  await expect(page.locator(".tower-card:enabled")).toHaveCount(8);
});

test("the vote at the end names a mayor", async ({ page }) => {
  const troubles = watch(page);
  await openTitle(page, OPEN);
  await pastNotice(page);
  await page.locator(".tower-card").nth(7).click();
  await playing(page);
  await page.evaluate(() => { const { night } = (globalThis as any).hitMe.flow.session; night.player.hits = 5000; night.enter("build"); });
  await page.getByRole("button", { name: "Let the town vote" }).click();
  await expect(page.getByRole("heading", { name: "Mayor of Yanshui" })).toBeVisible({ timeout: 15_000 });
  await page.getByRole("button", { name: "Back to the start" }).click();
  await expect(page.getByText("Best night: 5,000 hits")).toBeVisible();
  expect(troubles).toEqual([]);
});

test("the game still works when the browser blocks saving", async ({ page }) => {
  const troubles = watch(page);
  await page.addInitScript(() => { Object.defineProperty(globalThis, "localStorage", { get() { throw new Error("blocked"); } }); });
  await openTitle(page);
  await pastNotice(page);
  await expect(page.getByText("A true festival in Taiwan")).toBeVisible();
  expect(troubles).toEqual([]);
});

test("pausing stops the night, and the keys work again afterwards", async ({ page }) => {
  await openTitle(page, OPEN);
  await pastNotice(page);
  await jump(page, 1);
  await playing(page);
  await page.keyboard.press("Escape");
  await expect(page.getByText("A short breath")).toBeVisible();
  const time = () => page.evaluate(() => (globalThis as any).hitMe.flow.session.night.time as number), before = await time();
  await page.waitForTimeout(500);
  expect(await time()).toBe(before);
  await page.getByRole("button", { name: "Run on", exact: true }).click();
  await page.keyboard.down("w");
  await expect.poll(() => page.evaluate(() => { const { player } = (globalThis as any).hitMe.flow.session.night; return Math.hypot(player.vx, player.vz); }), { timeout: 10_000 }).toBeGreaterThan(3);
});

test("graphics quality can go back to automatic", async ({ page }) => {
  await openTitle(page, OPEN);
  await pastNotice(page);
  const level = () => page.evaluate(() => (globalThis as any).hitMe.stage.level as number), first = await level();
  await page.getByRole("button", { name: "Settings" }).click();
  await page.locator("select").selectOption("low");
  expect(await level()).toBe(3);
  await page.locator("select").selectOption("auto");
  expect(await level()).toBeLessThanOrEqual(3);
  expect(first).toBeLessThanOrEqual(3);
});

test("a phone shows its own buttons, and what they do", async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }), troubles = watch(page);
  await openTitle(page, OPEN);
  await page.touchscreen.tap(60, 60);
  await page.getByRole("button", { name: "Play", exact: true }).tap({ timeout: 20_000 });
  await jump(page, 0);
  await playing(page);
  for (const name of ["Jump", "Run", "Flash", "Ride", "See me"]) await expect(page.getByRole("button", { name, exact: true })).toBeVisible();
  await page.getByRole("button", { name: "How to play" }).tap();
  await expect(page.getByText("Turns gold next to a bike")).toBeVisible();
  await page.getByRole("button", { name: "Got it" }).tap();
  await expect(page.getByText("Turns gold next to a bike")).toBeHidden();
  expect(troubles).toEqual([]);
  await page.close();
});

test("a gamepad can press a button in the menu", async ({ page }) => {
  await page.addInitScript(() => {
    const pad = { buttons: Array.from({ length: 17 }, () => ({ pressed: false })), axes: [0, 0, 0, 0] };
    Object.assign(globalThis, { pad });
    navigator.getGamepads = () => [pad as unknown as Gamepad, null, null, null];
  });
  await openTitle(page, OPEN);
  await pastNotice(page);
  await page.getByRole("button", { name: "Settings" }).focus();
  // Held until the page has seen it: gamepads are asked once per picture, and a busy machine may skip some.
  await page.evaluate(() => { (globalThis as any).pad.buttons[0].pressed = true; });
  await expect(page.getByText("Open every level")).toBeVisible();
});

test("a browser without 3D gets a clear message", async ({ page }) => {
  await page.addInitScript(() => { HTMLCanvasElement.prototype.getContext = () => null; });
  await page.goto("./");
  await expect(page.getByText("This browser cannot draw 3D pictures.")).toBeVisible();
});
