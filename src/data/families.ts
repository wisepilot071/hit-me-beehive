import type { GiftId } from "./gifts";
import type { StageId } from "./stages";

export interface Family {
  id: string;
  stage: StageId;
  /** Luck needed to wake this window, as a share of the route's total cost. */
  weight: number;
  gift?: GiftId;
}

const family = (stage: StageId, id: string, weight = 1, gift?: GiftId): Family => ({ stage, id, weight, ...(gift ? { gift } : {}) });

/** The 35 dark windows. Names and lines are in text.ts, prices follow from the stage's `cost`. */
export const FAMILIES: Family[] = [
  family("temple", "mei"),
  family("A", "lin", 0.8, "towel"),
  family("A", "chen", 0.95),
  family("A", "huang", 1, "coat"),
  family("A", "wu", 1.05),
  family("A", "tsai", 1.2),
  family("B", "hsu", 0.85, "sausage"),
  family("B", "kuo", 0.95, "cape"),
  family("B", "fang", 0.9),
  family("B", "lai", 1.1),
  family("B", "peng", 1),
  family("B", "tang", 1.2),
  family("C", "liao", 0.85, "pole"),
  family("C", "yeh", 0.95, "drum"),
  family("C", "shen", 1),
  family("C", "chiu", 0.9),
  family("C", "pan", 1.25),
  family("C", "tu", 0.95),
  family("C", "kang", 1.1),
  family("D", "su", 0.85, "belt"),
  family("D", "ma", 0.95, "fuse"),
  family("D", "tseng", 1),
  family("D", "lu", 0.9),
  family("D", "chung", 1.05),
  family("D", "yen", 1.05),
  family("D", "shih", 1.2),
  family("E", "ho", 0.85, "boat"),
  family("E", "wei", 1),
  family("E", "kao", 0.9),
  family("E", "juan", 0.95),
  family("E", "sung", 1),
  family("E", "teng", 1),
  family("E", "chi", 1.1),
  family("E", "tao", 1.2),
  family("finale", "home"),
];

export const TOTAL_WINDOWS = FAMILIES.length;

export const familiesOf = (stage: StageId): Family[] => FAMILIES.filter((entry) => entry.stage === stage);
