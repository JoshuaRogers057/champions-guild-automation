// Champions Guild Automation - characters imported from the Champions Guild website (championsguildrpg.com).
// The website's Foundry file says WHAT a character has (each item's name, text and identifier) but carries no
// mechanics: no activities, uses, effects or scale values. Before CAT's Mass Apply can add our fixes, the items need
// the mechanics the dnd5e 2024 compendium gives them, the same data a D&D Beyond or compendium item would have:
//  - class and subclass: the compendium's Scale Value advancements (sorcery points, rage uses, cantrip dice ...)
//  - features, species traits, feats, spells and gear: the compendium item's activities, uses, effects and item
//    data, matched by identifier (class features by the class or subclass that grants them; weapons and armor also
//    by base item, so "Longsword +1" becomes a Longsword with its +1). The site's name, text, quantity, equipped,
//    attuned, prepared and magic bonus are kept.
//  - an Unarmed Strike if the character has none.
// It runs when someone clicks Mass Apply on the character (mass-apply.js), just before CAT swaps in the CGA versions.
import { MODULE_ID } from "./main.js";
import { SITE_ICONS, WORD_ICONS } from "./site-icons.js";

const PACKS = { classes: "dnd5e.classes24", origins: "dnd5e.origins24", feats: "dnd5e.feats24", spells: "dnd5e.spells24", items: "dnd5e.equipment24", cga: `${MODULE_ID}.cga-features`, cgaItems: `${MODULE_ID}.cga-items`, cgaSpells: `${MODULE_ID}.cga-spells` };

