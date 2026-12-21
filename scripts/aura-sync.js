// Champions Guild Automation - auras, kept cheap.
//  - Aura of Protection is worked out when a saving throw is rolled (class-rules.js), so moving costs nothing.
//  - Auras that change the sheet (immunities, Resistances, speed ...) are real effects on each creature in range. Every
//    set of auras registers a plan here. After tokens move, the active GM's client asks all the plans once what each
//    creature should have, and sends every difference as ONE request. (They used to be sent one effect at a time, each
//    waiting for the last, from four separate scans.) One scan runs at a time per scene.
import { MODULE_ID } from "./main.js";

const DELAY = 400; // ms after the last change, so a drag through a crowd is one scan
const PLANS = [];
const states = new Map(); // scene id -> { timer, running, again, failed }

/**
 * Register a set of auras.
 * @param {(scene: Scene, tokens: TokenDocument[]) => { owns: (e: ActiveEffect) => boolean,
 *   want: Map<Actor, { same: (e: ActiveEffect) => boolean, data: object }[]> }} plan
 *   owns: is this effect one of the set's? want: the effects each creature should have now. Effects the set owns that
 *   aren't wanted are removed.
 */
export const registerAuras = (plan) => { PLANS.push(plan); };

export function scheduleAuras(scene) {
  if (!scene || !game.users.activeGM?.isSelf) return;
  if (!states.has(scene.id)) states.set(scene.id, { timer: null, running: false, again: false, failed: 0 });
  const s = states.get(scene.id);
  clearTimeout(s.timer);
  s.timer = setTimeout(() => sweep(scene, s), DELAY);
}
/** Rescan the scenes this creature has a token on (its Hit Points, conditions or features changed). */
export function scheduleActorAuras(actor) {
  if (!(actor instanceof Actor)) return;
  for (const t of actor.getActiveTokens?.() ?? []) scheduleAuras(t.document.parent);
}

async function sweep(scene, s) {
  if (s.running) { s.again = true; return; }
  s.running = true;
  try {
    const operations = auraOperations(scene);
    if (operations.length) await foundry.documents.modifyBatch(operations);
    s.failed = 0;
  } catch (err) {
    console.warn(`${MODULE_ID} | aura update failed`, err);
    if (++s.failed === 1) s.again = true; // e.g. an effect deleted by hand meanwhile: look again, once
  } finally {
    s.running = false;
    if (s.again) { s.again = false; scheduleAuras(scene); }
  }
}

/** The database operations that bring every aura effect on the scene up to date (none when nothing changed). */
export function auraOperations(scene) {
  const tokens = scene.tokens.filter((t) => t.actor);
  const actors = new Set(tokens.map((t) => t.actor));
  const drop = new Map(), create = new Map();
  const add = (map, actor, list) => { if (list.length) map.set(actor, [...(map.get(actor) ?? []), ...list]); };
  for (const plan of PLANS) {
    let result;
    try { result = plan(scene, tokens); } catch (err) { console.warn(`${MODULE_ID} | aura scan failed`, err); continue; }
    for (const actor of actors) {
      const have = actor.effects.filter(result.owns), kept = new Set(), missing = [];
      for (const need of result.want.get(actor) ?? []) {
        const match = have.find((e) => !kept.has(e) && need.same(e));
        if (match) kept.add(match); else missing.push({ ...need.data, transfer: false });
      }
      add(drop, actor, have.filter((e) => !kept.has(e)).map((e) => e.id));
      add(create, actor, missing);
    }
  }
  // animate: false = no floating "+(Aura of Courage)" text over every token
  const op = (action, parent, rest) => ({ action, documentName: "ActiveEffect", parent, animate: false, ...rest });
  return [...Array.from(drop, ([a, ids]) => op("delete", a, { ids })), ...Array.from(create, ([a, data]) => op("create", a, { data }))];
}

for (const h of ["moveToken", "createToken", "deleteToken"]) Hooks.on(h, (doc) => scheduleAuras(doc.parent));
Hooks.on("updateToken", (doc, changes) => { if (["disposition", "hidden", "x", "y", "elevation"].some((k) => k in changes)) scheduleAuras(doc.parent); });
Hooks.on("updateActor", (actor, changes) => {
  if (foundry.utils.hasProperty(changes, "system.attributes.hp.value") || foundry.utils.hasProperty(changes, "system.abilities")) scheduleActorAuras(actor);
});
for (const h of ["createItem", "deleteItem"]) Hooks.on(h, (item) => scheduleActorAuras(item.parent));
Hooks.on("canvasReady", () => scheduleAuras(canvas.scene));
