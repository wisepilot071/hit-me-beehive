import type { Random } from "../core/random";
import { FAMILIES, familiesOf } from "../data/families";
import { ENVELOPES, GIFTS, LENDABLE, PAIRS, SUITS, type EnvelopeId, type GiftId, type PairId } from "../data/gifts";
import { STAGES, type StageId } from "../data/stages";

/** Price of each window: the stage's total cost, shared out by weight and scaled by the difficulty mode. */
export function priceOf(id: string, scale = 1): number {
  const family = FAMILIES.find((entry) => entry.id === id);
  if (!family) return 0;
  const all = familiesOf(family.stage), sum = all.reduce((total, entry) => total + entry.weight, 0);
  return Math.round((STAGES[family.stage].cost * scale * family.weight) / sum / 5) * 5;
}

/** Families of a stage that are still in the dark, with their price. */
export const darkWindows = (stage: StageId, lit: readonly string[], scale = 1): { id: string; price: number }[] =>
  familiesOf(stage).filter((family) => !lit.includes(family.id)).map((family) => ({ id: family.id, price: priceOf(family.id, scale) }));

export type EndingId = "few" | "many" | "all";
export const endingFor = (windows: number, total: number = FAMILIES.length): EndingId => (windows >= total ? "all" : windows < 12 ? "few" : "many");

export interface Offer { id: GiftId; lent: boolean; suits: boolean; fresh: boolean }

/**
 * Three gifts on a red cloth: one that suits the route, the newest one, and one at random that was not used last time.
 * There are never two "press Q" gifts, and Auntie Mei lends what is missing.
 */
export function offerGifts(stage: StageId, owned: readonly GiftId[], lastUsed: readonly GiftId[], random: Random): Offer[] {
  const offers: Offer[] = [];
  const fits = (id: GiftId) => !offers.some((offer) => offer.id === id) && !(GIFTS[id].use === "press" && offers.some((offer) => GIFTS[offer.id].use === "press"));
  const add = (id: GiftId | undefined, lent: boolean, marks: Partial<Offer> = {}) => {
    if (id && offers.length < 3 && fits(id)) offers.push({ id, lent, suits: false, fresh: false, ...marks });
  };
  const suited = SUITS[stage];
  const glowing = suited && owned.includes(suited) ? suited : "drum";
  add(glowing, !owned.includes(glowing), { suits: true });
  add(owned.at(-1), false, { fresh: true });
  const rest = owned.filter((id) => fits(id)), unused = rest.filter((id) => !lastUsed.includes(id));
  if (rest.length > 0) add(random.pick(unused.length > 0 ? unused : rest), false);
  for (const id of LENDABLE) add(id, true);
  // An owned gift that is left over still beats an empty place on the cloth.
  for (const id of owned) add(id, false);
  return offers;
}

export function pairOf(gifts: readonly GiftId[]): PairId | null {
  return PAIRS.find((pair) => pair.gifts.every((id) => gifts.includes(id)))?.id ?? null;
}

export interface EnvelopeNeeds { last: EnvelopeId | null; burning: boolean; worn: boolean; visor: boolean; catFound: boolean; keepsakes: boolean }

/** Never empty, never harmful, never the same twice in a row. A surprise that would do nothing turns into luck. */
export function openEnvelope(random: Random, needs: EnvelopeNeeds): EnvelopeId {
  let lot = random.next() * 100, found: EnvelopeId = "luck";
  for (const entry of ENVELOPES) {
    if (lot < entry.share) { found = entry.id; break; }
    lot -= entry.share;
  }
  const idle = (found === "water" && !needs.burning && !needs.worn) || (found === "glass" && !needs.visor) || (found === "cat" && needs.catFound) || (found === "keepsake" && !needs.keepsakes);
  if (idle) found = "luck";
  return found === needs.last ? (found === "luck" ? "voice" : "luck") : found;
}
