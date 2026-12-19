// Champions Guild Automation - spell controls: a feature the caster gets while a spell lasts, for the thing the spell
// lets them do on later turns (Move Moonbeam, Move Hound). It's added to the character's favorites, so it's one click
// on the sheet or the token's action bar, and using it never opens the spell's cast dialog or spends a slot. It goes
// away when the spell's effect on the caster ends (Concentration or the spell's own effect).
//  - grantControl(actor, { key, name, img, description, activation, effect, data }) adds one (one per key and effect).
//  - registerControl(key, handler) - handler(item, data) runs when it's used.
import { MODULE_ID, cgaSocketOf } from "./main.js";

const FLAG = "spellControl";
const handlers = new Map();
const flagOf = (item) => item?.flags?.[MODULE_ID]?.[FLAG] ?? null;
const isGM = () => !!game.users.activeGM?.isSelf;

export function registerControl(key, handler) { handlers.set(key, handler); }
export const controlsOf = (actor, key) => (actor?.items ?? []).filter((i) => flagOf(i)?.key === key);

async function itemsHere(actorUuid, action, payload) {
  const actor = fromUuidSync(actorUuid);
  if (!(actor instanceof Actor)) return null;
  if (action === "create") return (await actor.createEmbeddedDocuments("Item", payload)).map((d) => d.id);
  const ids = (payload ?? []).filter((id) => actor.items.has(id));
  if (ids.length) await actor.deleteEmbeddedDocuments("Item", ids);
  return true;
}
// A region a player can't update (the GM's client moves it).
async function regionUpdateHere(regionUuid, update) {
  const region = fromUuidSync(regionUuid);
  if (!region) return false;
  await region.update(update);
  return true;
}
export async function updateRegion(region, update) {
  if (region.isOwner) return region.update(update);
  return cgaSocketOf()?.executeAsGM("cgaRegionUpdate", region.uuid, update);
}
Hooks.once("socketlib.ready", () => {
  cgaSocketOf()?.register("cgaControlItems", itemsHere);
  cgaSocketOf()?.register("cgaRegionUpdate", regionUpdateHere);
});
const items = (actor, action, payload) => (actor.isOwner ? itemsHere(actor.uuid, action, payload) : cgaSocketOf()?.executeAsGM("cgaControlItems", actor.uuid, action, payload));

async function favorite(actor, item) {
  try {
    const id = foundry.utils.buildRelativeUuid?.(item, actor) ?? item.getRelativeUUID(actor);
    if (actor.system.hasFavorite?.(id)) return;
    if (actor.system.addFavorite) await actor.system.addFavorite({ type: "item", id });
    else await actor.update({ "system.favorites": [...(actor.system.favorites ?? []), { type: "item", id, sort: 0 }] });
  } catch (err) { console.warn(`${MODULE_ID} | couldn't favorite ${item?.name}`, err); }
}

/** Give the caster a control feature for a spell that's going (once per key and effect). */
const granting = new Set();
export async function grantControl(actor, { key, name, img, description, activation = "action", condition = "", effect, data = {} }) {
  if (!actor || !effect) return null;
  const have = controlsOf(actor, key).find((i) => flagOf(i).effect === effect.id);
  if (have) return have;
  const busy = `${actor.uuid}|${key}|${effect.id}`;
  if (granting.has(busy)) return null;
  granting.add(busy);
  try { return await makeControl(actor, { key, name, img, description, activation, condition, effect, data }); } finally { granting.delete(busy); }
}
async function makeControl(actor, { key, name, img, description, activation, condition, effect, data }) {
  const act = { _id: "cgaSpellControl0", type: "utility", name, img,
    activation: { type: activation, value: null, condition }, consumption: { targets: [], scaling: { allowed: false }, spellSlot: false },
    target: { affects: { type: "self" } }, duration: { units: "inst" } };
  const [id] = (await items(actor, "create", [{
    name, type: "feat", img,
    system: { description: { value: description }, type: { value: "", subtype: "" }, source: { custom: "Champions Guild Automation", rules: "2024" }, activities: { cgaSpellControl0: act } },
    flags: { [MODULE_ID]: { [FLAG]: { key, effect: effect.id, data } } }
  }])) ?? [];
  const item = id ? actor.items.get(id) : null;
  if (item && actor.isOwner) await favorite(actor, item);
  return item;
}
export async function dropControls(actor, key, effectId = null) {
  const ids = controlsOf(actor, key).filter((i) => !effectId || flagOf(i).effect === effectId).map((i) => i.id);
  if (ids.length) await items(actor, "delete", ids);
}

// Using it runs the handler instead of the activity.
Hooks.on("dnd5e.preUseActivity", (activity) => {
  const f = flagOf(activity?.item);
  if (!f) return;
  const handler = handlers.get(f.key);
  if (handler) Promise.resolve(handler(activity.item, f.data ?? {})).catch((err) => console.warn(`${MODULE_ID} | ${activity.item.name} failed`, err));
  else ui.notifications.warn(`${activity.item.name}: nothing to do.`);
  return false;
});
// The spell's effect ends: its controls go.
function sweep(effect) {
  const actor = effect?.parent;
  if (!isGM() || !(actor instanceof Actor)) return;
  const ids = actor.items.filter((i) => flagOf(i)?.effect === effect.id).map((i) => i.id);
  if (ids.length) actor.deleteEmbeddedDocuments("Item", ids).catch(() => {});
}
Hooks.on("deleteActiveEffect", (effect) => sweep(effect));
Hooks.on("updateActiveEffect", (effect, changes) => { if (changes.disabled === true || foundry.utils.getProperty(changes, "duration.expired")) sweep(effect); });
// Controls left behind (the effect went while no GM was on).
Hooks.once("ready", () => {
  if (!isGM()) return;
  for (const actor of game.actors) {
    const ids = actor.items.filter((i) => flagOf(i) && !actor.effects.get(flagOf(i).effect)).map((i) => i.id);
    if (ids.length) actor.deleteEmbeddedDocuments("Item", ids).catch(() => {});
  }
});
