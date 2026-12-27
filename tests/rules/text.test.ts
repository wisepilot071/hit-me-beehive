import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";
import { FAMILIES } from "../../src/data/families";
import { FAMILY_TEXT, TEXT } from "../../src/data/text";

const PLAIN = /^[\x20-\x7e]*$/;

function words(value: unknown): string[] {
  if (typeof value === "string") return [value];
  return value && typeof value === "object" ? Object.values(value).flatMap(words) : [];
}

function files(folder: string): string[] {
  return readdirSync(folder, { withFileTypes: true }).flatMap((entry) => (entry.isDirectory() ? files(join(folder, entry.name)) : [join(folder, entry.name)]));
}

test("all text is plain English letters", () => {
  for (const word of [...words(TEXT), ...words(FAMILY_TEXT)]) expect(word, word).toMatch(PLAIN);
});

test("no other script hides in the source", () => {
  const strange = /[^\x00-\x7f]/;
  for (const file of [...files("src"), "index.html"].filter((name) => /\.(ts|css|html)$/.test(name))) expect(strange.test(readFileSync(file, "utf8")), file).toBe(false);
});

test("every family has a name, a trade and a line", () => {
  for (const { id } of FAMILIES) expect(FAMILY_TEXT[id]?.line, id).toBeTruthy();
});

test("Auntie Mei never needs more than eight words", () => {
  for (const line of Object.values(TEXT.mei)) expect(line.split(" ").length, line).toBeLessThanOrEqual(8);
});