// Magic items the site names "<kind> <base item>" ("Vicious Longsword +1", "Mariner's Chain Mail") get the identifier the
// book item has, so CAT and the module rules find them. armor/weapon/ammo say which item types each one is for.
const VARIANTS = [
  ["adamantine", { armor: "adamantine-armor", weapon: "adamantine-weapon", ammo: "adamantine-weapon" }],
  ["cast-off", { armor: "cast-off-armor" }], ["smoldering", { armor: "smoldering-armor" }], ["mariners", { armor: "mariners-armor" }],
  ["mithral", { armor: "mithral-armor" }], ["tramontane", { armor: "tramontane-armor" }], ["demon", { armor: "demon-armor" }],
  ["dancing", { weapon: "dancing-sword" }], ["dazzling", { weapon: "dazzling-weapon" }], ["vicious", { weapon: "vicious-weapon" }],
  ["vorpal", { weapon: "vorpal-sword" }], ["moon-touched", { weapon: "moon-touched-sword" }], ["executioners", { weapon: "executioners-axe" }],
  ["energy", { weapon: "energy-bow" }], ["repeating", { weapon: "repeating-shot" }], ["returning", { weapon: "returning-weapon" }],
  ["silvered", { weapon: "silvered-weapon", ammo: "silvered-weapon" }], ["wave-swept", { weapon: "wave-swept-weapon" }],
  ["walloping", { ammo: "walloping-ammunition" }], ["dispelling", { ammo: "dispelling-ammunition" }], ["goading", { ammo: "goading-ammunition" }]
];
// Spells the book names after a wizard; dnd5e's free compendium has them under the shorter SRD name.
const SRD_SPELLS = {
  "melfs-acid-arrow": "acid-arrow",
  "leomunds-tiny-hut": "tiny-hut",
  "leomunds-secret-chest": "secret-chest",
  "otilukes-resilient-sphere": "resilient-sphere",
  "otilukes-freezing-sphere": "freezing-sphere",
  "rarys-telepathic-bond": "telepathic-bond",
  "nystuls-magic-aura": "arcanists-magic-aura",
  "drawmijs-instant-summons": "instant-summons",
  "mordenkainens-magnificent-mansion": "magnificent-mansion",
  "mordenkainens-private-sanctum": "private-sanctum",
  "bigbys-hand": "arcane-hand",
  "evards-black-tentacles": "black-tentacles",
  "mordenkainens-faithful-hound": "faithful-hound",
  "mordenkainens-sword": "arcane-sword",
  "tashas-hideous-laughter": "hideous-laughter"
};
// Items the book names differently from dnd5e's free compendium.
const SRD_ITEMS = { "hewards-handy-haversack": "handy-haversack" };
// What a magic bag holds, where dnd5e's item leaves it blank.
// The guild's haversack: a 500 lb central pouch and two 200 lb side pouches.
const CAPACITY = { "hewards-handy-haversack": { count: null, volume: { value: null, units: "cubicFoot" }, weight: { value: 900, units: "lb" } } };
// Magic bags the site lists as Wondrous Items. They're containers in Foundry.
const CONTAINERS = new Set(["bag-of-holding", "hewards-handy-haversack"]);
// Heroes of Faerûn feats under their Eryndor names. Our automations and rules know the book's name, so the character's
// feat gets that identifier; it keeps its Eryndor name.
export const ERYNDOR_FEATS = {
  "cult-of-the-scale-initiate": "cult-of-the-dragon-initiate",
  "verdant-accord-fledgling": "emerald-enclave-fledgling",
  "faction-agent": "harper-agent",
  "house-agent": "lords-alliance-agent",
  "knightly-order-rook": "purple-dragon-rook",
  "tyro-of-the-radiant-accord": "tyro-of-the-gauntlet",
  "velvet-ledger-ruffian": "zhentarim-ruffian",
  "faction-teamwork": "harper-teamwork",
  "knightly-commandant": "purple-dragon-commandant",
  "velvet-ledger-tactics": "zhentarim-tactics",
  "radiant-accords-resilience": "orders-resilience"
};
// The identifier without the hint in brackets: "Faction Agent (Harper)" is faction-agent, or faction-agent-harper when
// the item was made by hand.
const eryndorFeat = (item) => item.type === "feat" && ["feat", "", undefined].includes(item.system.type?.value)
  ? ERYNDOR_FEATS[item.system.identifier] ?? ERYNDOR_FEATS[slug(String(item.name).replace(/\s*\(.*$/, ""))] : undefined;
/** Give the actor's Eryndor-named feats the book's identifier. Returns their names. */
export async function renameFeats(actor) {
  const hits = actor.items.filter((i) => eryndorFeat(i) && eryndorFeat(i) !== i.system.identifier);
  if (hits.length) await actor.updateEmbeddedDocuments("Item", hits.map((i) => ({ _id: i.id, "system.identifier": eryndorFeat(i) })), { cgaSiteFill: true });
  return hits.map((i) => i.name);
}
function canonicalIdent(item) {
  const id = item.system.identifier || slug(item.name);
  const kind = item.type === "weapon" ? "weapon"
    : item.type === "equipment" && ["light", "medium", "heavy"].includes(item.system.type?.value) ? "armor"
    : item.type === "consumable" && item.system.type?.value === "ammo" ? "ammo" : null;
  if (/^ring-of-[a-z]+-resistance$/.test(id)) return "ring-of-resistance";
  // "Ioun Stones: Protection" is the book's Ioun Stone of Protection, which dnd5e identifies as protection-ioun-stone.
  const ioun = item.type === "equipment" ? /^ioun-stones?-(?:of-)?([a-z][a-z-]*)$/.exec(id) : null;
  if (ioun) return `${ioun[1]}-ioun-stone`;
  if (kind === "armor" && /^armor-of-[a-z]+-resistance/.test(id)) return "armor-of-resistance";
  if (kind === "ammo" && /-of-slaying/.test(id)) return "ammunition-of-slaying";
  if (!kind) return null;
  for (const [prefix, map] of VARIANTS) if (map[kind] && id.startsWith(`${prefix}-`) && id !== map[kind]) return map[kind];
  return null;
}

// Species resistances the site doesn't record (D&D Beyond and the dnd5e species advancement set them).
const DRACONIC = { black: "acid", blue: "lightning", brass: "fire", bronze: "lightning", copper: "acid", gold: "fire", green: "poison", red: "fire", silver: "cold", white: "cold" };
const LEGACY = { abyssal: "poison", chthonic: "necrotic", infernal: "fire" };
function speciesResistances(species, choice, actor) {
  const s = slug(species), c = slug(choice).split("-")[0];
  if (s === "aasimar") return ["necrotic", "radiant"];
  if (s === "dhampir") return ["necrotic"];
  if (s === "kalashtar") return ["psychic"];
  if (s === "rimekin") return ["cold"];
  if (s === "dragonborn") return DRACONIC[c] ? [DRACONIC[c]] : [];
  if (s === "tiefling") return LEGACY[c] ? [LEGACY[c]] : [];
  if (s === "reborn") {
    const pick = slug(actor.items.find((i) => i.system.identifier === "strange-endurance")?.flags?.[MODULE_ID]?.site?.choice);
    return ["cold", "necrotic", "poison"].filter((t) => pick.includes(t)).slice(0, 1);
  }
  return [];
}
// Enchantment templates not to apply to a website weapon: its +N is already its magic bonus; Dancing Sword is by hand.
const NO_ENCHANT = /^(weapon|armor|shield|ammunition)(-|$)|dancing-sword/;
const SHIFTER_OPTIONS = ["beasthide", "longtooth", "swiftstride", "wildhunt"];
// The site lists every option a species' text describes (all six Goliath boons, both Gnome lineages, the four Shifter
// options). Only the picked one stays. Keys are the pick's first word; values are identifier starts.
const SPECIES_OPTIONS = {
  goliath: { cloud: "clouds-jaunt", fire: "fires-burn", frost: "frosts-chill", hill: "hills-tumble", stone: "stones-endurance", storm: "storms-thunder" },
  gnome: { forest: "forest-gnome", rock: "rock-gnome" },
  shifter: { beasthide: "beasthide", longtooth: "longtooth", swiftstride: "swiftstride", wildhunt: "wildhunt" }
};

// Features whose picks the site keeps as free text, and where their option items come from.
const OPTION_SOURCES = {
  "metamagic": { subtype: "metamagic" },
  "eldritch-invocations": { subtype: "eldritchInvocation" },
  "fighting-style": { subtype: "fightingStyle" },
  "additional-fighting-style": { subtype: "fightingStyle" }
};
const letters = (s) => String(s ?? "").toLowerCase().replace(/[^a-z]/g, "");
const words = (s) => ` ${String(s ?? "").toLowerCase().replace(/['’‘]/g, "").replace(/[^a-z0-9]+/g, " ").trim()} `;

// Uses read from the book text, for a feature nothing else gives uses to (module rules then count them).
const ABILITY = { strength: "str", dexterity: "dex", constitution: "con", intelligence: "int", wisdom: "wis", charisma: "cha" };
function usesFromText(html) {
  const text = String(html ?? "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
  const rest = /finish a Short or Long Rest/i.test(text) ? "sr" : /finish a Long Rest/i.test(text) ? "lr" : /finish a Short Rest/i.test(text) ? "sr" : null;
  if (!rest) return null;
  let max = null;
  const ab = /number of times equal to your (Strength|Dexterity|Constitution|Intelligence|Wisdom|Charisma) modifier/i.exec(text);
  if (/number of times equal to your Proficiency Bonus/i.test(text)) max = "@prof";
  else if (ab) max = `max(1, @abilities.${ABILITY[ab[1].toLowerCase()]}.mod)`;
  else if (/\bonce\b[^.]*until you finish a|can't (?:use|do) (?:it|this|that|so) again until you finish a/i.test(text)) max = "1";
  else { const n = /\b(two|three|four|five) times\b[^.]*until you finish a/i.exec(text); if (n) max = String({ two: 2, three: 3, four: 4, five: 5 }[n[1].toLowerCase()]); }
  return max ? { max, spent: 0, recovery: [{ period: rest, type: "recoverAll" }] } : null;
}
const siteFlag = (doc) => doc?.flags?.[MODULE_ID]?.site;
const slug = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/['’‘]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

// ------------------------------------------------------------------ compendium lookups (built once per session)
let cache = null;
async function lookups() {
  if (cache) return cache;
  const byIdent = {}; // pack key -> identifier -> [index entries]
  for (const [key, id] of Object.entries(PACKS)) {
    const pack = game.packs.get(id);
    byIdent[key] = {};
    if (!pack) continue;
    for (const e of await pack.getIndex({ fields: ["system.identifier", "system.requirements", "system.type", "system.source", "img"] })) { // (asking for system.source.rules throws: dnd5e already indexes system.source)
      if (e.system?.source?.rules === "2014") continue; // dnd5e left a few 2014 entries in its 2024 equipment
      const ident = e.system?.identifier || slug(e.name);
      const entry = { ...e, uuid: e.uuid ?? `Compendium.${id}.Item.${e._id}` };
      (byIdent[key][ident] ??= []).push(entry);
      // The site's identifier is the slug of the name. dnd5e sometimes names an item differently from its
      // identifier ("Channel Divinity" is channel-divinity-paladin, "Oath of Devotion" is oath-devotion), so the
      // name's slug is indexed too.
      const byName = slug(e.name);
      if (byName && byName !== ident) (byIdent[key][byName] ??= []).push(entry);
    }
  }
  // Which class or subclass grants each class feature (from their Item Grant advancements), and their scale values.
  // Both the dnd5e identifier and the slug of the name (what the site sends) are keys.
  const owner = new Map(); // feature uuid -> Set of class/subclass keys
  const scales = {}; // class/subclass key -> [ScaleValue advancement data]
  const classIdent = {}; // site key -> dnd5e identifier
  const pack = game.packs.get(PACKS.classes);
  if (pack) for (const doc of await pack.getDocuments({ type__in: ["class", "subclass"] })) {
    const keys = new Set([doc.system.identifier, slug(doc.name)]);
    const adv = Object.values(doc.toObject().system.advancement ?? {});
    for (const k of keys) { scales[k] = adv.filter((a) => a.type === "ScaleValue"); classIdent[k] = doc.system.identifier; }
    for (const a of adv) if (a.type === "ItemGrant") for (const it of a.configuration?.items ?? []) {
      const set = owner.get(it.uuid) ?? new Set();
      for (const k of keys) set.add(k);
      owner.set(it.uuid, set);
    }
  }
  return (cache = { byIdent, owner, scales, classIdent });
}

const GEAR = ["weapon", "equipment", "consumable", "tool", "loot", "container"];
// Last-resort pictures by item type, so nothing from the website keeps Foundry's blank bag.
const TYPE_ICONS = {
  feat: "icons/skills/trades/academics-book-study-purple.webp", spell: "icons/magic/symbols/runes-star-pentagon-blue.webp",
  equipment: "icons/commodities/treasure/brooch-jewel-gold-blue.webp", consumable: "icons/commodities/gems/gem-cluster-blue-white.webp",
  loot: "icons/sundries/misc/horseshoe-iron.webp", tool: "icons/tools/hand/awl-steel-tan.webp", container: "icons/containers/chest/chest-wooden-tied-white.webp",
  weapon: "icons/weapons/swords/sword-guard-brown.webp", background: "icons/environment/people/commoner.webp", race: "icons/environment/people/commoner.webp"
};
async function pictureFor(item) {
  const word = String(item.name).toLowerCase().split(/[^a-z]+/).map((w) => WORD_ICONS[w] ?? WORD_ICONS[w.replace(/s$/, "")]).find(Boolean);
  return (await iconFor(item)) ?? SITE_ICONS[slug(item.name)] ?? (GEAR.includes(item.type) ? word : null) ?? TYPE_ICONS[item.type] ?? null;
}
// A picture for a site item that keeps its own (class, subclass, species, background): the CGA item's, else dnd5e's.
async function iconFor(item) {
  const { byIdent } = await lookups();
  const keys = [item.system.identifier, slug(item.name)].filter(Boolean);
  for (const pack of ["cgaItems", "cga", "cgaSpells", "origins", "classes", "items", "spells"]) for (const k of keys) {
    const e = (byIdent[pack]?.[k] ?? []).find((x) => (x.type === item.type || (GEAR.includes(x.type) && GEAR.includes(item.type))) && x.img && !/item-bag|mystery-man/.test(x.img));
    if (e) return e.img;
  }
  return null;
}

// The compendium entry for a site item, or null. baseOnly: skip the named item (it was an enchantment template).
async function findSource(item, { baseOnly = false } = {}) {
  const { byIdent, owner } = await lookups();
  const flag = siteFlag(item) ?? {};
  const ident = item.system.identifier || slug(item.name);
  const pick = (list, ok = () => true) => (list ?? []).filter(ok);
  switch (item.type) {
    case "spell": return pick(byIdent.spells[ident])[0] ?? pick(byIdent.spells[SRD_SPELLS[ident]])[0] ?? null;
    case "feat": {
      if (flag.kind === "class-feature" || flag.kind === "subclass-feature") {
        const who = slug(String(flag.key ?? "").split("|")[1]);
        const list = pick([...(byIdent.classes[ident] ?? []), ...(byIdent.classes[`${ident}-${who}`] ?? [])], (e) => e.type === "feat");
        return list.find((e) => owner.get(e.uuid)?.has(who)) ?? (list.length === 1 ? list[0] : list.find((e) => !owner.has(e.uuid)) ?? null);
      }
      if (flag.kind === "species-feature") {
        const species = String(flag.key ?? "").split("|")[1] ?? "";
        const list = pick(byIdent.origins[ident], (e) => e.type === "feat");
        return list.find((e) => String(e.system?.requirements ?? "").toLowerCase().startsWith(species.toLowerCase())) ?? list[0] ?? null;
      }
      return pick(byIdent.feats[ident], (e) => e.type === "feat")[0] ?? pick(byIdent.origins[ident], (e) => e.type === "feat")[0] ?? null;
    }
    case "weapon": case "equipment": case "consumable": case "tool": case "loot": case "container": {
      const gear = ["loot", "container", "equipment", "consumable", "tool"];
      // A magic bag the site lists as a Wondrous Item (Bag of Holding, Heward's Handy Haversack) becomes a container.
      // A container stays one (dnd5e's Portable Hole is equipment): its contents name it in system.container.
      const same = (e) => e.type === item.type || (item.type === "loot" && gear.includes(e.type))
        || (item.type === "equipment" && item.system.type?.value === "wondrous" && e.type === "container");
      const canon = canonicalIdent(item);
      let hit = baseOnly ? null : (canon && pick(byIdent.items[canon], same)[0]) || pick(byIdent.items[ident], same)[0]
        || pick(byIdent.items[SRD_ITEMS[ident]], same)[0];
      // "Traveler's Clothes" is dnd5e's "Clothes, Traveler's": try two-word names the other way round.
      const words = String(item.name).trim().split(/\s+/);
      if (!hit && !baseOnly && words.length === 2) hit = pick(byIdent.items[slug(`${words[1]} ${words[0]}`)], same)[0];
      // "Longsword +1" / "Shield +2": the plain item (the +N is kept as the item's magic bonus).
      if (!hit && /-\d$/.test(ident)) hit = pick(byIdent.items[ident.replace(/-\d$/, "")], same)[0];
      // "Flame Tongue Shortsword": the longest named item (two words or more) the name starts with.
      if (!hit && !baseOnly) {
        const parts = ident.split("-");
        for (let n = parts.length - 1; n >= 2 && !hit; n--) hit = pick(byIdent.items[parts.slice(0, n).join("-")], same)[0];
      }
      // Weapons and armor by base item ("Flame Tongue" exported as a shortsword keeps the shortsword's numbers).
      const base = item.system.type?.baseItem;
      if (!hit && base && (item.type === "weapon" || item.type === "equipment")) {
        const cfg = item.type === "weapon" ? CONFIG.DND5E.weaponIds : { ...CONFIG.DND5E.armorIds, ...CONFIG.DND5E.shieldIds };
        const uuid = cfg?.[base];
        if (uuid && /equipment24/.test(uuid)) hit = { uuid };
        else hit = pick(byIdent.items[slug(base)], same)[0] ?? pick(byIdent.items[base], same)[0];
      }
      return hit ?? null;
    }
    default: return null;
  }
}

// The new item data: the compendium item with the site's own details laid over it.
function merge(siteItem, source) {
  const site = siteItem.toObject();
  const data = source.toObject();
  const sys = data.system;
  const s = site.system;
  const keep = ["identifier", "description", "quantity", "equipped", "attuned", "prepared", "method", "sourceItem", "requirements", "container"];
  for (const k of keep) if (s[k] !== undefined) sys[k] = s[k];
  // A feature dnd5e identifies differently (channel-divinity-paladin, fires-burn for "Fire's Burn (Fire Giant)")
  // takes dnd5e's identifier: other features spend it by that identifier, and our rules look for it.
  if (siteItem.type === "feat" && source.system.identifier && source.system.identifier !== s.identifier) sys.identifier = source.system.identifier;
  if (s.price?.value) sys.price = s.price;
  if (s.weight?.value) sys.weight = s.weight;
  if (s.rarities?.length) sys.rarities = s.rarities;
  if (s.magicalBonus) sys.magicalBonus = s.magicalBonus;
  // "Shield +2", "Chain Mail +1": the plain item, with the site's +N.
  if (Number(s.armor?.magicalBonus) && sys.armor) sys.armor.magicalBonus = s.armor.magicalBonus;
  if (source.type === "container" && CAPACITY[s.identifier] && !sys.capacity?.weight?.value) sys.capacity = foundry.utils.deepClone(CAPACITY[s.identifier]);
  if (s.attunement && !sys.attunement) sys.attunement = s.attunement;
  if (s.level !== undefined && siteItem.type === "spell") sys.level = s.level;
  // A named weapon or armor keeps the site's numbers when the compendium copy is a different base.
  if (siteItem.type === "weapon" && source.type === "weapon" && s.type?.baseItem && s.type.baseItem !== sys.type?.baseItem) {
    for (const k of ["type", "damage", "range", "mastery"]) if (s[k] !== undefined) sys[k] = s[k];
  }
  if (siteItem.type === "equipment" && s.armor && s.type?.baseItem && s.type.baseItem !== sys.type?.baseItem) {
    for (const k of ["type", "armor", "strength"]) if (s[k] !== undefined) sys[k] = s[k];
  }
  if (Array.isArray(s.properties) || s.properties) sys.properties = [...new Set([...(sys.properties ?? []), ...(s.properties ?? [])])];
  if (sys.uses) sys.uses.spent = 0;
  const canon = canonicalIdent(siteItem);
  if (canon) sys.identifier = canon;
  return {
    ...data,
    _id: site._id,
    name: site.name,
    img: data.img && !/item-bag/.test(data.img) ? data.img : site.img,
    sort: site.sort,
    folder: null,
    flags: foundry.utils.mergeObject(data.flags ?? {}, { [MODULE_ID]: { site: { ...(site.flags?.[MODULE_ID]?.site ?? {}), filled: source.uuid } } }),
    // dnd5e finds the other features an activity spends (Font of Magic's points, Channel Divinity ...) by this.
    _stats: { ...(data._stats ?? {}), compendiumSource: source.uuid, duplicateSource: null }
  };
}

// A weapon named for a compendium enchantment template (Vicious, Frost Brand, Holy Avenger, Vorpal ...): write the
// enchantment's changes into the weapon itself. dnd5e won't enchant a weapon that is already magical, and the site
// marks these magical. Only the changes a DM's enchanting would make: extra damage, magic bonus, attunement.
function bakeEnchantment(data, template) {
  const act = template.system.activities.find((a) => a.type === "enchant");
  if (!act) return null;
  const name = words(data.name);
  const profiles = act.effects.map((p) => template.effects.get(p._id)).filter(Boolean);
  const effect = profiles.find((e) => name.includes(words(e.name.replace(/\(.*\)/, "")))) ?? profiles[0];
  if (!effect) return null;
  const sys = data.system;
  const attacks = Object.values(sys.activities ?? {}).filter((a) => a.type === "attack");
  for (const c of effect.system?.changes ?? effect.changes ?? []) {
    const v = String(c.value ?? "");
    if (c.key === "system.damage.base.bonus") sys.damage.base.bonus = [sys.damage.base.bonus, v].filter(Boolean).join(" + ");
    else if (c.key === "system.damage.parts") {
      const [formula, type] = v.split(",").map((s) => s.trim());
      const m = /^(\d+)d(\d+)$/.exec(formula ?? "");
      if (m) for (const a of attacks) (a.damage.parts ??= []).push({ number: Number(m[1]), denomination: Number(m[2]), bonus: "", types: type ? [type] : [], custom: { enabled: false }, scaling: { number: 1 } });
    }
    else if (c.key === "system.magicalBonus" && !Number(sys.magicalBonus)) sys.magicalBonus = v;
    else if (c.key === "system.attunement") sys.attunement = v;
    else if (c.key === "system.properties") sys.properties = [...new Set([...(sys.properties ?? []), v])];
    // Critical-hit extras (Vorpal, Life Stealing, Sharpness) are module rules already, so they're left out here.
  }
  return `${effect.name} built in`;
}

// The class, subclass or species item that grants a website feature, as dnd5e's advancementOrigin ("<itemId>.<id>").
// CAT reads it as the feature's source type (class:paladin, subclass:oath-devotion, race:gnome), so features that
// several classes share (Spellcasting, Weapon Mastery, Extra Attack ...) get their own class's automation.
function grantedBy(actor, item) {
  const flag = siteFlag(item) ?? {};
  const owner = slug(String(flag.key ?? "").split("|")[1]);
  const type = { "class-feature": "class", "subclass-feature": "subclass", "species-feature": "race" }[flag.kind];
  if (!type || !owner) return null;
  const root = actor.items.find((i) => i.type === type && (type === "race" || slug(i.name) === owner || i.system.identifier === owner));
  return root ? `${root.id}.cgaSiteImport0000` : null;
}

// New items from compendium entries (skipping identifiers the character already has).
async function addFrom(actor, entries, siteKey) {
  const have = new Set(actor.items.map((i) => i.system.identifier));
  const data = [];
  for (const e of entries) {
    const ident = e.system?.identifier || slug(e.name);
    if (have.has(ident)) continue;
    const src = await fromUuid(e.uuid);
    if (!src) continue;
    const d = src.toObject();
    delete d._id;
    d._stats = { ...(d._stats ?? {}), compendiumSource: src.uuid, duplicateSource: null };
    foundry.utils.setProperty(d, `flags.${MODULE_ID}.site`, { kind: "added", key: siteKey, filled: src.uuid });
    data.push(d);
    have.add(ident);
  }
  if (data.length) await actor.createEmbeddedDocuments("Item", data, { cgaSiteFill: true });
  return data.map((d) => d.name.replace(/^.*?:\s*/, ""));
}

// What the player picked. The website's note is lost if Mass Apply replaced the item first, but its text keeps it too.
const choiceOf = (item) => siteFlag(item)?.choice ?? (/<strong>Chosen:<\/strong>\s*([^<]+)/i.exec(item.system.description?.value ?? "")?.[1]?.trim() || undefined);
// Class features whose pick is a feature of its own in the compendium ("Elemental Fury: Primal Strike", "Blessed Strikes:
// Divine Strike", "Primal Order: Warden"). The website sends the feature with the pick as text, so the picked one is added.
const PICKED_FEATURES = ["elemental-fury", "blessed-strikes", "primal-order", "divine-order"];
async function addPickedFeatures(actor) {
  const { byIdent } = await lookups();
  const pool = [...Object.values(byIdent.cga ?? {}).flat(), ...Object.values(byIdent.classes ?? {}).flat()].filter((e) => e.type === "feat");
  const out = [];
  for (const feat of actor.items.filter((i) => i.type === "feat" && PICKED_FEATURES.includes(i.system.identifier))) {
    const prefix = `${feat.name.trim().toLowerCase()}: `;
    if (actor.items.some((i) => i.type === "feat" && i.name.toLowerCase().startsWith(prefix))) continue;
    const text = words(choiceOf(feat));
    const entry = pool.find((e) => e.name.toLowerCase().startsWith(prefix) && text.includes(words(e.name.slice(prefix.length))));
    if (!entry) {
      if (siteFlag(feat)) ui.notifications.warn(`${actor.name}: no option is picked for ${feat.name}. Pick it on the website and export again, or drag the option onto the sheet.`);
      continue;
    }
    const data = (await fromUuid(entry.uuid)).toObject();
    delete data._id;
    data._stats = { ...(data._stats ?? {}), compendiumSource: entry.uuid, duplicateSource: null };
    const origin = feat.flags?.dnd5e?.advancementOrigin ?? grantedBy(actor, feat);
    if (origin) foundry.utils.setProperty(data, "flags.dnd5e.advancementOrigin", origin);
    foundry.utils.setProperty(data, `flags.${MODULE_ID}.site`, { kind: "added", key: feat.name, filled: entry.uuid });
    await actor.createEmbeddedDocuments("Item", [data], { cgaSiteFill: true });
    out.push(data.name);
  }
  return out;
}
async function addChoices(actor) {
  const { byIdent } = await lookups();
  const out = [];
  const all = (key) => Object.values(byIdent[key] ?? {}).flat();
  // Metamagic, Eldritch Invocations, Fighting Style: option items named in the feature's chosen text.
  for (const feat of actor.items.filter((i) => OPTION_SOURCES[i.system.identifier] && choiceOf(i))) {
    const { subtype } = OPTION_SOURCES[feat.system.identifier];
    const text = words(choiceOf(feat));
    const pool = [...all("cga"), ...all("classes"), ...all("feats")].filter((e) => e.type === "feat" && e.system?.type?.subtype === subtype);
    const seen = new Set();
    const picked = pool.filter((e) => {
      const name = words(e.name.replace(/^.*?:\s*/, ""));
      const ident = e.system?.identifier || slug(e.name);
      if (seen.has(ident) || !text.includes(name)) return false;
      seen.add(ident);
      return true;
    });
    const added = await addFrom(actor, picked, feat.name);
    if (added.length) out.push(`${feat.name}: ${added.join(", ")}`);
  }
  // Weapon Mastery: the weapons named become the character's mastery list.
  const wm = actor.items.filter((i) => i.system.identifier === "weapon-mastery" && choiceOf(i));
  if (wm.length) {
    let text = letters(wm.map((i) => choiceOf(i)).join(" ")).replace(/crossbowhand/g, "handcrossbow").replace(/crossbowlight/g, "lightcrossbow").replace(/crossbowheavy/g, "heavycrossbow");
    const keys = Object.keys(CONFIG.DND5E.weaponIds ?? {}).sort((a, b) => b.length - a.length);
    const found = [];
    for (const k of keys) if (text.includes(k)) { found.push(k); text = text.split(k).join(" "); }
    if (found.length) {
      const now = [...(actor.system.traits.weaponProf?.mastery?.value ?? [])];
      await actor.update({ "system.traits.weaponProf.mastery.value": [...new Set([...now, ...found])] });
      out.push(`Weapon Mastery: ${found.join(", ")}`);
    }
  }
  // Species: the lineage or ancestry picked on the site ("Chosen: Fire" in the species text) and resistances.
  const race = actor.items.find((i) => i.type === "race");
  if (race) {
    const species = race.name;
    const choice = choiceOf(race) ?? "";
    if (choice) {
      const rx = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const key = choice.replace(new RegExp(`\\b(${rx(species)}|giant|elf|gnome)\\b`, "ig"), "").trim();
      const req = new RegExp(`^${rx(species)}\\s*\\(\\s*${rx(key)}`, "i");
      // dnd5e 6.0 named them by requirement ("Goliath (Fire Giant)", "Elf (Drow)") or identifier ("...-abyssal");
      // dnd5e 6.1 puts the lineage in the name ("Fire's Burn (Fire Giant)") and merges Elf/Gnome/Tiefling lineages
      // into one trait each, which the site already exports by name.
      const inName = new RegExp(`\\(\\s*${rx(key)}`, "i");
      const lineage = all("origins").filter((e) => e.type === "feat" && (req.test(e.system?.requirements ?? "")
        || (slug(e.system?.requirements) === slug(species) && ((e.system?.identifier ?? "").endsWith(`-${slug(key)}`) || inName.test(e.name)))));
      // Options the player didn't pick go first, so the lineage step doesn't see them as already there.
      const opts = SPECIES_OPTIONS[slug(species)];
      const picked = opts?.[slug(choice).split("-")[0]];
      if (opts && picked) {
        const drop = actor.items.filter((i) => i.type === "feat" && (siteFlag(i)?.kind === "species-feature" || i.flags?.cat?.automation?.source)
          && Object.values(opts).some((p) => p !== picked && (i.system.identifier ?? "").startsWith(p)));
        if (drop.length) {
          await actor.deleteEmbeddedDocuments("Item", drop.map((i) => i.id), { cgaSiteFill: true });
          out.push(`removed options not picked: ${drop.map((i) => i.name).join(", ")}`);
        }
      }
      // dnd5e 6.0's name for a trait the site exports under the 6.1 one.
      const twin = lineage.findIndex((e) => e.system?.identifier === "gnomish-lineage-rock");
      if (twin >= 0 && actor.items.some((i) => i.system.identifier === "rock-gnome")) lineage.splice(twin, 1);
      const added = await addFrom(actor, lineage, `${species} (${choice})`);
      if (added.length) out.push(`${species} lineage: ${added.join(", ")}`);
      // Shifter options are module rules that look for the trait by name.
      if (slug(species) === "shifter" && SHIFTER_OPTIONS.includes(slug(choice)) && !actor.items.some((i) => i.system.identifier === slug(choice))) {
        await actor.createEmbeddedDocuments("Item", [{ name: choice, type: "feat", system: { identifier: slug(choice), type: { value: "race", subtype: "" }, description: { value: `<p>Shifter option chosen on the Champions Guild website.</p>` }, source: { rules: "2024" } },
          flags: { [MODULE_ID]: { site: { kind: "added", key: `Shifter (${choice})`, filled: "added" } } } }], { cgaSiteFill: true });
        out.push(`Shifter: ${choice}`);
      }
    }
    const dr = speciesResistances(species, choice, actor);
    const now = [...(actor.system.traits.dr?.value ?? [])];
    const add = dr.filter((t) => !now.includes(t));
    if (add.length) {
      await actor.update({ "system.traits.dr.value": [...now, ...add] });
      out.push(`${species} Resistance: ${add.join(", ")}`);
    }
  }
  return out;
}

const running = new Set();
const tried = new Set(); // item uuids with no compendium match this session
export async function fillSiteItems(actor, { quiet = true } = {}) {
  if (!actor?.flags?.[MODULE_ID]?.export || running.has(actor.uuid)) return null;
  running.add(actor.uuid);
  const filled = [], missing = [];
  try {
    await renameFeats(actor);
    const { scales, classIdent } = await lookups();
    // Class and subclass scale values, and dnd5e's identifier (oath-devotion for "Oath of Devotion"), which its
    // features' @scale formulas use.
    for (const cls of actor.items.filter((i) => (i.type === "class" || i.type === "subclass") && siteFlag(i) && !siteFlag(i).filled)) {
      const want = scales[cls.system.identifier] ?? [];
      const have = new Set(Object.values(cls.toObject().system.advancement ?? {}).map((a) => a.configuration?.identifier ?? a.title));
      const add = {};
      for (const a of want) if (!have.has(a.configuration?.identifier ?? a.title)) add[a._id] = a;
      const update = { "system.advancement": add, [`flags.${MODULE_ID}.site.filled`]: true };
      const dndIdent = classIdent[cls.system.identifier];
      if (dndIdent && dndIdent !== cls.system.identifier) update["system.identifier"] = dndIdent;
      const img = /item-bag/.test(cls.img) ? await iconFor(cls) : null;
      if (img) update.img = img;
      await cls.update(update);
      if (Object.keys(add).length || update["system.identifier"]) filled.push(`${cls.name} (${[Object.keys(add).length && "scale values", update["system.identifier"] && "identifier " + dndIdent].filter(Boolean).join(", ")})`);
    }
    // Species and background: CAT keeps these items' own picture, so give them the book item's.
    for (const it of actor.items.filter((i) => (i.type === "race" || i.type === "background") && siteFlag(i) && !siteFlag(i).filled)) {
      const img = /item-bag/.test(it.img) ? await iconFor(it) : null;
      await it.update({ ...(img ? { img } : {}), [`flags.${MODULE_ID}.site.filled`]: true });
      if (img) filled.push(`${it.name} (picture)`);
    }
    // Everything else.
    const todo = actor.items.filter((i) => siteFlag(i) && !siteFlag(i).filled && !tried.has(i.uuid)
      && ["feat", "spell", "weapon", "equipment", "consumable", "tool", "loot", "container"].includes(i.type)
      && !i.flags?.cat?.automation && !i.flags?.cat?.hash && !i.flags?.cat?.source);
    const create = [], remove = [];
    const patch = [], enchant = [];
    for (const item of todo) {
      let entry = await findSource(item);
      let source = entry && await fromUuid(entry.uuid);
      // An enchantment template (Ring of Resistance, Weapon +1 ...) only renames an item: use the base item instead,
      // and let the module rules read the rest from the name.
      if (source?.system.activities?.some?.((a) => a.type === "enchant") && item.type !== "spell" && item.type !== "feat") {
        if (item.type === "weapon" && !NO_ENCHANT.test(source.system.identifier ?? "")) enchant.push({ id: item.id, template: source });
        entry = await findSource(item, { baseOnly: true });
        source = entry && entry.uuid !== source.uuid ? await fromUuid(entry.uuid) : null;
      }
      if (source) {
        const data = merge(item, source);
        const origin = grantedBy(actor, item);
        if (origin) foundry.utils.setProperty(data, "flags.dnd5e.advancementOrigin", origin);
        const tmpl = enchant.find((e) => e.id === item.id)?.template;
        const baked = tmpl ? bakeEnchantment(data, tmpl) : null;
        create.push(data);
        remove.push(item.id);
        filled.push(baked ? `${item.name} (${baked})` : item.name);
        continue;
      }
      // No compendium copy: still give it the book item's identifier, and uses from its text.
      tried.add(item.uuid);
      const up = { _id: item.id };
      const origin = grantedBy(actor, item);
      if (origin && !item.flags?.dnd5e?.advancementOrigin) up["flags.dnd5e.advancementOrigin"] = origin;
      const canon = canonicalIdent(item);
      if (canon) up["system.identifier"] = canon;
      const uses = item.type === "feat" && !item.system.uses?.max ? usesFromText(item.system.description?.value) : null;
      if (uses) up["system.uses"] = uses;
      if (/item-bag/.test(item.img)) { const img = await pictureFor(item); if (img) up.img = img; }
      if (canon || uses) { up[`flags.${MODULE_ID}.site.filled`] = canon ? "identifier" : "uses"; filled.push(`${item.name} (${[canon && "identifier " + canon, uses && "uses"].filter(Boolean).join(", ")})`); }
      else missing.push(item.name);
      if (Object.keys(up).length > 1) patch.push(up);
    }
    if (remove.length) {
      await actor.deleteEmbeddedDocuments("Item", remove, { cgaSiteFill: true });
      await actor.createEmbeddedDocuments("Item", create, { keepId: true, cgaSiteFill: true });
    }
    if (patch.length) await actor.updateEmbeddedDocuments("Item", patch, { cgaSiteFill: true });
    // Once per export: picks kept as text, the species lineage and resistances, weapon masteries.
    const stamp = actor.flags[MODULE_ID].export.exportedAtUtc ?? "1";
    if (actor.getFlag(MODULE_ID, "siteFilled") !== stamp) {
      filled.push(...await addChoices(actor));
      await actor.setFlag(MODULE_ID, "siteFilled", stamp);
    }
    // An Unarmed Strike, as every character sheet has.
    if (!actor.items.some((i) => i.type === "weapon" && i.system.identifier === "unarmed-strike")) {
      // Ours: Punch, Grapple and the two Shoves as separate choices (dnd5e's links its save to the attack under midi).
      let src = await fromUuid(`Compendium.${PACKS.cgaItems}.Item.cgaUnarmedStrike`).catch(() => null);
      if (!src) {
        const { byIdent } = await lookups();
        const entry = (byIdent.classes["unarmed-strike"] ?? []).find((e) => !/monk/i.test(e.name)) ?? byIdent.classes["unarmed-strike"]?.[0];
        src = entry && await fromUuid(entry.uuid);
      }
      if (src) {
        const data = src.toObject();
        data._stats = { ...(data._stats ?? {}), compendiumSource: src.uuid };
        foundry.utils.setProperty(data, `flags.${MODULE_ID}.site`, { kind: "added", key: "Unarmed Strike", filled: src.uuid });
        await actor.createEmbeddedDocuments("Item", [data], { cgaSiteFill: true });
        filled.push("Unarmed Strike (added)");
      }
    }
    if (filled.length && !quiet) {
      const esc = foundry.utils.escapeHTML ?? ((x) => x);
      const gm = game.users.filter((u) => u.isGM).map((u) => u.id);
      const owners = game.users.filter((u) => !u.isGM && actor.testUserPermission(u, "OWNER")).map((u) => u.id);
      ChatMessage.create({ speaker: { alias: "Champions Guild Automation" }, whisper: [...new Set([...gm, ...owners])],
        content: `<p><strong>${esc(actor.name)}</strong> came from the Champions Guild website. Gave ${filled.length} items their D&amp;D rules data: ${esc(filled.join(", "))}.</p>`
          + (missing.length ? `<p>No D&amp;D compendium entry (Mass Apply may still have one): ${esc(missing.join(", "))}.</p>` : "")
          + `<p>Next: open the CAT shield in the sheet's title bar and click <strong>Mass Apply / Update</strong>.</p>` });
    }
  } catch (err) {
    console.warn(`${MODULE_ID} | filling ${actor?.name}'s website items failed`, err);
  } finally {
    running.delete(actor.uuid);
  }
  return { filled, missing };
}

/** Forget that these items had no compendium match, so the next fill tries them again (a refreshed item keeps its id). */
export function retrySiteFill(actor, itemIds) {
  for (const item of actor?.items ?? []) if (!itemIds || itemIds.includes(item.id)) tried.delete(item.uuid);
}

const needsFill = (actor) => actor.getFlag(MODULE_ID, "siteFilled") !== (actor.flags[MODULE_ID].export.exportedAtUtc ?? "1") || actor.items.some((i) => siteFlag(i) && !siteFlag(i).filled && !tried.has(i.uuid)
  && ["class", "subclass", "race", "background", "feat", "spell", "weapon", "equipment", "consumable", "tool", "loot", "container"].includes(i.type))
  || !actor.items.some((i) => i.type === "weapon" && i.system.identifier === "unarmed-strike");
// A feat added by hand or dropped onto the sheet.
Hooks.on("preCreateItem", (item) => {
  const ident = item.parent instanceof Actor ? eryndorFeat(item) : undefined;
  if (ident && ident !== item.system.identifier) item.updateSource({ "system.identifier": ident });
});
// ------------------------------------------------------------------ items an earlier import left wrong
//  - Bag of Holding / Heward's Handy Haversack as a plain wondrous item (Mass Apply can't change an item's type): it
//    becomes the CGA container, keeping its name, text and what it holds.
//  - A magic staff as equipment (the website sent a staff without weapon numbers that way): it becomes the CGA staff, the
//    dnd5e one or a plain Quarterstaff with its charges and spells, keeping its name, text, equipped, attuned and charges
//    used. A staff weapon without damage dice (dnd5e's Staff of the Python) gets the Quarterstaff's.
//  - The option picked for Elemental Fury, Blessed Strikes, Primal Order or Divine Order, when it's only text.
//  - "Shield +2" (and +N armor) imported as the plain item without its +N: it gets the +N back.
//  - A spell scroll that can't cast ("Spell Scroll: Healing Word" from the website is the plain Spell Scroll): it's made
//    again from the spell (the CGA version when there is one, so its automation comes along) the way dnd5e makes a
//    scroll: the spell's actions with the scroll's save DC and attack bonus for its level, one use, used up when read.
//    Its name, quantity and container are kept.
const STAFF_DICE = { number: 1, denomination: 6, types: ["bludgeoning"] };
const hasDice = (system) => !!Number(system.damage?.base?.denomination) || !!system.damage?.base?.custom?.enabled;
const fillStaffDice = (system) => { foundry.utils.mergeObject((system.damage ??= {}).base ??= {}, STAFF_DICE); };
const isBareStaff = (item) => item.type === "weapon" && item.system.type?.baseItem === "quarterstaff" && !hasDice(item._source.system);
Hooks.on("preCreateItem", (item) => {
  if (item.parent instanceof Actor && isBareStaff(item)) item.updateSource({ "system.damage.base": STAFF_DICE });
});
export async function repairItems(actor) {
  const done = [];
  const staff = (i) => /(^|-)staff(-|$)/.test(i.system.identifier ?? "") || /^staff of /i.test(i.name);
  const retype = actor.items.filter((i) => i.type === "equipment" && (CONTAINERS.has(i.system.identifier) || staff(i)));
  if (retype.length) {
    const pack = game.packs.get(PACKS.cgaItems);
    const index = await pack?.getIndex({ fields: ["system.identifier"] });
    const { byIdent } = await lookups();
    const create = [];
    for (const item of retype) {
      const ident = item.system.identifier || item.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
      // "Staff of Striking +3" and "Staff of Skulls (Ominous)" are the book's Staff of Striking and Staff of Skulls.
      const names = staff(item) ? [ident, ident.replace(/-\d$/, ""), ident.replace(/-[a-z]+$/, "")] : [ident];
      let entry = null, source = null;
      for (const n of names) if ((entry = index?.find((e) => e.system?.identifier === n && e.type !== item.type))) break;
      if (entry) source = await pack.getDocument(entry._id);
      else if (staff(item)) {
        for (const n of [...names.slice(0, 2), "quarterstaff"]) if ((entry = byIdent.items[n]?.find((e) => e.type === "weapon"))) break;
        source = entry && await fromUuid(entry.uuid);
      }
      if (!source) continue;
      const data = source.toObject();
      const ours = source.pack === PACKS.cgaItems;
      const s = item.system;
      Object.assign(data.system, { description: s.description, quantity: s.quantity ?? 1, container: s.container ?? null });
      if (s.price?.value) data.system.price = s.price;
      if (entry.type === "weapon") {
        Object.assign(data.system, { equipped: !!s.equipped, attuned: !!item._source.system.attuned });
        if (data.system.uses && s.uses?.spent) data.system.uses.spent = s.uses.spent;
        if (!ours) {
          data.system.identifier = ident;
          if (s.rarity) data.system.rarity = s.rarity;
          if (s.attunement) data.system.attunement = s.attunement;
          data.system.properties = [...new Set([...(data.system.properties ?? []), ...(s.properties ?? []), "foc"])];
        }
        const plus = /\+\s*([1-3])\s*$/.exec(item.name)?.[1];
        if (plus) data.system.magicalBonus = plus;
        if (!hasDice(data.system)) fillStaffDice(data.system);
      }
      create.push({ ...data, _id: item.id, name: item.name, sort: item.sort, folder: item.folder?.id ?? null,
        flags: foundry.utils.mergeObject(data.flags ?? {}, { [MODULE_ID]: item.flags?.[MODULE_ID] ?? {}, ...(ours ? { cat: { automation: { source: MODULE_ID } } } : {}) }),
        _stats: { ...(data._stats ?? {}), compendiumSource: source.uuid, duplicateSource: null } });
      done.push(entry.type === "weapon" ? `${item.name} is a staff (a Quarterstaff with its charges and spells)` : `${item.name} is a container`);
    }
    if (create.length) {
      await actor.deleteEmbeddedDocuments("Item", create.map((d) => d._id), { cgaSiteFill: true });
      await actor.createEmbeddedDocuments("Item", create, { keepId: true, cgaSiteFill: true });
    }
  }
  const plus = actor.items.filter((i) => siteFlag(i) && i.type === "equipment" && ["shield", "light", "medium", "heavy"].includes(i.system.type?.value)
    && /\+\s*([1-3])\s*$/.test(i.name) && !Number(i.system.armor?.magicalBonus));
  if (plus.length) {
    await actor.updateEmbeddedDocuments("Item", plus.map((i) => ({ _id: i.id, "system.armor.magicalBonus": /\+\s*([1-3])\s*$/.exec(i.name)[1] })), { cgaSiteFill: true });
    done.push(...plus.map((i) => `${i.name} has its +${/\+\s*([1-3])\s*$/.exec(i.name)[1]}`));
  }
  const bare = actor.items.filter((i) => isBareStaff(i));
  if (bare.length) {
    await actor.updateEmbeddedDocuments("Item", bare.map((i) => ({ _id: i.id, "system.damage.base": STAFF_DICE })), { cgaSiteFill: true });
    done.push(...bare.map((i) => `${i.name} has a Quarterstaff's damage`));
  }
  done.push(...await addPickedFeatures(actor));
  done.push(...await repairScrolls(actor));
  // Psionic Power belongs to both the Psi Warrior and the Soulknife; CAT picks each one's own automation by the subclass
  // that grants it. One added by hand isn't linked to a subclass: link it to the character's psionic subclass.
  const psiSubs = actor.items.filter((i) => i.type === "subclass" && ["psi-warrior", "soulknife"].includes(i.identifier));
  if (psiSubs.length === 1) {
    const loose = actor.items.filter((i) => i.type === "feat" && i.system.identifier === "psionic-power" && i.system.advancementRootItem?.type !== "subclass");
    if (loose.length) {
      await actor.updateEmbeddedDocuments("Item", loose.map((i) => ({ _id: i.id, "flags.dnd5e.advancementOrigin": `${psiSubs[0].id}.cgaSiteImport0000` })), { cgaSiteFill: true });
      done.push(...loose.map((i) => `${i.name} linked to ${psiSubs[0].name}`));
    }
  }
  return done;
}

const SCROLL_NAME = /^(?:spell\s*scroll\s*[:\-–]\s*|scroll of\s+)(.+?)(?:\s*\((?:level\s*)?(\d)(?:st|nd|rd|th)?(?:[- ]level)?\))?$/i;
async function scrollSpell(name) {
  const slug = name.toLowerCase().replace(/[’']/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  for (const [key, ident] of [[PACKS.cgaSpells, slug], [PACKS.cgaSpells, SRD_SPELLS[slug]], [PACKS.spells, SRD_SPELLS[slug] ?? slug]]) {
    if (!ident) continue;
    const pack = game.packs.get(key);
    const index = await pack?.getIndex({ fields: ["system.identifier"] });
    const e = index?.find((x) => x.system?.identifier === ident) ?? index?.find((x) => x.name.toLowerCase() === name.toLowerCase());
    if (e) return pack.getDocument(e._id);
  }
  return null;
}
async function repairScrolls(actor) {
  const done = [];
  const Item5e = CONFIG.Item.documentClass;
  const broken = actor.items.filter((i) => i.type === "consumable" && i.system.type?.value === "scroll" && !(i.system.activities?.size) && SCROLL_NAME.test(i.name)
    && !/^scroll of (protection|titan summoning)/i.test(i.name));
  for (const item of broken) {
    try {
      const [, spellName, lvl] = SCROLL_NAME.exec(item.name);
      const spell = await scrollSpell(spellName.trim());
      if (!spell) continue;
      const level = Number(lvl ?? item.flags?.[MODULE_ID]?.site?.spellLevel ?? spell.system.level) || spell.system.level;
      const data = await Item5e.createScrollFromSpell(spell, {}, { dialog: false, explanation: "reference", level: Math.max(level, spell.system.level) });
      const obj = data?.toObject?.() ?? data;
      if (!obj?.system?.activities || !Object.keys(obj.system.activities).length) continue;
      Object.assign(obj, { _id: item.id, name: item.name, sort: item.sort, folder: item.folder?.id ?? null });
      Object.assign(obj.system, { quantity: item.system.quantity ?? 1, container: item.system.container ?? null, identifier: `spell-scroll-${spell.system.identifier || spellName.toLowerCase().replace(/[^a-z0-9]+/g, "-")}` });
      if (item.system.price?.value) obj.system.price = item.system.price;
      obj.flags = foundry.utils.mergeObject(obj.flags ?? {}, { [MODULE_ID]: item.flags?.[MODULE_ID] ?? {} });
      await actor.deleteEmbeddedDocuments("Item", [item.id], { cgaSiteFill: true });
      await actor.createEmbeddedDocuments("Item", [obj], { keepId: true, cgaSiteFill: true });
      done.push(`${item.name} casts ${spell.name}`);
    } catch (err) { console.warn(`${MODULE_ID} | couldn't remake ${item.name}`, err); }
  }
  return done;
}

// Nothing here runs by itself: mass-apply.js calls these when someone clicks Mass Apply on the character.
export const needsSiteFill = (actor) => !!actor?.flags?.[MODULE_ID]?.export && needsFill(actor);
Hooks.once("ready", () => {
  const mod = game.modules.get(MODULE_ID);
  mod.api = Object.assign(mod.api ?? {}, { fillSiteItems, repairItems });
});
