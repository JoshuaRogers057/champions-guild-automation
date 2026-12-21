// Champions Guild Automation - Reactions that have nothing to do with being hit.
// midi-qol offers every Reaction without a condition of its own whenever its owner is hit. These have another trigger (a
// fall, a spell being cast, a creature moving), so they aren't offered then. They're used from the sheet, or offered at
// the right moment by the module's own rules. It goes by the item, so nothing needs Mass Apply.
import { MODULE_ID } from "./main.js";
import { isCounterspell } from "./counterspell.js";

const slug = (s) => String(s ?? "").toLowerCase().replace(/[’']/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const NOT_HITS = new Set([
  "feather-fall", "slow-fall", "inspiring-movement", "investment-of-the-chain-master", "dissuader", "staff-of-charming",
  // Offered by the module when they apply.
  "boon-of-terror", "cutting-words", "delicious-pain", "divination-adept", "flash-of-genius", "moment-of-prescience", "reweave-fate"
]);
// Only against a spell.
const SPELLS_ONLY = new Set(["spell-thief", "staff-of-the-magi"]);

function unwanted(activity, workflow) {
  // Counterspell is never an answer to being attacked, however the item is set up or whatever feature casts it (a Mage's
  // Protective Magic). counterspell.js offers it when an enemy casts a spell.
  if (isCounterspell(activity?.item) || (activity?.type === "cast" && isCounterspell(activity.cachedSpell))) return true;
  if (activity?.reactionCondition) return false; // it says itself when it's offered
  const item = activity?.item, ids = [item?.system?.identifier, slug(item?.name)];
  return ids.some((id) => NOT_HITS.has(id)) || (workflow?.item?.type !== "spell" && ids.some((id) => SPELLS_ONLY.has(id)));
}
Hooks.on("midi-qol.ReactionFilter", (reactions, options, triggerType, uuids) => {
  try {
    if (!Array.isArray(reactions)) return;
    for (let i = reactions.length - 1; i >= 0; i--) {
      if (!unwanted(reactions[i], options?.workflow)) continue;
      const at = uuids?.indexOf?.(reactions[i].uuid) ?? -1;
      if (at >= 0) uuids.splice(at, 1);
      reactions.splice(i, 1);
    }
  } catch (err) { console.warn(`${MODULE_ID} | Reaction filter failed`, err); }
});
