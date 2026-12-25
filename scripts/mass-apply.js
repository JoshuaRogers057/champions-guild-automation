// Champions Guild Automation - nothing happens to a character until someone clicks Mass Apply on it.
//
//  - Clicking Mass Apply / Update (the CAT shield on a sheet, a token, a scene or the whole world) first gets the
//    character ready, then CAT applies the automations:
//      website characters get their items' D&D rules data (site-import.js), magic bags become containers and "+N"
//      shields get their bonus back, Eryndor feats get their names, items are taken off the 2014 compendiums, and
//      items an older Mass Apply left wrong are repaired.
//    The character is then marked as applied, and the module's rules (effects that follow armor, Hit Points that follow
//    Constitution items, Martial Arts ...) start looking after it. See automated() in main.js.
//  - "Only Champions Guild automations" (on by default): every other automation source in CAT (midi-qol, Chris's
//    Premades, Gambit's Premades, MISC) is switched off, so Mass Apply only ever uses ours, and an item another source
//    automated earlier is moved to ours by the next Mass Apply. Their macros stay registered, so nothing already applied
//    stops working. Turning the setting off switches those sources back on as they were.
import { MODULE_ID, APPLIED_FLAG } from "./main.js";
import { fillSiteItems, needsSiteFill, repairItems, renameFeats, retrySiteFill } from "./site-import.js";
import { modernRules, relinkActors } from "./only-2024.js";
import { repairUpdate } from "./apply-fixes.js";

const ONLY_OURS = "onlyOwnAutomations";
const SAVED = "otherSourcesSaved"; // the other sources as they were before we switched them off
const OTHER_SOURCES = ["chris-premades", "gambits-premades", "midi-item-showcase-community", "midi-qol"];
export const APPLIED_HOOK = `${MODULE_ID}.applied`;

Hooks.once("init", () => {
  game.settings.register(MODULE_ID, ONLY_OURS, {
    name: "Only Champions Guild automations",
    hint: "Mass Apply uses only this module's automations: the other automation sources in CAT (midi-qol, Chris's Premades, "
      + "Gambit's Premades, MISC) are switched off. Items they automated earlier move to ours on the next Mass Apply. "
      + "Turn this off to switch them back on.",
    scope: "world", config: true, type: Boolean, default: true,
    onChange: (value) => setSources(value).catch((err) => console.warn(`${MODULE_ID} | couldn't change CAT's automation sources`, err))
  });
  game.settings.register(MODULE_ID, SAVED, { scope: "world", config: false, type: Object, default: {} });
});

const isContent = (id) => { try { return !!globalThis.cat?.utils?.automationUtils?.isContentSource?.(id); } catch { return false; } };

/** Switch the other automation sources off (only = true) or back to how they were. */
export async function setSources(only) {
  if (!game.users.activeGM?.isSelf || !game.settings.settings.has("cat.automationSources")) return false;
  const sources = foundry.utils.deepClone(game.settings.get("cat", "automationSources") ?? {});
  let saved = foundry.utils.deepClone(game.settings.get(MODULE_ID, SAVED) ?? {});
  let changed = false;
  if (only) {
    const ids = new Set([...Object.keys(sources), ...OTHER_SOURCES.filter((id) => game.modules.get(id)?.active)]);
    for (const id of ids) {
      // Content sources (dnd5e, the books, D&D Beyond imports) give items their rules text, not automations.
      if (id === MODULE_ID || isContent(id) || sources[id]?.enabled === false) continue;
      if (!(id in saved)) saved[id] = sources[id] ? { enabled: sources[id].enabled } : null;
      sources[id] = { priority: 100, pack: false, ...(sources[id] ?? {}), enabled: false };
      changed = true;
    }
    const ours = sources[MODULE_ID];
    if (!ours?.enabled) {
      const priorities = Object.values(sources).map((s) => Number(s?.priority)).filter(Number.isFinite);
      sources[MODULE_ID] = { pack: false, ...(ours ?? {}), enabled: true, priority: ours?.priority ?? (priorities.length ? Math.min(...priorities) - 1 : 0) };
      changed = true;
    }
  } else {
    for (const [id, was] of Object.entries(saved)) {
      if (!sources[id]) continue;
      sources[id] = { ...sources[id], enabled: was?.enabled ?? true };
      changed = true;
    }
    saved = {};
  }
  await game.settings.set(MODULE_ID, SAVED, saved);
  if (changed) await game.settings.set("cat", "automationSources", sources);
  return changed;
}

