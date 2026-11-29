// One module for two sets of versions:
//  - dnd5e 6.0.6 with midi-qol 14.6.8+, DAE 14.6.7+ and CAT 0.1.8
//  - dnd5e 6.1+ with midi-qol 14.7+, DAE 14.6.10+ and CAT 0.1.9+
// both on Foundry 14.370 (as far as The Forge goes) and 14.371. The compendiums are written for dnd5e 6.1; what 6.0
// lacks is filled in here, so there is only one set of items and one download.
// See the README ("Supported versions") before using anything newer than these in an item or a rule.

const MODULE_ID = "champions-guild-automation";

// The newest Foundry build that every supported host runs. Exports are stamped with it at most.
export const OLDEST_CORE = "14.370";

/* ---------------------------------------- Damage rules on dnd5e 6.0 ---------------------------------------- */

// dnd5e 6.1 has effect rules for ignoring Resistance and Immunity. 6.0 doesn't know those types, so the effect would do
// nothing; midi-qol 14.6 reads the same thing from the attacker's system.traits.idr / idv instead. For Immunity midi
// 14.6's idi only turns it into Resistance, so that one is set on the damage itself.
const ignoreImmunity = new WeakMap(); // Actor -> damage types, rebuilt whenever its effects are applied
const IGNORE_TRAITS = {
  "dnd5e.damage.ignore.resistance": ["idr", "Ignore Resistance"],
  "dnd5e.damage.ignore.immunity": ["immunity", "Ignore Immunity"],
  "dnd5e.damage.ignore.vulnerability": ["idv", "Ignore Vulnerability"]
};

// Registered on init: Foundry builds its list of change types the first time anything asks for it, and keeps that list.
Hooks.once("init", () => {
  const types = CONFIG.ActiveEffect.changeTypes;
  for (const [type, [trait, label]] of Object.entries(IGNORE_TRAITS)) {
    if (!types || types[type]) continue;
    types[type] = {
      label,
      defaultPriority: 100,
      handler: (target, change) => {
        const traits = target?.system?.traits;
        if (!traits || change.key !== "damage" || !change.value) return;
        if (trait === "immunity") {
          const kept = ignoreImmunity.get(target);
          const types = kept?.traits === traits ? kept.types : new Set(); // new traits object: the data was prepared again
          ignoreImmunity.set(target, { traits, types: types.add(String(change.value)) });
          return;
        }
        if (!(traits[trait]?.value instanceof Set)) traits[trait] = { value: new Set(), all: false };
        traits[trait].value.add(String(change.value));
      }
    };
  }
});
Hooks.on("dnd5e.preCalculateDamage", (actor, damages, options) => {
  const source = options?.midi?.sourceActorUuid ? fromUuidSync(options.midi.sourceActorUuid) : null;
  const kept = source && ignoreImmunity.get(source);
  if (!kept || kept.traits !== source.system.traits || options.ignore === true) return;
  options.ignore ??= {};
  if (options.ignore.immunity === true) return;
  if (!(options.ignore.immunity instanceof Set)) options.ignore.immunity = new Set(options.ignore.immunity ?? []);
  for (const type of kept.types) options.ignore.immunity.add(type);
});
Hooks.once("setup", () => {
  const known = foundry.documents.ActiveEffect.CHANGE_TYPES;
  for (const type of Object.keys(IGNORE_TRAITS)) {
    if (!known?.[type]) console.warn(`${MODULE_ID} | ${type} was registered too late: effects that ignore resistance won't work`);
  }
});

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

const LEGACY_SPELLS = "Compendium.dnd5e.spells.";
let spells24 = null; // spell identifier -> its 2024 compendium uuid
async function modernSpell(identifier) {
  if (!spells24) {
    const index = await game.packs.get("dnd5e.spells24")?.getIndex({ fields: ["system.identifier"] });
    spells24 = new Map((index ?? []).map((e) => [e.system?.identifier || e.name.slugify({ strict: true }), e.uuid]));
  }
  return spells24.get(identifier);
}

Hooks.once("catReady", () => {
  const { itemUtils, compendiumUtils } = globalThis.cat?.utils ?? {};
  if (itemUtils?.getAdvancementSourceKey) {
    const original = itemUtils.getAdvancementSourceKey;
    itemUtils.getAdvancementSourceKey = (...args) => { const key = original(...args); return SUBCLASS_RENAMED[key] ?? key; };
  }
  // When CAT replaces an item that casts spells, it looks each spell up again in its Spell Compendiums. Their default
  // order puts the 2014 spells before the 2024 ones, so a Ring of Jumping went from 2024 Jump to 2014 Jump, which has
  // none of our automation. (With CAT 0.1.11 the changed link also cut the item off from its spell.) In a world on the
  // 2024 rules, a 2014 result is swapped for the 2024 spell; any other choice of compendium is left alone.
  if (compendiumUtils?.getSpellUuid) {
    const original = compendiumUtils.getSpellUuid;
    compendiumUtils.getSpellUuid = async (identifier, options) => {
      const uuid = await original(identifier, options);
      if (options?.packIds?.length || !uuid?.startsWith(LEGACY_SPELLS) || game.settings.get("dnd5e", "rulesVersion") !== "modern") return uuid;
      return (await modernSpell(identifier)) ?? uuid;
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
