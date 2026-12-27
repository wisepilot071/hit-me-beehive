import type { Action, Input } from "../kit/input";
import { say, TEXT } from "../data/text";
import { DEVIL, POWER, RIVALS, RUN, TOWERS } from "../data/town";
import { distance } from "../rules/geometry";
import type { Night } from "../rules/night";
import { RIDE_REACH } from "../rules/rivals";
import { el } from "./dom";
import { MiniMap } from "./minimap";

const COLORS = ["#FFFFFF", ...RIVALS.map(({ cape }) => cape)];

/** Everything on the screen while running: goal, hits of every tower, ranking, map, breath, powers, the devil's life. */
export class Hud {
  readonly root = el("div", { class: "play" });
  private readonly goal = el("div", { class: "goal-line", role: "status" });
  private readonly towers = TOWERS.map((tower, index) => el("div", { class: "tower-chip", style: `--tone:${tower.color}` }, el("i", null, String(index + 1)), el("b", null, "0")));
  private readonly here = el("div", { class: "here" });
  private readonly bar = el("div", { class: "need" }, el("i"), this.here);
  private readonly rows = Array.from({ length: 8 }, () => el("li", null, el("i"), el("span"), el("b")));
  private readonly hits = el("div", { class: "big" }, "0");
  private readonly combo = el("div", { class: "combo" });
  private readonly light = el("div", { class: "light" });
  private readonly breath = el("div", { class: "breath" }, el("i"));
  private readonly rise = el("div", { class: "rise" }, el("b"), el("div", { class: "pips" }, ...TOWERS.map(({ color }) => el("i", { style: `--tone:${color}` }))), el("span"));
  private readonly jump = el("div", { class: "skill jump" }, el("i"), el("b", null, "Space"), el("span", null, TEXT.touch.jump));
  private readonly flash = el("div", { class: "skill flash" }, el("i"), el("b", null, "F"), el("span", null, TEXT.touch.flash));
  private readonly power = el("div", { class: "skill power" }, el("i"), el("b", null, "Q"), el("span"));
  private readonly devil = el("div", { class: "devil" }, el("b"), el("div", { class: "life" }, el("i")), el("div", { class: "charge" }, el("i"), el("span")));
  private readonly tip = el("div", { class: "teach" });
  private readonly ride = el("div", { class: "ride" });
  private readonly mirror = el("div", { class: "mirror" });
  private readonly tags = RIVALS.map(({ name, cape }) => el("div", { class: "tag", style: `--tone:${cape}` }, name));
  private readonly incoming = Array.from({ length: 3 }, () => el("div", { class: "incoming" }, el("i"), el("span")));
  private readonly touch = el("div", { class: "touch" });
  readonly map: MiniMap;
  private last = { hits: -1, place: 8, order: "", goal: "", phase: "" };

  constructor(layer: HTMLElement, private readonly night: Night, private readonly input: Input, pause: (help: boolean) => void) {
    this.map = new MiniMap(night, COLORS);
    this.root.append(
      el("div", { class: "goal" }, this.goal, el("div", { class: "tower-row" }, ...this.towers), this.devil), el("ol", { class: "ranking" }, ...this.rows), this.map.root,
      el("div", { class: "score" }, this.combo, el("div", { class: "score-row" }, this.hits, el("span", null, TEXT.play.hits)), this.bar, this.light, this.rise), el("div", { class: "skills" }, this.breath, el("div", { class: "skill-row" }, this.jump, this.flash, this.power)),
      this.ride, this.mirror, this.tip, ...this.tags, ...this.incoming, this.touch, el("button", { class: "pause-button", type: "button", onclick: () => pause(false) }, TEXT.touch.pause), el("button", { class: "help-button", type: "button", "aria-label": TEXT.help.open, onclick: () => pause(true) }, "?"));
    layer.append(this.root);
    this.buildTouch();
    input.onTouch = () => this.buildTouch();
  }

  private buildTouch(): void {
    if (!this.input.touch || this.touch.childElementCount > 0) return;
    this.root.classList.add("by-touch");
    for (const [action, name] of [["jump", TEXT.touch.jump], ["run", TEXT.touch.run], ["flash", TEXT.touch.flash], ["power", TEXT.touch.power], ["ride", TEXT.touch.ride], ["see", TEXT.touch.see]] as [Action, string][]) { const node = el("button", { type: "button", class: `use-${action}` }, name); this.input.button(node, action); this.touch.append(node); }
  }

  /** A line in the middle that fades by itself. */
  note(text: string, small = "", color = ""): void {
    this.root.querySelector(".note")?.remove();
    const node = el("div", { class: "note", style: color ? `--tone:${color}` : "" }, text, small && el("small", null, small));
    node.addEventListener("animationend", () => node.remove());
    this.root.append(node);
  }