/** Get one character ready for CAT. Returns what was done, for the console. */
export async function prepare(actor) {
  const done = [];
  const step = async (label, fn) => {
    try { const r = await fn(); if (r?.length) done.push(`${label}: ${r.join(", ")}`); }
    catch (err) { console.warn(`${MODULE_ID} | ${label} failed for ${actor.name}`, err); }
  };
  if (needsSiteFill(actor)) await step("website items filled", async () => (await fillSiteItems(actor, { quiet: true }))?.filled);
  await step("repaired", () => repairItems(actor));
  await step("Eryndor feats", () => renameFeats(actor));
  if (modernRules()) await step("off the 2014 compendiums", async () => (await relinkActors([actor])).flatMap((d) => d.items));
  await step("older Mass Apply repaired", async () => {
    const updates = actor.items.map(repairUpdate).filter(Boolean);
    if (updates.length) await actor.updateEmbeddedDocuments("Item", updates);
    return updates.map((u) => actor.items.get(u._id)?.name ?? u._id);
  });
  // Elves were given midi-qol's Keen Senses, a monster feature (Advantage on Perception); the 2024 trait is a skill
  // proficiency the character already has.
  if (actor.type === "character") await step("midi-qol's monster Keen Senses removed", async () => {
    const hit = actor.items.filter((i) => i.system.identifier === "keen-senses" && i.flags.cat?.automation?.source === "midi-qol");
    for (const i of hit) {
      if (i.effects.size) await i.deleteEmbeddedDocuments("ActiveEffect", i.effects.map((e) => e.id));
      await i.update({ "flags.cat.-=automation": null, "flags.cat.-=macros": null });
    }
    return hit.map((i) => i.name);
  });
  if (actor.type === "character" && !actor.flags?.[MODULE_ID]?.[APPLIED_FLAG]) await actor.setFlag(MODULE_ID, APPLIED_FLAG, true).catch(() => {});
  if (done.length) console.log(`${MODULE_ID} | ${actor.name} before Mass Apply - ${done.join("; ")}`);
  return done;
}

