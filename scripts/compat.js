// Foundry 14.370 (as far as The Forge goes) and newer, dnd5e 6.1 and newer: what differs between hosts, or is left over
// from characters made on older versions.

import { isLegacy, modernRules, modernUuid } from "./only-2024.js";

const MODULE_ID = "champions-guild-automation";

// The newest Foundry build that every supported host runs. Exports are stamped with it at most.
export const OLDEST_CORE = "14.370";

/* ---------------------------------------- CAT lookups ---------------------------------------- */

// dnd5e 6.1 renamed eight subclasses' identifiers. Our automations for their features carry the new name, and CAT only
// offers them to a feature whose subclass has it: without this, characters made on 6.0 (even if the world has since
// been updated) got none of them.
const SUBCLASS_RENAMED = {
  "subclass:berserker": "subclass:path-berserker",
  "subclass:lore": "subclass:college-lore",
  "subclass:life": "subclass:life-domain",
  "subclass:land": "subclass:circle-land",
  "subclass:hand": "subclass:warrior-open-hand",
  "subclass:devotion": "subclass:oath-devotion",
  "subclass:draconic": "subclass:draconic-sorcery",
  "subclass:fiend": "subclass:fiend-patron"
};

Hooks.once("catReady", () => {
  const { itemUtils, compendiumUtils } = globalThis.cat?.utils ?? {};
  if (itemUtils?.getAdvancementSourceKey) {
    const original = itemUtils.getAdvancementSourceKey;
    itemUtils.getAdvancementSourceKey = (...args) => { const key = original(...args); return SUBCLASS_RENAMED[key] ?? key; };
  }
  // See only-2024.js: an item CAT replaces is never relinked to a 2014 spell.
  if (compendiumUtils?.getSpellUuid) {
    const original = compendiumUtils.getSpellUuid;
    compendiumUtils.getSpellUuid = async (identifier, options) => {
      const uuid = await original(identifier, options);
      return modernRules() && !options?.packIds?.length && await isLegacy(uuid) ? modernUuid(uuid) : uuid;
    };
  }
});

/* ---------------------------------------- Exports an older build can read ---------------------------------------- */

// Foundry refuses to import a document saved on a newer build ("Documents from a core version newer than the running
// version cannot be imported"), so a character exported from 14.371 couldn't be used on The Forge. Nothing in a
// document changed between 14.370 and 14.371, so Export Data marks it as the older build; a newer one takes it too.
export function stampOldestCore(data) {
  if (!data || typeof data !== "object") return data;
  for (const [key, value] of Object.entries(data)) {
    if (key === "flags" || !value || typeof value !== "object") continue;
    if (key === "_stats" && value.coreVersion && foundry.utils.isNewerVersion(value.coreVersion, OLDEST_CORE)) value.coreVersion = OLDEST_CORE;
    stampOldestCore(value);
  }
  return data;
}

Hooks.once("setup", () => {
  // Only for builds whose document format we know to be the same.
  if (!foundry.utils.isNewerVersion(game.version, OLDEST_CORE) || foundry.utils.isNewerVersion(game.version, "14.371")) return;
  for (const name of ["Actor", "Item", "JournalEntry", "Macro", "Playlist", "RollTable", "Scene", "Cards"]) {
    if (!CONFIG[name]?.documentClass?.prototype?.toCompendium) continue;
    libWrapper.register(MODULE_ID, `CONFIG.${name}.documentClass.prototype.toCompendium`, function (wrapped, pack, ...args) {
      const data = wrapped(pack, ...args);
      return pack ? data : stampOldestCore(data); // no pack: Export Data
    }, "WRAPPER");
  }
});