  pop(text: string, x: number, y: number, look: string, color: string): void {
    if (this.root.querySelectorAll(".pop").length > 14) return;
    const node = el("div", { class: `pop ${look}`, style: `left:${x}px;top:${y}px;--tone:${color}` }, text);
    node.addEventListener("animationend", () => node.remove());
    this.root.append(node);
  }

  teach(text: string | null): void { this.tip.hidden = !text; if (text && this.tip.textContent !== text) this.tip.textContent = text; }

  /** `project` turns a place in the town into a place on the screen. */
  update(yaw: number, selfie: boolean, dt: number, size: { wide: number; high: number }, project: (x: number, y: number, z: number) => { x: number; y: number; seen: boolean }): { place: number; passed: string | null } {
    const { night } = this, { player, phase, def, left, here } = night, { goal: G } = TEXT, tower = TEXT.places[def.block], there = distance(player, night.plaza) < night.plaza.reach;
    const line = phase === "race" ? (there ? say(G.there, { left: Math.ceil(left), number: night.tower + 1 }) : say(G.race, { tower, number: night.tower + 1, left: Math.ceil(left) })) : phase === "fire" ? say(G.fire, { shots: night.shots }) : phase === "tally" ? (here >= def.need ? say(G.tally, { hits: here, tower }) : say(G.short, { need: def.need - here })) : phase === "reload" ? (here >= def.need ? TEXT.play.locked : say(G.short, { need: Math.max(1, def.need - here) })) : phase === "wake" ? say(G.wake, { devil: def.devil.name }) : phase === "devil" ? say(G.devil, { devil: def.devil.name }) : phase === "gift" ? say(G.gift, { number: night.tower + 1 }) : phase === "build" ? say(G.build, { number: night.tower + 1 }) : G.crowned;
    if (line !== this.last.goal) { this.last.goal = line; this.goal.textContent = line; this.goal.classList.remove("fresh"); void this.goal.offsetWidth; if (phase !== this.last.phase) this.goal.classList.add("fresh"); this.last.phase = phase; }
    this.root.style.setProperty("--tower", def.color);
    this.goal.toggleAttribute("data-low", phase === "gift" || phase === "wake" || phase === "devil" || selfie);
    this.towers.forEach((chip, index) => { chip.lastElementChild!.textContent = String(player.hitsAt[index]); chip.classList.toggle("now", index === night.tower); chip.classList.toggle("done", index < night.tower || (index === night.tower && player.powers.includes(def.power))); });
    if (player.hits !== this.last.hits) { this.last.hits = player.hits; this.hits.textContent = player.hits.toLocaleString("en"); this.hits.classList.remove("bump"); void this.hits.offsetWidth; this.hits.classList.add("bump"); }
    this.here.textContent = say(TEXT.play.here, { hits: here, need: def.need });
    (this.bar.firstElementChild as HTMLElement).style.transform = `scaleX(${Math.min(1, here / def.need)})`; this.bar.classList.toggle("full", here >= def.need);
    this.combo.textContent = player.combo > 1.15 ? say(TEXT.play.row, { row: player.combo.toFixed(1) }) : ""; this.combo.style.opacity = String(Math.min(1, player.comboTime));
    this.light.textContent = `${Math.floor(player.light)} ${TEXT.play.light}`;
    (this.breath.firstElementChild as HTMLElement).style.transform = `scaleX(${player.breath})`; this.breath.classList.toggle("low", player.breath < 0.2);
    this.jump.classList.add("ready"); this.jump.classList.toggle("on", player.y > 0.05); this.grow(player.powers);
    this.dial(this.flash, 1 - player.flashWait / RUN.flashWait, false);
    const chosen = player.powers[player.chosen]; this.power.hidden = !chosen;
    if (chosen) { this.dial(this.power, player.using === chosen ? player.usingTime / (POWER.seconds[chosen] * 1.6) : 1 - (player.waits[chosen] ?? 0) / POWER.wait, player.using !== null); this.power.style.setProperty("--tone", TOWERS.find(({ power }) => power === chosen)!.color); this.power.lastElementChild!.textContent = TEXT.powers[chosen].name; const own = this.touch.querySelector<HTMLElement>(".use-power"); if (own && own.textContent !== TEXT.powers[chosen].name) own.textContent = TEXT.powers[chosen].name; }
    this.root.classList.toggle("no-power", !chosen);
    this.devil.hidden = !night.devil;
    if (night.devil) { const { devil, charge } = night; this.devil.firstElementChild!.textContent = devil.name; (this.devil.children[1]!.firstElementChild as HTMLElement).style.transform = `scaleX(${Math.max(0, devil.life / devil.full)})`; const full = Math.min(1, charge / Math.min(DEVIL.charge, 14)); (this.devil.children[2]!.firstElementChild as HTMLElement).style.transform = `scaleX(${full})`; this.devil.children[2]!.lastElementChild!.textContent = charge > 0 ? `${say(TEXT.play.charge, { charge })}${full >= 0.5 ? `. ${TEXT.play.ready}` : ""}` : ""; this.devil.classList.toggle("ready", full >= 0.5); }
    const bike = player.bike >= 0 ? TEXT.play.off : night.bikes.some((entry) => entry.rider < 0 && distance(entry, player) < RIDE_REACH) ? TEXT.play.rider : ""; this.touch.querySelector(".use-ride")?.classList.toggle("ready", bike !== ""); this.ride.textContent = bike; this.ride.hidden = !bike || this.input.touch;
    this.mirror.hidden = !selfie;
    if (selfie) this.mirror.replaceChildren(el("b", null, TEXT.play.selfie), el("span", null, `${player.hits} ${TEXT.play.hits}`), el("span", null, say(TEXT.play.burnt, { share: Math.round((player.wear / 3) * 100) })));
    this.map.update(night, yaw, dt);
    this.label(size, project);
    return this.rank();
  }