// CAT's "automation available" (yellow shield) on items Mass Apply already went past.
//  - Items the module copies from its own compendiums (granted spells and features, item spells, Fire Breath ...) carry
//    our automation but not the "applied by" mark CAT puts on an item when it applies one, so CAT counted them as not
//    yet automated. They get the mark when they're created.
//  - Items made while Mass Apply runs (spells a feature or magic item grants) are applied right after it, so a second
//    Mass Apply isn't needed.
let ourVersions = null; // "<type>|<identifier>" -> version, from our compendiums
async function loadOurVersions() {
  const map = new Map();
  for (const pack of game.packs.filter((p) => p.metadata.packageName === MODULE_ID && p.documentName === "Item")) {
    const index = await pack.getIndex({ fields: ["system.identifier", "flags.cat.automation.version"] }).catch(() => []);
    for (const e of index) {
      const id = e.system?.identifier, v = e.flags?.cat?.automation?.version;
      if (id && v) map.set(`${e.type}|${id}`, v);
    }
  }
  ourVersions = map;
}
Hooks.once("ready", () => { loadOurVersions().catch((err) => console.warn(`${MODULE_ID} | couldn't index our automations`, err)); });
Hooks.on("preCreateItem", (item, data, options, userId) => {
  if (userId !== game.user.id || !(item.parent instanceof Actor) || !ourVersions) return;
  const auto = item.flags?.cat?.automation;
  if (!auto?.version || auto.source) return;
  if (ourVersions.get(`${item.type}|${item.system?.identifier}`) !== auto.version) return;
  item.updateSource({ "flags.cat.automation.source": MODULE_ID });
});
/** Apply our automation to the actor's items CAT still shows as "available". */
export async function applyLeftovers(actor) {
  const u = globalThis.cat?.utils?.automationUtils;
  if (!u?.getAutomationStatus || !actor?.isOwner) return [];
  const done = [];
  for (const item of [...actor.items]) {
    try {
      if (u.getAutomationStatus(item) !== -1 || item.flags.cat?.ignoreItem) continue;
      if (!u.getMassApplyAutomations(item).some((a) => a.source === MODULE_ID)) continue;
      await u.updateItem(item);
      done.push(item.name);
    } catch (err) { console.warn(`${MODULE_ID} | couldn't automate ${item.name}`, err); }
  }
  if (done.length) console.log(`${MODULE_ID} | ${actor.name} after Mass Apply - also automated: ${done.join(", ")}`);
  return done;
}
/**
 * Why CAT shows a yellow (automation available) or red (update available) shield: every item of the actor (or of every
 * character when none is given) that isn't up to date, with what CAT would apply. Run from the console (F12):
 *   game.modules.get("champions-guild-automation").api.automationReport()
 */
export function automationReport(actor) {
  const u = globalThis.cat?.utils?.automationUtils;
  if (!u) return "CAT isn't active";
  const names = { [-1]: "available (yellow)", 0: "update available (red)" };
  const rows = [];
  for (const a of actor ? [actor] : game.actors.filter((x) => x.type === "character")) {
    for (const i of a.items) {
      const s = u.getAutomationStatus(i);
      if (!(s in names)) continue;
      rows.push({ actor: a.name, item: i.name, type: i.type, identifier: i.system?.identifier, status: names[s],
        applied: i.flags.cat?.automation ? `${i.flags.cat.automation.source ?? "?"} ${i.flags.cat.automation.version ?? ""}` : "none",
        available: u.getMassApplyAutomations(i).map((x) => `${x.source} ${x.version}`).join(", ") || "none",
        massApplyBlocked: u.getMassApplyAutomations(i).some((x) => u.isMassApplyBlocked(i, x.source)), container: i.system?.container ?? "" });
    }
  }
  console.table(rows);
  return rows;
}
// ------------------------------------------------------------------ for other modules (the quest importer in Session Stats)
// CAT's Mass Apply with nobody clicking. CAT does the same after a D&D Beyond import: a Mass Apply window that is never
// shown, asked to apply to a given list of items without its picker (prompt: false), which applies every automation
// that is available or out of date and leaves the rest alone.
let catReady = false;
Hooks.once("catReady", () => { catReady = true; });
/**
 * A website character made playable in one go: what prepare() does, then CAT's Mass Apply, then the items Mass Apply
 * made along the way. For a GM, on one actor. Resolves to { prepared, massApplied, leftovers, reason }; when
 * massApplied is false the character is prepared and someone still has to click Mass Apply on it (reason says why).
 *   await game.modules.get("champions-guild-automation").api.makePlayable(actor)
 */
