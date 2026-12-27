import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";
import { OUTFITS } from "../../src/data/palettes";
import { TEXT } from "../../src/data/text";
import { PROJECTS, TOWERS } from "../../src/data/town";

const words = (value: unknown): string[] => (typeof value === "string" ? [value] : value && typeof value === "object" ? Object.values(value).flatMap(words) : []);
const files = (folder: string): string[] => readdirSync(folder, { withFileTypes: true }).flatMap((entry) => (entry.isDirectory() ? files(join(folder, entry.name)) : [join(folder, entry.name)]));

test("all text is plain English letters", () => { for (const word of words(TEXT)) expect(word, word).toMatch(/^[\x20-\x7e]*$/); });

test("no other script hides in the source", () => {
  const strange = /[^\x00-\x7f]/;
  for (const file of [...files("src"), "index.html"].filter((name) => /\.(ts|css|html)$/.test(name))) expect(strange.test(readFileSync(file, "utf8")), file).toBe(false);
});

test("no file grows beyond 300 lines", () => { for (const file of files("src").filter((name) => name.endsWith(".ts"))) expect(readFileSync(file, "utf8").split("\n").length, file).toBeLessThanOrEqual(300); });

test("every tower, power and project has its words", () => {
  for (const { block, power } of TOWERS) { expect(TEXT.places[block]).toBeTruthy(); expect(TEXT.powers[power].line).toBeTruthy(); }
  expect(TEXT.ranks).toHaveLength(TOWERS.length + 1); expect(OUTFITS).toHaveLength(TOWERS.length + 1);
  for (const { id } of PROJECTS) expect(TEXT.build[id].name).toBeTruthy();
});
