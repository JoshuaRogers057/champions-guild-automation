// The guild plays with 2024 content only, so nothing of ours or of CAT's may lead to the 2014 SRD:
//  - CAT's default compendium lists rank the 2014 spells, gear and monsters before the 2024 ones. When it replaced an
//    item that casts a spell (Ring of Jumping), it relinked it to the 2014 spell, which has none of our automation, and
//    its creature pickers offered the 2014 monsters. The 2014 packs are switched off in those lists, once per world.
//  - Characters that were applied before that are relinked.
// A character that arrives later (Import Data, another world) is relinked when its sheet is opened or the world is loaded.
// All of it only in worlds on the 2024 rules (dnd5e's "Rules Version" setting).

import { restoreItemSpells } from "./apply-fixes.js";

const MODULE_ID = "champions-guild-automation";
const LISTS_FLAG = "only2024Lists";
const REPAIR_FLAG = "only2024Repair";
// 2014 pack -> where its 2024 counterpart is
const PACKS = { "dnd5e.spells": "dnd5e.spells24", "dnd5e.monsters": "dnd5e.actors24", "dnd5e.items": "dnd5e.equipment24" };
const CAT_LISTS = { spellCompendiums: ["dnd5e.spells"], itemCompendiums: ["dnd5e.items", "dnd5e.tradegoods"], monsterCompendiums: ["dnd5e.monsters"] };

export const modernRules = () => game.settings.get("dnd5e", "rulesVersion") === "modern";
const parse = (uuid) => /^Compendium\.(dnd5e\.[a-z0-9]+)\.(?:(?:Item|Actor)\.)?([A-Za-z0-9]{16})$/.exec(uuid ?? "");
export const isLegacyLink = (uuid) => { const m = parse(uuid); return !!m && m[1] in PACKS; };
/** Also a spell or creature marked 2014 in any other compendium (D&D Beyond imports keep the old ones). */
export async function isLegacy(uuid) {
  if (!uuid) return false;
  if (isLegacyLink(uuid)) return true;
  if (!uuid.startsWith("Compendium.") || uuid.startsWith("Compendium.dnd5e.")) return false;
  return (await fromUuid(uuid).catch(() => null))?.system?.source?.rules === "2014";
}