export async function makePlayable(actor) {
  const out = { prepared: [], massApplied: false, leftovers: [], reason: null };
  if (!(actor instanceof Actor) || !actor.isOwner) return { ...out, reason: "not an actor this user owns" };
  out.prepared = await prepare(actor);
  Hooks.callAll(APPLIED_HOOK, actor); // the module's rules start looking after it
  const Kit = globalThis.cat?.applications?.ActorMedkit ?? globalThis.cat?.applications?.WorldMedkit;
  if (!catReady || typeof Kit?.prototype?.massApply !== "function") return { ...out, reason: catReady ? "CAT's Mass Apply wasn't found" : "CAT hasn't finished loading" };
  try {
    const kit = new Kit({ document: actor });
    kit.render = async () => kit; // Mass Apply redraws its window when it is done: there is none here
    // Given the items, so the wrap further down doesn't prepare the actor a second time.
    await kit.massApply({ prompt: false, items: Array.from(actor.items) });
    out.massApplied = true;
    out.leftovers = await applyLeftovers(actor);
  } catch (err) {
    console.warn(`${MODULE_ID} | Mass Apply from code failed for ${actor.name}`, err);
    out.reason = err?.message ?? String(err);
  }
  return out;
}
/**
 * Website items added to a character that Mass Apply already went past (the quest importer's "Refresh consumables"):
 * they get their D&D rules data and our automation, and nothing else on the character is applied again.
 * itemIds: the items that were added, so one with no compendium match earlier is looked up again.
 */
export async function fillAdded(actor, { itemIds } = {}) {
  const out = { filled: [], repaired: [], automated: [] };
  if (!(actor instanceof Actor) || !actor.isOwner) return out;
  retrySiteFill(actor, itemIds);
  out.filled = (await fillSiteItems(actor, { quiet: true }))?.filled ?? [];
  try { out.repaired = await repairItems(actor); } catch (err) { console.warn(`${MODULE_ID} | repairing ${actor.name}'s items failed`, err); }
  if (catReady) out.automated = await applyLeftovers(actor);
  return out;
}
Hooks.once("ready", () => {
  const mod = game.modules.get(MODULE_ID);
  if (mod) mod.api = Object.assign(mod.api ?? {}, { automationReport, applyLeftovers, prepare, makePlayable, fillAdded });
});


/** The actors a Mass Apply window works on. */
function actorsOf(app) {
  const doc = app.document;
  const fromScene = (scene) => (scene?.tokens ?? []).map((t) => t.actor);
  let actors = [];
  if (app instanceof (globalThis.cat.applications.WorldMedkit ?? class {})) actors = game.actors.contents;
  else if (doc instanceof Actor) actors = [doc];
  else if (doc instanceof TokenDocument) actors = [doc.actor];
  else if (doc instanceof Scene) actors = fromScene(doc);
  else if (doc?.documentName === "Level") actors = fromScene(doc.parent);
  return [...new Set(actors.filter((a) => a instanceof Actor))];
}

Hooks.once("catReady", async () => {
  const apps = globalThis.cat?.applications;
  if (!apps?.MedkitApp) return console.warn(`${MODULE_ID} | CAT's Mass Apply window wasn't found: website items won't be filled before Mass Apply`);
  // massApply({ items }) is CAT applying to a given list (D&D Beyond imports): that's not someone clicking the button.
  const massApply = apps.MedkitApp.prototype.massApply;
  apps.MedkitApp.prototype.massApply = async function (options = {}, ...rest) {
    this._cgaGivenItems = !!options?.items;
    const result = await massApply.call(this, options, ...rest);
    if (!this._cgaGivenItems) for (const actor of actorsOf(this)) await applyLeftovers(actor);
    return result;
  };
  for (const cls of [apps.MedkitApp, apps.WorldMedkit]) {
    if (!cls || !Object.hasOwn(cls.prototype, "_canMassApply")) continue;
    const can = cls.prototype._canMassApply;
    cls.prototype._canMassApply = async function (...args) {
      const ok = await can.apply(this, args);
      if (!ok || this._cgaGivenItems) return ok;
      for (const actor of actorsOf(this)) {
        await prepare(actor);
        Hooks.callAll(APPLIED_HOOK, actor); // the module's rules start looking after it
      }
      return ok;
    };
  }
  if (game.settings.get(MODULE_ID, ONLY_OURS)) await setSources(true).catch((err) => console.warn(`${MODULE_ID} | couldn't change CAT's automation sources`, err));
});
