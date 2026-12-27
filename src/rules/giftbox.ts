import { GIFT_POWER, GIFTS, LENDABLE, type EnvelopeId, type GiftId } from "../data/gifts";
import { GOLDEN } from "../data/tuning";
import { dowse, emptyPole, fillPole, mendCoat, mendVisor } from "./damage";
import { freeHits } from "./hits";
import { clearMist } from "./sickness";
import { hasGift, isPair, type RouteState } from "./state";

/** "Press Q" gifts are full again before every barrage. */
export function refillGifts(state: RouteState): void {
  for (const gift of state.gifts) gift.left = gift.lent ? (GIFTS[gift.id].lentUses ?? GIFTS[gift.id].uses) : GIFTS[gift.id].uses;
}

export function useGift(state: RouteState): void {
  const gift = state.gifts.find((entry) => GIFTS[entry.id].use === "press");
  if (!gift || gift.left <= 0) return;
  let useful = true;
  if (gift.id === "towel") useful = dowse(state.body) > 0;
  if (gift.id === "sausage") useful = mendCoat(state.body);
  if (gift.id === "belt") {
    blast(state);
    if (isPair(state, "belt", "coat")) state.secondBlast = 2 * (60 / state.stage.bpm);
  }
  // Nothing burns, nothing to mend: the gift stays in the pocket.
  if (useful) gift.left -= 1;
  state.events.push({ type: "gift", gift: gift.id, useful });
}

export function blast(state: RouteState): void {
  clearMist(state, GIFT_POWER.beltReach);
  freeHits(state, GIFT_POWER.beltHits);
}

/** The belt's second explosion, two beats later. */
export function stepBlast(state: RouteState, dt: number): void {
  if (state.secondBlast <= 0) return;
  state.secondBlast -= dt;
  if (state.secondBlast > 0) return;
  blast(state);
  state.events.push({ type: "gift", gift: "belt", useful: true }, { type: "pair", pair: "tower" });
}

/** A fifth bearer walks beside the chair and steps in at once, one time per route. */
export function stepSparePole(state: RouteState): void {
  if (!state.sparePole || !state.lost || !hasGift(state, "pole")) return;
  const place = emptyPole(state.body);
  if (place < 0) return;
  fillPole(state.body, place);
  state.sparePole = false;
  state.events.push({ type: "volunteer" });
  if (isPair(state, "sausage", "pole")) { mendCoat(state.body); state.events.push({ type: "pair", pair: "supper" }); }
}

/** Between two waves the towel is wet again, when the long fuse gives time for it. */
export function refillBetweenWaves(state: RouteState): void {
  const towel = hasGift(state, "towel");
  if (!towel || !isPair(state, "towel", "fuse") || towel.left >= GIFTS.towel.uses) return;
  towel.left = GIFTS.towel.uses;
  state.events.push({ type: "refill" }, { type: "pair", pair: "cool" });
}

export function applyEnvelope(state: RouteState, envelope: EnvelopeId): void {
  // In the endless night there is nothing to buy, so luck counts as rockets instead.
  if (envelope === "luck" && state.endless) freeHits(state, GOLDEN.hits);
  else if (envelope === "luck") state.purse.banked += Math.round(GOLDEN.hits * 2 * state.mode.luck);
  if (envelope === "voice") state.extraShouts += 1;
  if (envelope === "water") { dowse(state.body); mendCoat(state.body); }
  if (envelope === "glass") mendVisor(state.body);
  if (envelope === "feet") state.sureBeats = 5;
  state.events.push({ type: "envelope", envelope });
}

/** What Auntie Mei can offer after two falls: something that is not aboard yet, and never a second "press Q" gift. */
export function meiGift(state: RouteState): GiftId | null {
  const pressed = state.gifts.some((gift) => GIFTS[gift.id].use === "press");
  return LENDABLE.find((id) => !hasGift(state, id) && !(GIFTS[id].use === "press" && pressed)) ?? null;
}

const HELPS = ["towel", "coat", "visor", "shout", "pole", "luck"] as const;

/** Every five windows you lit send one moment of help to the last field. */
export function sendHelp(state: RouteState): void {
  if (state.stage.id !== "finale" || state.station >= state.helps) return;
  const help = HELPS[state.station % HELPS.length]!;
  if (help === "towel") dowse(state.body);
  if (help === "coat") mendCoat(state.body);
  if (help === "visor") mendVisor(state.body);
  if (help === "shout") state.shoutsLeft += 1;
  if (help === "luck") freeHits(state, GOLDEN.hits);
  const place = emptyPole(state.body);
  if (help === "pole" && place >= 0) fillPole(state.body, place);
  state.events.push({ type: "help", help });
}
