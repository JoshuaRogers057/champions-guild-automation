// Champions Guild Automation - Improved Elemental Fury, Potent Spellcasting (Druid 15, 2024).
// "When you cast a Druid cantrip with a range of 10 feet or greater, the spell's range increases by 300 feet."
// The new range sits on each cantrip as an enchantment, so the sheet and midi-qol's range check both use it. A cantrip
// with a range of Self or Touch (Produce Flame, Shillelagh) doesn't change. Primal Strike's 2d8 is in its own macro.
import { MODULE_ID, automated } from "./main.js";
import { featItem } from "./class-rules.js";

const FLAG = "druidRange";
const isGM = () => game.users.activeGM?.isSelf;
const improved = (actor) => (featItem(actor, "improved-elemental-fury")
  && actor.items.find((i) => i.type === "feat" && /^elemental fury: potent spellcasting$/i.test(i.name))) || null;
// A spell with no class set (a website import) counts as a Druid one unless the character has another spell list.
function isDruidCantrip(item) {
  if (item.type !== "spell" || Number(item.system.level) !== 0 || item.flags?.dnd5e?.cachedFor) return false;
  const source = item.system.sourceItem ?? "";
  if (source) return source === "class:druid";
  return Object.values(item.actor.classes ?? {}).every((c) => c.system.identifier === "druid" || (c.system.spellcasting?.progression ?? "none") === "none");
}
const busy = new Set();
async function sync(actor) {
  if (!isGM() || actor?.type !== "character" || busy.has(actor.uuid) || !automated(actor)) return;
  busy.add(actor.uuid);
  try {
    const feature = improved(actor);
    for (const spell of actor.items.filter((i) => i.type === "spell")) {
      const mine = spell.effects.filter((e) => e.flags?.[MODULE_ID]?.[FLAG]);
      const range = spell._source.system.range;
      const base = range?.units === "ft" ? Number(range.value) : 0;
      if (!feature || base < 10 || !isDruidCantrip(spell)) {
        if (mine.length) await spell.deleteEmbeddedDocuments("ActiveEffect", mine.map((e) => e.id));
        continue;
      }
      if (mine.length) continue;
      await spell.createEmbeddedDocuments("ActiveEffect", [{ name: "Improved Elemental Fury", type: "enchantment", img: feature.img,
        transfer: true, origin: feature.uuid, flags: { [MODULE_ID]: { [FLAG]: true } },
        system: { changes: [{ key: "system.range.value", value: String(base + 300), type: "override", priority: 20, phase: "initial" }] } }]);
    }
  } catch (err) { console.warn(`${MODULE_ID} | Improved Elemental Fury failed`, err); }
  finally { busy.delete(actor.uuid); }
}
const timers = new Map();
function schedule(actor) {
  if (!(actor instanceof Actor) || !isGM()) return;
  clearTimeout(timers.get(actor.uuid));
  timers.set(actor.uuid, setTimeout(() => sync(actor), 400));
}
for (const hook of ["createItem", "deleteItem"]) Hooks.on(hook, (item) => { if (["feat", "spell", "class"].includes(item.type)) schedule(item.parent); });
Hooks.on(`${MODULE_ID}.applied`, schedule);
Hooks.once("ready", () => { if (isGM()) for (const a of game.actors) if (improved(a)) sync(a); });
