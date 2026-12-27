import { MODE_ORDER, type ModeId } from "../data/difficulty";
import { STAGES, type StageId } from "../data/stages";

/** A challenge between friends: the same barrage and a score to beat, all inside the link. No server is needed. */
export interface Dare { stage: StageId; mode: ModeId; seed: number; score: number }

export function dareText({ stage, mode, seed, score }: Dare): string {
  return `#dare=${stage}.${mode}.${seed.toString(36)}.${Math.round(score).toString(36)}`;
}

export const dareLink = (dare: Dare): string => `${location.origin}${location.pathname}${dareText(dare)}`;

/** Reads a link. Anything that does not look right is ignored. */
export function readDare(hash: string): Dare | null {
  const parts = /^#dare=(\w+)\.(\w+)\.([0-9a-z]{1,10})\.([0-9a-z]{1,8})$/.exec(hash);
  if (!parts) return null;
  const [, stage, mode, seed, score] = parts as unknown as [string, string, string, string, string];
  if (!Object.hasOwn(STAGES, stage) || !MODE_ORDER.includes(mode as ModeId)) return null;
  return { stage: stage as StageId, mode: mode as ModeId, seed: Number.parseInt(seed, 36), score: Number.parseInt(score, 36) };
}
