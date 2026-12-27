import "./ui/style.css";
import { Sound } from "./audio/sound";
import { createFollowCamera } from "./camera/follow";
import { VisorOverlay } from "./camera/visor";
import { Flow } from "./core/flow";
import { firstLevel, type QualityChoice } from "./core/quality";
import { Save } from "./core/save";
import type { App } from "./core/session";
import { createInput } from "./kit/input";
import { createStage, type Stage } from "./kit/stage";
import { TEXT } from "./data/text";
import { el, Screens, sheet } from "./ui/dom";
import { connectMenus } from "./ui/padMenu";
import { settingsScreen } from "./ui/settings";

const root = document.getElementById("game")!;
const save = new Save();
// Signs and lanterns are painted with these letters, so the fonts must be there first.
await Promise.all(['20px "Dela Gothic One"', '20px "Atkinson Hyperlegible"', '700 20px "Atkinson Hyperlegible"'].map((font) => document.fonts.load(font))).catch(() => undefined);

const layer = el("div", { class: "layer" });
root.append(layer);

/** Without WebGL there is no game, but there can be a clear sentence instead of a black page. */
function openStage(): Stage {
  try { return createStage(root, firstLevel(save.data.settings.quality)); } catch (error) {
    layer.append(el("div", { class: "screen table" }, sheet("no-picture", el("h2", null, TEXT.noPicture.heading), el("p", null, TEXT.noPicture.body))));
    throw error;
  }
}
const stage = openStage();
root.prepend(stage.canvas);
const screens = new Screens(layer), sound = new Sound(), input = createInput(root), visor = new VisorOverlay(root);

let quality: QualityChoice = "auto";
function apply(): void {
  const { settings } = save.data;
  sound.volumes(settings.music, settings.effects);
  document.documentElement.classList.toggle("large", settings.large);
  root.classList.toggle("left-hand", settings.left);
  input.toggleTurn = settings.toggle;
  if (settings.quality !== quality) { quality = settings.quality; stage.setLevel(firstLevel(quality), quality !== "auto"); }
}
apply();

const app: App = { stage, save, sound, input, screens, layer, camera: createFollowCamera(stage.camera), visor, settings: () => settingsScreen(screens, save, apply) };
const flow = new Flow(app);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) void flow.session?.pause();
  sound.pause(document.hidden || stage.paused);
});
for (const gesture of ["pointerup", "touchend", "click", "keydown"]) addEventListener(gesture, () => { if (!stage.paused) sound.unlock(); });
connectMenus(layer, input);
stage.start();
// The browser test reads the state of the game from here. Nothing in the game uses it.
Object.assign(globalThis, { hitMe: { flow, save, stage } });
await flow.start();
