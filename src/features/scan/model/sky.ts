import type { Pointing } from "../../../shared/document";
import { skyTargets } from "./targets";

/** Quick-jump fields; derived from the sky targets so labels stay consistent. */
export const scanFields: { name: string; pointing: Pointing }[] = skyTargets.map((target) => ({
  name: target.name,
  pointing: target.pointing,
}));