  /** Eight dots fill on the way to the most powerful person in town. */
  private grow(powers: readonly string[]): void {
    const { rise } = this, count = powers.length;
    if (rise.dataset["count"] === String(count)) return;
    rise.dataset["count"] = String(count);
    rise.children[0]!.textContent = TEXT.ranks[count]!; rise.children[2]!.textContent = say(TEXT.play.rise, { count });
    [...rise.children[1]!.children].forEach((pip, index) => pip.classList.toggle("won", powers.includes(TOWERS[index]!.power)));
  }

  private dial(node: HTMLElement, share: number, on: boolean): void { const full = Math.max(0, Math.min(1, share)); node.style.setProperty("--full", `${full * 360}deg`); node.classList.toggle("ready", full >= 1); node.classList.toggle("on", on); }

  /** Names over the rivals, and arrows towards rockets that run through the streets nearby. */
  private label({ wide, high }: { wide: number; high: number }, project: (x: number, y: number, z: number) => { x: number; y: number; seen: boolean }): void {
    const { night } = this, { player } = night;
    this.tags.forEach((tag, index) => { const runner = night.runners[index + 1]!, far = distance(runner, player), at = project(runner.x, runner.y + 2.25, runner.z), on = at.seen && far < 42; tag.hidden = !on; if (on) { tag.style.transform = `translate(-50%, -100%) translate(${at.x}px, ${at.y}px) scale(${Math.max(0.62, 1.1 - far / 60)})`; tag.style.opacity = String(Math.min(1, 1.5 - far / 42)); } });
    const roamers = night.bolts.list.filter(({ kind, x, z }) => kind === 4 && Math.hypot(x - player.x, z - player.z) < 60);
    this.incoming.forEach((arrow, index) => {
      const bolt = roamers[index]; arrow.hidden = !bolt;
      if (!bolt) return;
      const at = project(bolt.x, bolt.y, bolt.z), inside = at.seen && at.x > 40 && at.x < wide - 40 && at.y > 90 && at.y < high - 60;
      let x = at.x, y = at.y - 34, turn = 180;
      if (!inside) { let dx = at.x - wide / 2, dy = at.y - high / 2; if (!at.seen) { dx = -dx; dy = Math.abs(dy) + high * 0.3; } const fit = Math.min((wide / 2 - 54) / Math.max(1, Math.abs(dx)), (high / 2 - 110) / Math.max(1, Math.abs(dy))); x = wide / 2 + dx * fit; y = high / 2 + dy * fit; turn = (Math.atan2(dy, dx) * 180) / Math.PI + 90; }
      arrow.style.transform = `translate(-50%, -50%) translate(${x}px, ${y}px)`; (arrow.firstElementChild as HTMLElement).style.rotate = `${turn}deg`; arrow.style.setProperty("--tone", bolt.color); arrow.lastElementChild!.textContent = `${Math.round(Math.hypot(bolt.x - player.x, bolt.z - player.z))} m`;
    });
  }

  private rank(): { place: number; passed: string | null } {
    const { night, last } = this, order = night.ranking(), key = order.map((runner) => `${runner.id}:${runner.hits}`).join(), place = order.findIndex(({ id }) => id === 0) + 1, before = last.place;
    if (key === last.order) return { place, passed: null };
    last.order = key; last.place = place;
    order.forEach((runner, index) => { const row = this.rows[index]!; row.className = runner.id === 0 ? "me" : ""; row.style.setProperty("--tone", COLORS[runner.id]!); row.children[1]!.textContent = runner.id === 0 ? TEXT.play.you : runner.name; row.children[2]!.textContent = runner.hits.toLocaleString("en"); row.classList.toggle("far", index > 3 && runner.id !== 0); });
    return { place, passed: place < before ? order[place]?.name ?? null : place > before ? `-${order[place - 2]?.name ?? ""}` : null };
  }
}
