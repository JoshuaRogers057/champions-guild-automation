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
import { fillSiteItems, needsSiteFill, repairItems, renameFeats } from "./site-import.js";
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
  apps.MedkitApp.prototype.massApply = function (options = {}, ...rest) {
    this._cgaGivenItems = !!options?.items;
    return massApply.call(this, options, ...rest);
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
