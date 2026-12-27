import type { Save } from "../core/save";
import { FAMILIES, familiesOf } from "../data/families";
import { RUN, type StageId } from "../data/stages";
import { say, TEXT } from "../data/text";
import { button, el, sheet, type Screens } from "./dom";

export type MapChoice = { kind: "stage"; stage: StageId } | { kind: "setup" | "mode" | "settings" | "book" };

/** Ink lines of the seven stages on the paper map, and where their name stands. */
const LINES: Partial<Record<StageId, { path: string; label: [number, number]; letter: string }>> = {
  temple: { path: "M300 395 L300 352", label: [300, 425], letter: "" },
  A: { path: "M300 350 C286 318 226 330 206 296 S176 236 132 232", label: [120, 262], letter: "A" },
  B: { path: "M132 230 C98 198 104 154 142 138 S214 134 236 104", label: [112, 118], letter: "B" },
  C: { path: "M236 102 C262 84 268 50 306 44 S362 66 376 92", label: [300, 28], letter: "C" },
  D: { path: "M376 92 C420 100 430 132 418 162 S452 214 488 208", label: [482, 128], letter: "D" },
  E: { path: "M488 208 C520 232 512 278 474 292 S418 316 404 340", label: [512, 312], letter: "E" },
  finale: { path: "M404 340 C380 352 352 330 344 300 S318 250 302 240", label: [318, 214], letter: "" },
};
const NEXT: Partial<Record<StageId, StageId>> = { A: "temple", B: "A", C: "B", D: "C", E: "D", finale: "E" };

export const isOpen = (save: Save, stage: StageId): boolean => save.data.settings.open || !NEXT[stage] || save.data.finished.includes(NEXT[stage]!);
export const nightOpen = (save: Save): boolean => save.data.settings.open || save.data.finished.includes("finale");

const NS = "http://www.w3.org/2000/svg";
function svg(tag: string, attributes: Record<string, string | number>, ...children: (Node | string)[]): SVGElement {
  const node = document.createElementNS(NS, tag);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, String(value));
  node.append(...children);
  return node;
}

