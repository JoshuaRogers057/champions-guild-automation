// Champions Guild Automation - Find Steed and Faithful Steed (2024 Player's Handbook).
//  - One "Summon Steed" that always asks for the spell slot and the steed's type. A steed from a level 4+ slot can fly.
//  - The steed arrives with all its Hit Points (dnd5e raises only the maximum of a creature it keeps between castings).
//  - A new steed replaces the old one, and a steed that drops to 0 Hit Points disappears.
import { MODULE_ID } from "./main.js";
import { isGM, say } from "./item-rules.js";
import { addEffect, updateActor, hpOf } from "./feat-rules-books.js";

const isSteedSpell = (item) => item?.type === "spell" && item.system?.identifier === "find-steed";
const originOf = (actor) => actor?.flags?.dnd5e?.summon?.origin ?? "";
const steedSpell = (actor) => { try { const i = fromUuidSync(originOf(actor)); return isSteedSpell(i?.item ?? i) ? (i.item ?? i) : null; } catch (err) { return null; } };
const OLD_FLYING = "o4YsONnsS8rOOEaS"; // the separate "Summon Flying Steed" of version 1.0.0

Hooks.on("dnd5e.preUseActivity", (activity, config, dialog) => {
  if (!isSteedSpell(activity?.item) || activity.type !== "summon" || !dialog) return;
  dialog.configure = true;
});

Hooks.on("dnd5e.postSummon", async (activity, profile, tokens) => {
  try {
    if (!isSteedSpell(activity?.item)) return;
    const caster = activity.actor, fresh = new Set((tokens ?? []).map((t) => (t.document ?? t).uuid));
    for (const token of tokens ?? []) {
      const steed = token.actor;
      if (!steed) continue;
      const level = Number(steed.flags?.dnd5e?.summon?.level ?? activity.item.system.level ?? 2);
      const wings = steed.effects.filter((e) => e.flags?.[MODULE_ID]?.flyingSteed || e.name === "Flying Steed");
      if (level >= 4 && !wings.length) await addEffect(steed, { name: "Flying Steed", img: "icons/svg/wing.svg", origin: caster?.uuid, transfer: false,
        description: "<p>Summoned with a level 4+ spell slot: Fly 60 ft.</p>", flags: { [MODULE_ID]: { flyingSteed: true } },
        system: { changes: [{ key: "system.attributes.movement.fly", value: "60", type: "upgrade", priority: 20, phase: "initial" }] } });
      if (level < 4 && wings.length) await steed.deleteEmbeddedDocuments("ActiveEffect", wings.map((e) => e.id));
      const max = Number(hpOf(steed).effectiveMax ?? hpOf(steed).max ?? 0);
      if (max && Number(hpOf(steed).value) !== max) await updateActor(steed, { "system.attributes.hp.value": max });
    }
    await dismiss((t) => !fresh.has(t.uuid) && steedSpell(t.actor)?.actor === caster);
  } catch (err) { console.warn(`${MODULE_ID} | Find Steed failed`, err); }
});

// Remove steeds from every scene, on whichever client may.
async function dismiss(which) {
  for (const scene of game.scenes) {
    const ids = scene.tokens.filter((t) => t.actor && which(t) && t.canUserModify(game.user, "delete")).map((t) => t.id);
    if (ids.length) await scene.deleteEmbeddedDocuments("Token", ids);
  }
}
Hooks.on("updateActor", (actor, changes) => {
  if (!isGM() || Number(foundry.utils.getProperty(changes, "system.attributes.hp.value") ?? 1) > 0 || !steedSpell(actor)) return;
  // After midi-qol has finished with the damage that did it.
  setTimeout(() => {
    if (Number(hpOf(actor).value) > 0) return;
    say(actor, `<strong>Find Steed:</strong> ${actor.name} drops to 0 Hit Points and disappears.`);
    dismiss((t) => t.actor === actor).catch((err) => console.warn(`${MODULE_ID} | Find Steed removal failed`, err));
  }, 1500);
});

// Faithful Steed keeps its own copy of the spell on the character: renew a copy made before this version.
async function renew(actor) {
  if (!isGM() || !(actor instanceof Actor)) return;
  for (const spell of actor.items.filter((i) => isSteedSpell(i) && i.flags?.dnd5e?.cachedFor && i.system.activities.get(OLD_FLYING))) {
    const cast = fromUuidSync(spell.flags.dnd5e.cachedFor, { relative: actor });
    const data = await cast?.getCachedSpellData?.();
    if (!data || data.system.activities?.[OLD_FLYING]) continue;
    await actor.createEmbeddedDocuments("Item", [data]);
    await spell.delete();
  }
}
Hooks.on(`${MODULE_ID}.applied`, (actor) => renew(actor).catch((err) => console.warn(`${MODULE_ID} | Faithful Steed renewal failed`, err)));
Hooks.once("ready", async () => { for (const a of game.actors) await renew(a).catch((err) => console.warn(`${MODULE_ID} | Faithful Steed renewal failed`, err)); });
