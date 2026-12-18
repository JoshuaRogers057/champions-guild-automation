// Champions Guild Automation - magic item fixes (2024 Dungeon Master's Guide).
// Like item-rules.js these find the item on the character by identifier or name.
//  - Thunderous Greatclub: Strength 20 while ATTUNED (held or not), never just because it's equipped. dnd5e's own
//    "Thunderous Strength" effect needs the club equipped and attuned (or only equipped, on a copy that lost its
//    attunement), so it's switched off and the module gives the Strength instead.
//  - Staff of Fire / Staff of Healing: the spells only while the staff is held (equipped) and attuned; Cure Wounds from
//    the Staff of Healing always asks for the level (1-4, a charge per level); expending the last charge rolls a d20
//    and on a 1 the staff is gone.
import { MODULE_ID } from "./main.js";
import { isMagicItem, attuned, say, chg, PASSIVES, ITEM_TOGGLES } from "./item-rules.js";

// ------------------------------------------------------------------ Thunderous Greatclub
const greatclubAttuned = (a) => a.items.some((i) => i.type === "weapon" && isMagicItem(i, "thunderous-greatclub") && i.system.attuned === true);
PASSIVES.push(
  { key: "thunderous-greatclub", active: greatclubAttuned,
    effect: { name: "Thunderous Greatclub (Strength 20)", img: "icons/weapons/clubs/club-banded-brown.webp",
      changes: [chg("system.abilities.str.value", "20", "upgrade")] } }
);
ITEM_TOGGLES.push({ ident: "thunderous-greatclub", keys: ["system.abilities.str.value"], off: () => true });

// ------------------------------------------------------------------ Staffs that cast spells from charges
// What happens to the staff when the last charge is spent and the d20 comes up 1.
const LAST_CHARGE = {
  "staff-of-healing": "vanishes in a flash of light, lost forever",
  "staff-of-fire": "crumbles into cinders and is destroyed"
};
// The staff (and its cast activity) behind a spell the character cast from it. The spell is dnd5e's cached copy on
// the character, linked to the staff's cast activity.
function staffOf(activity) {
  const spell = activity?.item;
  if (spell?.type !== "spell" || !spell.flags?.dnd5e?.cachedFor) return null;
  const cast = spell.system.linkedActivity;
  const staff = cast?.item;
  const key = staff && Object.keys(LAST_CHARGE).find((k) => isMagicItem(staff, k));
  return key ? { staff, cast, key } : null;
}
// The spell's casting (not a later follow-up such as Wall of Fire's burn, which spends nothing).
const isCasting = (activity) => activity.consumption?.spellSlot !== false && !activity.midiProperties?.automationOnly;

Hooks.on("dnd5e.preUseActivity", (activity, usageConfig, dialogConfig) => {
  try {
    const src = staffOf(activity);
    if (!src || !isCasting(activity)) return;
    const { staff, cast } = src;
    if (staff.system.equipped === false || !attuned(staff)) {
      ui.notifications.warn(`${staff.name}: you must be holding the staff (equipped) and attuned to it to cast its spells.`);
      return false;
    }
    // Cure Wounds (1 charge per level, up to level 4): always show the dialog so the level can be picked.
    if (cast.consumption?.scaling?.allowed && dialogConfig) dialogConfig.configure = true;
  } catch (err) { console.warn(`${MODULE_ID} | staff spell check failed`, err); }
});

Hooks.on("dnd5e.postUseActivity", async (activity, usageConfig, results) => {
  try {
    const src = staffOf(activity);
    // Only a casting that spent the staff's charges (results.updates lists the staff's own update).
    if (!src || !isCasting(activity) || !results?.updates?.item?.some?.((u) => u._id === src.staff.id)) return;
    const actor = src.staff.actor;
    const staff = actor?.items.get(src.staff.id);
    if (!staff || !staff.system.uses?.max || Number(staff.system.uses.value ?? 0) > 0) return;
    const roll = await new Roll("1d20").evaluate();
    await roll.toMessage({ speaker: ChatMessage.getSpeaker({ actor }), flavor: `${staff.name}: the last charge is spent (on a 1 the staff ${LAST_CHARGE[src.key]})` });
    if (roll.total !== 1) return;
    await actor.deleteEmbeddedDocuments("Item", [staff.id]);
    say(actor, `<strong>${staff.name}</strong> ${LAST_CHARGE[src.key]}.`);
  } catch (err) { console.warn(`${MODULE_ID} | staff last charge failed`, err); }
});