/** The town on folded paper. Lit windows shine through pinholes, locked routes are visible but dark. */
export function mapScreen(screens: Screens, save: Save, suggestion: StageId): Promise<MapChoice> {
  return screens.show<MapChoice>("table map", (done) => {
    const { data } = save;
    let chosen: StageId = isOpen(save, suggestion) ? suggestion : "temple";
    const side = el("div", { class: "map-side" }), picture = svg("svg", { viewBox: "0 0 600 450", role: "img", "aria-label": TEXT.map.heading });
    picture.append(svg("rect", { width: 600, height: 450, fill: "#dccba3" }), svg("path", { d: "M0 150 L600 162 M0 300 L600 290 M200 0 L196 450 M400 0 L406 450", stroke: "#bca87c", "stroke-width": 2, fill: "none" }), svg("path", { d: "M600 230 C560 260 540 330 470 372 S420 450 420 450 L600 450 Z", fill: "#a9b3a0" }));
    // Blocks of houses, so that it reads as a town.
    for (let block = 0; block < 64; block += 1) { const x = 24 + ((block * 97) % 540), y = 24 + ((block * 61) % 390); picture.append(svg("rect", { x, y, width: 14 + (block % 4) * 6, height: 10 + (block % 3) * 5, fill: block % 5 ? "#cdb98d" : "#c2ab7d", transform: `rotate(${(block % 7) - 3} ${x} ${y})` })); }
    const groups = new Map<StageId, SVGElement>();
    for (const stage of RUN) {
      const line = LINES[stage]!, open = isOpen(save, stage), ink = open ? "#7a120e" : "#8d7c5a", group = svg("g", { class: "route", tabindex: 0, role: "button", "aria-label": TEXT.stage[stage].name });
      const path = svg("path", { class: "line", d: line.path, fill: "none", stroke: ink, "stroke-width": open ? 9 : 6, "stroke-linecap": "round", ...(open ? {} : { "stroke-dasharray": "3 11" }) }) as SVGPathElement;
      group.append(svg("path", { d: line.path, fill: "none", stroke: "transparent", "stroke-width": 40 }), path);
      if (line.letter) group.append(svg("rect", { x: line.label[0] - 17, y: line.label[1] - 22, width: 34, height: 32, fill: open ? "#c4281c" : "#8d7c5a" }), svg("text", { x: line.label[0], y: line.label[1] + 3, "text-anchor": "middle", fill: "#fff3d6", "font-family": "Dela Gothic One", "font-size": 24 }, line.letter));
      else group.append(svg("text", { x: line.label[0], y: line.label[1], "text-anchor": "middle", fill: ink, "font-family": "Dela Gothic One", "font-size": 17 }, TEXT.stage[stage].name));
      const families = familiesOf(stage), length = path.getTotalLength?.() || 100;
      families.forEach((family, index) => {
        const at = path.getPointAtLength(((index + 1) / (families.length + 1)) * length), lit = data.windows.includes(family.id), off = index % 2 ? 15 : -15;
        if (lit) group.append(svg("circle", { cx: at.x + off, cy: at.y + (index % 3) * 5 - 5, r: 10, fill: "#ffc21a", opacity: 0.4 }));
        group.append(svg("circle", { cx: at.x + off, cy: at.y + (index % 3) * 5 - 5, r: 4.6, fill: lit ? "#fff0b0" : "#4c3d28" }));
      });
      if (data.catHint === stage && !data.cats.includes(stage)) { const at = path.getPointAtLength(length * 0.6); group.append(svg("path", { d: `M${at.x - 9} ${at.y - 20} l3 -9 l5 5 l5 -5 l3 9 a8 8 0 1 1 -16 0`, fill: "#191315" })); }
      const choose = () => { chosen = stage; paint(); };
      group.addEventListener("click", choose);
      group.addEventListener("keydown", (event) => { const key = (event as KeyboardEvent).key; if (key === "Enter" || key === " ") { event.preventDefault(); choose(); } });
      groups.set(stage, group);
      picture.append(group);
    }
    const marker = svg("path", { d: "M0 0 L-9 -22 A11 11 0 1 1 9 -22 Z", fill: "#e8a317", stroke: "#2a2420", "stroke-width": 3 });
    picture.append(marker);

    function paint(): void {
      const line = LINES[chosen], open = chosen === "night" ? nightOpen(save) : isOpen(save, chosen), marks = data.marks[chosen], again = data.finished.includes(chosen);
      groups.forEach((group, stage) => group.querySelector(".line")!.setAttribute("stroke-width", String(stage === chosen ? 14 : isOpen(save, stage) ? 9 : 6)));
      if (line) { const path = groups.get(chosen)!.querySelector(".line") as SVGPathElement, at = path.getPointAtLength((path.getTotalLength?.() || 0) / 2); marker.setAttribute("transform", `translate(${at.x} ${at.y - 4})`); }
      const lit = familiesOf(chosen).filter((family) => data.windows.includes(family.id)).length, go = button(again ? TEXT.map.again : TEXT.map.go, () => done({ kind: "stage", stage: chosen }));
      go.disabled = !open;
      go.dataset["first"] = "1";
      side.replaceChildren(
        el("h3", null, TEXT.stage[chosen].name), el("p", null, chosen === "night" ? TEXT.map.nightLine : `${TEXT.stage[chosen].idea}.`),
        ...(open && marks && chosen !== "night" ? [el("p", null, say(TEXT.map.marks, { windows: `${lit}/${familiesOf(chosen).length}`, hits: marks.hits.toLocaleString("en"), chain: marks.chain.toFixed(1) }))] : []),
        ...(open || !NEXT[chosen] ? [] : [el("p", null, say(TEXT.map.locked, { name: TEXT.stage[NEXT[chosen]!].name }))]),
        ...(data.catHint === chosen && !data.cats.includes(chosen) ? [el("p", null, TEXT.map.cat)] : []), go,
        ...(nightOpen(save) && chosen !== "night" ? [button(TEXT.map.night, () => { chosen = "night"; paint(); }, "plain")] : []),
      );
    }
    paint();
    queueMicrotask(() => { paint(); side.querySelector<HTMLElement>("[data-first]")?.focus({ preventScroll: true }); });
    const small = (text: string, kind: "setup" | "mode" | "settings" | "book") => button(text, () => done({ kind }), "quiet");
    return [sheet("map-sheet", el("div", { class: "row", style: "justify-content:space-between" }, el("h2", null, TEXT.map.heading), el("b", null, say(TEXT.map.windows, { lit: data.windows.filter((id) => FAMILIES.some((family) => family.id === id)).length }))),
      el("div", { class: "map-grid" }, picture as unknown as HTMLElement, side),
      el("div", { class: "map-foot" }, small(say(TEXT.map.mode, { mode: TEXT.mode[data.mode].name }), "mode"), small(TEXT.map.setup, "setup"), small(TEXT.map.book, "book"), small(TEXT.map.settings, "settings")))];
  });
}
