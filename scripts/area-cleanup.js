// Champions Guild Automation - areas that only matter once.
//
// Some spells pick everyone in an area at the moment they're cast, and then only the effects last (Fear, Hypnotic
// Pattern, Slow). Their area used to stay on the map for the whole duration. It's taken off as soon as the saves are done
// and the effects are on. Areas that keep working (Web, Cloudkill, Darkness, Spirit Guardians ...) stay until they end.
import { MODULE_ID } from "./main.js";
import { sceneDocs } from "./spell-rules-placed.js";

// Spells with a duration whose area is used once.
const ONCE = new Set(["calm-emotions", "confusion", "disruptive-tune", "faerie-fire", "fear", "festering-blast", "hypnotic-pattern", "sleep", "slow", "sunbeam", "weird"]);
// Instantaneous, but the area itself still means something afterwards (Difficult Terrain, a wall that's still there).
const STAYS = new Set(["ice-storm", "tsunami", "erupting-earth", "plant-growth"]);
// Items and features don't say whether their area lasts, so only these, and any cone or line.
const ITEMS = new Set(["breath-weapon", "helm-of-brilliance", "intimidating-presence", "lands-aid", "necklace-of-fireballs", "pearls-of-the-deep", "ring-of-shooting-stars",
  "staff-of-power", "staff-of-the-magi", "wand-of-fireballs", "wand-of-wonder"]);
const ROLLS = new Set(["save", "damage", "attack", "heal", "check"]);

function usedOnce(activity) {
  const item = activity?.item, id = item?.system?.identifier;
  if (!item || !ROLLS.has(activity.type) || STAYS.has(id)) return false;
  if (item.type === "spell" && ONCE.has(id)) return true;
  if (activity.duration?.units !== "inst") return false;
  return item.type === "spell" || ITEMS.has(id) || ["cone", "line"].includes(activity.target?.template?.type);
}
Hooks.on("midi-qol.RollComplete", (wf) => {
  const uuids = Array.from(wf?.templateUuids ?? []);
  if (!uuids.length || !usedOnce(wf.activity)) return;
  // Long enough to see who was in it; an Automated Animations effect needs its area for a few seconds.
  setTimeout(async () => {
    try {
      for (const uuid of uuids) {
        const region = fromUuidSync(uuid, { strict: false });
        if (!region?.parent?.regions?.has(region.id)) continue;
        // midi-qol ties an area without Concentration to a "Measured Template" effect on the caster: that goes too.
        const tie = fromUuidSync(region.flags?.dnd5e?.dependentOn ?? "", { strict: false });
        // Without this midi-qol ends Concentration when the area was the last thing tied to it (Sunbeam between beams).
        await sceneDocs(region.parent, "delete", "Region", [region.id], { noConcentrationCheck: true });
        if (tie instanceof ActiveEffect && !tie.statuses?.has("concentrating") && tie.parent?.effects?.has(tie.id) && tie.isOwner) await tie.delete();
      }
    } catch (err) { console.warn(`${MODULE_ID} | a used area couldn't be removed`, err); }
  }, game.modules.get("autoanimations")?.active ? 5000 : 1500);
});
