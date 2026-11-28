// Champions Guild Automation - things CAT's Mass Apply / Update loses when it replaces an item.
//
// CAT replaces the whole item with the automation's data, then copies back a list of "kept" fields - but only the ones
// that aren't empty, and never the activities. That loses two things, whichever source (CGA, midi-qol ...) is applied:
//  1. Limited-use spells (Fey-Touched, Shadow-Touched, species spells, magic-item spells ...): system.uses is kept, but
//     the step that spends a use is in the activities, so the spell could be cast without limit.
//  2. Loose gear: an item in no container has nothing to copy back, so a container id left in the automation stays, and
//     the sheet hides the item inside a container the character doesn't have.
// Both are put right in preUpdateItem, before the update is saved. A GM's client also repairs items that were applied
// by an earlier version, once per world.

const MODULE_ID = "champions-guild-automation";
const REPAIR_FLAG = "applyRepairDone";
// Container ids our items used to carry (dnd5e's own pack items).
const STRAY_CONTAINERS = new Set(["phbagExplorersPa", "phbagBurglarsPac", "phbagPriestsPack", "phbagEntertainer", "phbagDungeoneers"]);
// Activities of a cast spell that are follow-ups rather than castings, though their data doesn't say so.
const FOLLOW_UPS = {
  "detect-thoughts": (a) => a.name === "Probe Deeper",
  "dimension-door": (a) => a.type === "damage",
  "seeming": (a) => a.name === "Unwilling Save"
};

const list = (activities) => Object.entries(activities ?? {}).map(([id, a]) => ({ id, a })).filter((x) => x.a && typeof x.a === "object");
const ownUses = (a) => (a.consumption?.targets ?? []).filter((t) => t.type === "itemUses");
const slotless = (method) => ["atwill", "innate"].includes(method);

/** The activities that cast the spell: not hidden helpers, repeat saves, "move the mark" and the like. */
export function castActivities(activities, identifier) {
  const all = list(activities).filter(({ a }) => a.consumption?.spellSlot !== false && a.type !== "cast"
    && !a.midiProperties?.automationOnly && !FOLLOW_UPS[identifier]?.(a));
  // "Move Lights", "Teleport and Attack": a later bonus action or special activity next to the real casting.
  const main = all.filter(({ a }) => !(a.activation?.override && ["special", "bonus", "reaction", ""].includes(a.activation.type ?? "")));
  return main.length ? main : all;
}

/**
 * What casting this spell should spend, or null if it isn't a limited-use spell.
 * @param {object} system    The spell's system data before it was replaced (or as it is now, for repairs).
 */
export function spellUseTargets(system) {
  if (!system?.uses?.max) return null;
  const free = slotless(system.method);
  // At-will and innate spells never use slots, so any activity that spent a use was the casting. A spell cast with
  // slots may also carry a separate free casting (no slot, one use): that one must not make every casting cost a use.
  const spent = list(system.activities).filter(({ a }) => free || (a.consumption?.spellSlot !== false && !a.midiProperties?.automationOnly))
    .map(({ a }) => ownUses(a)).find((t) => t.length);
  if (spent) return foundry.utils.deepClone(spent);
  // CPR and some imports spent the use in a macro, or not at all. Uses that recharge are meant to be spent.
  if (free && system.uses.recovery?.length) return [{ type: "itemUses", target: "", value: "1", scaling: {} }];
  return null;
}

/** Add the use-spending step to a spell's casting activities. Returns the ids that were changed. */
export function addSpellUses(activities, targets, identifier) {
  if (!targets?.length || list(activities).some(({ a }) => ownUses(a).length)) return [];
  const changed = [];
  for (const { id, a } of castActivities(activities, identifier)) {
    a.consumption ??= {};
    a.consumption.targets = [...(a.consumption.targets ?? []), ...foundry.utils.deepClone(targets)];
    changed.push(id);
  }
  return changed;
}

Hooks.on("preUpdateItem", (item, changes, options) => {
  try {
    if (options?.recursive !== false || !changes?.flags?.cat?.automation?.source || !changes.system) return; // only CAT replacing an item
    const before = item._source.system;
    if (!before.container && changes.system.container) changes.system.container = null;
    if (item.type === "spell" && changes.system.activities) {
      addSpellUses(changes.system.activities, spellUseTargets(before), item.system.identifier);
    }
  } catch (err) { console.warn(`${MODULE_ID} | couldn't keep ${item?.name}'s uses or container`, err); }
});

/** The update that repairs an item applied by an earlier version, or null. */
export function repairUpdate(item) {
  if (!item.flags?.cat?.automation?.source) return null;
  const src = item.toObject().system;
  const update = {};
  if (STRAY_CONTAINERS.has(src.container) && !item.actor?.items.has(src.container)) update["system.container"] = null;
  if (item.type === "spell" && !item.flags.dnd5e?.cachedFor && slotless(src.method) && src.uses?.recovery?.length) {
    const ids = addSpellUses(src.activities, spellUseTargets(src), src.identifier);
    for (const id of ids) update[`system.activities.${id}.consumption.targets`] = src.activities[id].consumption.targets;
  }
  return Object.keys(update).length ? { _id: item.id, ...update } : null;
}

export async function repairAppliedItems() {
  const fixed = [];
  for (const actor of game.actors) {
    const updates = actor.items.map(repairUpdate).filter(Boolean);
    if (!updates.length) continue;
    await actor.updateEmbeddedDocuments("Item", updates);
    fixed.push({ actor: actor.name, items: updates.map((u) => actor.items.get(u._id)?.name ?? u._id) });
  }
  return fixed;
}

Hooks.once("init", () => game.settings.register(MODULE_ID, REPAIR_FLAG, { scope: "world", config: false, type: Boolean, default: false }));
Hooks.once("ready", async () => {
  if (!game.users.activeGM?.isSelf || game.settings.get(MODULE_ID, REPAIR_FLAG)) return;
  try {
    const fixed = await repairAppliedItems();
    await game.settings.set(MODULE_ID, REPAIR_FLAG, true);
    if (!fixed.length) return;
    const esc = foundry.utils.escapeHTML;
    await ChatMessage.create({
      whisper: ChatMessage.getWhisperRecipients("GM").map((u) => u.id),
      speaker: { alias: game.modules.get(MODULE_ID).title },
      content: `<p>Repaired items an earlier Mass Apply had changed: limited-use spells spend their uses again, and gear hidden in a `
        + `missing container is back in the inventory.</p><ul>`
        + fixed.map((f) => `<li><strong>${esc(f.actor)}</strong>: ${esc(f.items.join(", "))}</li>`).join("") + "</ul>"
    });
  } catch (err) { console.warn(`${MODULE_ID} | repairing applied items failed`, err); }
});
