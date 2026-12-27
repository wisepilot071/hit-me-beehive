import type { StageId } from "../../data/stages";
import { field } from "./field";
import { gorge } from "./gorge";
import { harbour } from "./harbour";
import { hive } from "./hive";
import { lane } from "./lane";
import { market } from "./market";
import type { StageBuilder } from "./scenery";
import { temple } from "./temple";

export const BUILDERS: Record<StageId, StageBuilder> = { temple, A: lane, B: market, C: gorge, D: hive, E: harbour, finale: field, night: field };