const indexes = new Map();
async function index(id) {
  if (!indexes.has(id)) indexes.set(id, game.packs.get(id)?.getIndex({ fields: ["system.identifier"] }).then((ix) => [...ix]) ?? []);
  return indexes.get(id);
}
const key = (e) => e.system?.identifier || e.name.slugify({ strict: true });
// Two 2014 SRD spells lost their wizard's name on one side or the other.
const twin = (name) => name.toLowerCase().replace(/^\w+[’']s /, "");

/** The 2024 counterpart of a 2014 compendium link, or undefined if there is none. */
export async function modernUuid(uuid) {
  const m = parse(uuid), ours = !!m && m[1] in PACKS;
  const old = ours ? (await index(m[1])).find((e) => e._id === m[2]) : await fromUuid(uuid ?? "").catch(() => null);
  if (!old) return undefined;
  const now = await index(ours ? PACKS[m[1]] : old.documentName === "Actor" ? "dnd5e.actors24" : old.type === "spell" ? "dnd5e.spells24" : "dnd5e.equipment24");
  return (now.find((e) => key(e) === key(old)) ?? now.find((e) => e.name === old.name) ?? now.find((e) => twin(e.name) === twin(old.name)))?.uuid;
}

Hooks.once("init", () => {
  for (const flag of [LISTS_FLAG, REPAIR_FLAG]) game.settings.register(MODULE_ID, flag, { scope: "world", config: false, type: Boolean, default: false });
});

/** Switch the 2014 packs off in CAT's compendium lists. Done once: a GM who turns one back on keeps it. */
export async function dropLegacyLists() {
  const off = [];
  for (const [name, packs] of Object.entries(CAT_LISTS)) {
    if (!game.settings.settings.has(`cat.${name}`)) continue;
    const list = foundry.utils.deepClone(game.settings.get("cat", name) ?? {});
    const hit = packs.filter((p) => list[p]?.enabled);
    if (!hit.length) continue;
    for (const p of hit) list[p].enabled = false;
    await game.settings.set("cat", name, list);
    off.push(...hit);
  }
  return off;
}

/** The update that takes an item CAT applied off the 2014 compendiums, or null. */
export async function relink(item) {
  if (!item.flags?.cat?.automation?.source || item.system.source?.rules === "2014") return null;
  const update = {};
  for (const [id, a] of Object.entries(item.toObject().system.activities ?? {})) {
    if (a.type === "cast" && await isLegacy(a.spell?.uuid)) {
      const to = await modernUuid(a.spell.uuid);
      if (to) update[`system.activities.${id}.spell.uuid`] = to;
    }
    if (a.type === "summon" && a.profiles?.some((p) => isLegacyLink(p.uuid))) {
      update[`system.activities.${id}.profiles`] = await Promise.all(a.profiles.map(async (p) => ({ ...p, uuid: (isLegacyLink(p.uuid) ? await modernUuid(p.uuid) : null) ?? p.uuid })));
    }
  }
  return Object.keys(update).length ? update : null;
}

/** Relink every item CAT applied on these actors. Returns [{actor, items}]. */
export async function relinkActors(actors) {
  const done = [];
  for (const actor of actors) {
    const items = [];
    for (const item of [...actor.items]) {
      const update = await relink(item);
      if (!update) continue;
      await item.update(update); // one at a time: dnd5e swaps the item's copy of the spell itself
      items.push(item.name);
    }
    items.push(...(await dropStaleCopies(actor)).filter((n) => !items.includes(n)));
    if (!items.length) continue;
    // Copies CAT 0.1.11 cut off from their item, next to the one the item uses now.
    await new Promise((r) => setTimeout(r, 1500));
    const inUse = new Set([...actor.items].flatMap((i) => [...(i.system.activities?.getByType?.("cast") ?? [])].map((a) => a.cachedSpell?.id)).filter(Boolean));
    const used = new Set([...inUse].map((id) => actor.items.get(id)?.flags.dnd5e?.cachedFor));
    const stray = actor.items.filter((i) => i.type === "spell" && i.flags.dnd5e?.cachedFor && !inUse.has(i.id) && used.has(i.flags.dnd5e.cachedFor)).map((i) => i.id);
    if (stray.length) await actor.deleteEmbeddedDocuments("Item", stray);
    await restoreItemSpells(actor); // the new copies get their automation
    done.push({ actor, items });
  }
  return done;
}

/** An item's copy of a 2014 spell, left behind though the item itself casts the 2024 one. */
async function dropStaleCopies(actor) {
  const stale = [];
  for (const item of actor.items) for (const a of item.system.activities?.getByType?.("cast") ?? []) {
    const copy = a.cachedSpell;
    if (copy && item.flags.cat?.automation?.source && copy.system.source?.rules === "2014" && !(await isLegacy(a.spell?.uuid))) stale.push({ id: copy.id, a, name: item.name });
  }
  if (!stale.length) return [];
  await actor.deleteEmbeddedDocuments("Item", stale.map((s) => s.id));
  const data = (await Promise.all(stale.map((s) => s.a.getCachedSpellData().catch(() => null)))).filter(Boolean);
  if (data.length) await actor.createEmbeddedDocuments("Item", data);
  return [...new Set(stale.map((s) => s.name))];
}

const checking = new Set();
Hooks.on("renderActorSheetV2", async (app) => {
  const actor = app.document;
  if (!(actor instanceof Actor) || !game.users.activeGM?.isSelf || checking.has(actor.uuid) || !modernRules()) return;
  checking.add(actor.uuid);
  try { await report([], await relinkActors([actor])); }
  catch (err) { console.warn(`${MODULE_ID} | couldn't take ${actor.name} off the 2014 compendiums`, err); }
  finally { checking.delete(actor.uuid); }
});

async function report(lines, done) {
  if (done.length) lines.push(`<p>These items were linked to 2014 spells or creatures and now use the 2024 ones:</p><ul>${done.map(({ actor, items }) => `<li><strong>${escape(actor.name)}</strong>: ${items.map(escape).join(", ")}</li>`).join("")}</ul>`);
  if (lines.length) await ChatMessage.create({ whisper: ChatMessage.getWhisperRecipients("GM").map((u) => u.id), speaker: { alias: game.modules.get(MODULE_ID).title }, content: lines.join("") });
}

const escape = (s) => foundry.utils.escapeHTML(String(s));
Hooks.once("catReady", async () => {
  try {
    if (!game.users.activeGM?.isSelf || !modernRules()) return;
    const lines = [];
    if (!game.settings.get(MODULE_ID, LISTS_FLAG)) {
      const off = await dropLegacyLists();
      await game.settings.set(MODULE_ID, LISTS_FLAG, true);
      if (off.length) lines.push(`<p>CAT no longer uses the 2014 compendiums (${[...new Set(off)].map((p) => escape(game.packs.get(p)?.title ?? p)).join(", ")}). You can turn them back on in CAT's settings.</p>`);
    }
    // Unlinked tokens only once: going through every scene takes a while. Their sheets catch up when opened.
    const tokens = game.settings.get(MODULE_ID, REPAIR_FLAG) ? [] : game.scenes.contents.flatMap((s) => s.tokens.filter((t) => !t.actorLink && t.actor).map((t) => t.actor));
    const done = await relinkActors([...game.actors, ...tokens]);
    if (!game.settings.get(MODULE_ID, REPAIR_FLAG)) await game.settings.set(MODULE_ID, REPAIR_FLAG, true);
    await report(lines, done);
  } catch (err) { console.warn(`${MODULE_ID} | couldn't take this world off the 2014 compendiums`, err); }
});
