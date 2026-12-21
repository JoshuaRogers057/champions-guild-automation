// Champions Guild Automation - the Abjurer's Arcane Ward, Projected Ward and Spell Resistance (2024 Player's Handbook).
//  - The ward's Hit Points are the Arcane Ward item's uses (max 2 x Wizard level + INT modifier). The ward exists while
//    the character has the "Arcane Ward" effect: at 0 Hit Points it stays (it can regain them), a Long Rest ends it.
//  - Casting an Abjuration spell with a spell slot creates the ward at full Hit Points, or, if it's already up, restores
//    twice the slot's level. Cantrips, rituals, scrolls, staffs and free castings spend no slot and do nothing.
//  - Restore Ward (Bonus Action) asks which spell slot to expend and restores twice its level.
//  - Damage goes to the ward first, before Temporary Hit Points, after Resistances and Vulnerabilities and before
//    anything that happens on dropping to 0 Hit Points. What the ward can't absorb goes on to the character.
//  - Projected Ward: a Reaction to have the ward absorb the damage of an ally within 30 ft that you can see.
import { MODULE_ID, BEFORE_DROP, reduceDamage, damageLeft, hasFeat, askOwner, askChoiceHere, edgeDistance, isIncapacitated } from "./main.js";

const RESTORE = "cgaRestoreWard00"; // the Restore Ward activity: only our version of the item has it
const FLAG = "arcaneWard";
const MAX = "2 * @classes.wizard.levels + @abilities.int.mod";
const IMG = "icons/magic/defensive/shield-barrier-flaming-diamond-blue.webp";
const tokenOf = (t) => t?.document ?? t;
const say = (actor, html) => ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor }), content: `<p>${html}</p>` });
const asGM = (fn, data) => MidiQOL.socket().executeAsGM(fn, data).catch((err) => console.warn(`${MODULE_ID} | ${fn} failed`, err));

const isOurs = (item) => item?.system?.identifier === "arcane-ward" && !!item.system.activities?.get?.(RESTORE);
const wardItem = (actor) => actor?.items?.find?.(isOurs);
const wardEffect = (actor) => actor?.effects?.find?.((e) => e.flags?.[MODULE_ID]?.[FLAG] && !e.disabled);
const wardMax = (item) => Math.max(0, Number(item?.system?.uses?.max ?? 0));
// Hit Points promised to damage whose update hasn't come back yet, so two hits at once can't use the same ones.
const reserved = new Map(); // item uuid -> Hit Points
const wardHP = (item) => Math.max(0, wardMax(item) - Number(item.system.uses.spent ?? 0) - (reserved.get(item.uuid) ?? 0));

async function setHP(item, hp) {
  const spent = Math.clamp(wardMax(item) - hp, 0, wardMax(item));
  if (item.isOwner) return item.update({ "system.uses.spent": spent });
  return asGM("updateItems", { actorUuid: item.actor.uuid, updates: [{ _id: item.id, "system.uses.spent": spent }] });
}
async function drain(item, amount) {
  const left = wardHP(item) - amount;
  reserved.set(item.uuid, (reserved.get(item.uuid) ?? 0) + amount);
  try { await setHP(item, left); }
  finally {
    const rest = (reserved.get(item.uuid) ?? 0) - amount;
    if (rest > 0) reserved.set(item.uuid, rest); else reserved.delete(item.uuid);
  }
}

// ------------------------------------------------------------------ Creating and restoring it with Abjuration spells
const slotLevel = (actor, key) => Number(actor.system.spells?.[key]?.level ?? key.match(/\d+$/)?.[0] ?? 0);
// The level of the spell slot this casting spends, or 0.
function slotSpent(actor, updates) {
  for (const [path, value] of Object.entries(foundry.utils.flattenObject(updates?.actor ?? {}))) {
    const key = /^system\.spells\.(\w+)\.value$/.exec(path)?.[1];
    if (key && Number(value) < Number(actor.system.spells?.[key]?.value ?? 0)) return slotLevel(actor, key);
  }
  return 0;
}
const casts = new WeakMap(); // usage configuration -> what the ward does once the slot is spent
Hooks.on("dnd5e.activityConsumption", (activity, config, message, updates) => {
  try {
    const item = activity?.item, actor = item?.actor;
    const ward = wardItem(actor);
    if (!ward) return;
    const max = wardMax(ward), hp = wardHP(ward);
    let level = 0, to = hp, created = false;
    if (item.id === ward.id && activity.id === RESTORE) {
      const key = config.cgaWardSlot, slots = Number(actor.system.spells?.[key]?.value ?? 0);
      if (!key || slots <= 0) return false;
      level = slotLevel(actor, key);
      foundry.utils.mergeObject(updates.actor, { [`system.spells.${key}.value`]: slots - 1 });
      to = Math.min(max, hp + 2 * level);
    } else if (item.type === "spell" && item.system.school === "abj") {
      level = slotSpent(actor, updates);
      if (!level) return;
      created = !wardEffect(actor);
      to = created ? max : Math.min(max, hp + 2 * level);
    } else return;
    casts.set(config, { ward, created, gained: to - hp, to, max });
    if (created || to !== hp) updates.item.push({ _id: ward.id, "system.uses.spent": max - to });
  } catch (err) { console.warn(`${MODULE_ID} | Arcane Ward regain failed`, err); }
});
Hooks.on("dnd5e.postActivityConsumption", (activity, config) => {
  const done = casts.get(config);
  if (!done) return;
  casts.delete(config);
  const { ward, created, gained, to, max } = done;
  const actor = ward.actor;
  if (created) {
    actor.createEmbeddedDocuments("ActiveEffect", [{ name: "Arcane Ward", img: IMG, origin: ward.uuid, transfer: false,
      description: "<p>Damage you take goes to the ward first. It lasts until you finish a Long Rest; its Hit Points are the Arcane Ward feature's uses.</p>",
      flags: { [MODULE_ID]: { [FLAG]: true }, dae: { stackable: "noneName" } } }]).catch((err) => console.warn(`${MODULE_ID} | Arcane Ward effect failed`, err));
    say(actor, `<strong>Arcane Ward:</strong> ${actor.name} creates a ward with ${max} Hit Points.`);
  } else if (gained > 0) say(actor, `<strong>Arcane Ward:</strong> the ward regains ${gained} Hit Points (${to}/${max}).`);
});

// Restore Ward: which slot?
Hooks.on("dnd5e.preUseActivity", (activity, config, dialog) => {
  const item = activity?.item;
  if (activity?.id !== RESTORE || !isOurs(item)) return;
  const actor = item.actor;
  if (config.cgaWardSlot) { if (dialog) dialog.configure = false; return; }
  if (!wardEffect(actor)) {
    ui.notifications.warn(`${actor.name} has no Arcane Ward yet: cast an Abjuration spell with a spell slot to create it.`);
    return false;
  }
  const hp = wardHP(item), max = wardMax(item);
  if (hp >= max) { ui.notifications.info(`${actor.name}'s Arcane Ward already has all its Hit Points (${max}).`); return false; }
  const slots = Object.entries(actor.system.spells ?? {}).filter(([key, s]) => Number(s?.value) > 0 && slotLevel(actor, key) > 0)
    .map(([key, s]) => ({ key, value: Number(s.value), level: slotLevel(actor, key) })).sort((a, b) => a.level - b.level);
  if (!slots.length) { ui.notifications.warn(`${actor.name} has no spell slots left to restore the Arcane Ward.`); return false; }
  askChoiceHere(`Restore Ward: ${actor.name}`, `<p>The ward has ${hp} of ${max} Hit Points. Which spell slot do you expend?</p>`,
    [...slots.map((s, i) => ({ action: s.key, default: i === 0,
      label: `${s.key === "pact" ? "Pact slot, level" : "Level"} ${s.level} (${s.value} left): +${Math.min(2 * s.level, max - hp)} HP` })),
    { action: "none", label: "Cancel" }], 60).then((key) => {
    if (key && key !== "none") return MidiQOL.completeActivityUse(item.system.activities.get(RESTORE), { cgaWardSlot: key }, { configure: false }, {});
  }).catch((err) => console.warn(`${MODULE_ID} | Restore Ward failed`, err));
  return false;
});

// ------------------------------------------------------------------ Damage
let nextId = 0;
const paid = new Map(); // mark id -> Hit Points the ward has paid for that damage (0 once it's undone)
// A note on the damage of what a ward paid for it. midi-qol keeps options.midi with its damage card, for Undo.
function mark(options, key, ward, cut, left) {
  const id = `${game.user.id}.${Date.now()}.${nextId++}`;
  paid.set(id, cut);
  (options.midi ??= {})[key] = { id, cut, left, ward: ward.uuid };
}
const paidFor = (note) => (note ? paid.get(note.id) ?? note.cut : 0);

function sees(from, to) {
  try { return from.object && to.object ? MidiQOL.canSee(from.object, to.object) !== false : true; } catch (err) { return true; }
}

BEFORE_DROP.push(async (token, ditem, workflow) => {
  const actor = token.actor, tokenDoc = tokenOf(token), scene = tokenDoc.parent;
  // Spell Resistance (Abjurer 14): Resistance to the damage of spells. It doesn't add to a Resistance already counted.
  if (workflow?.item?.type === "spell" && hasFeat(actor, "spell-resistance")) {
    const tr = actor.system.traits ?? {};
    for (const d of (ditem.calculatedDamages ?? ditem.damageDetail) ?? []) {
      if (["healing", "temphp"].includes(d.type) || (d.value ?? 0) <= 0 || tr.dr?.value?.has?.(d.type)) continue;
      reduceDamage(ditem, d.value - Math.floor(d.value / 2), [d.type]);
    }
  }
  // Your own ward
  const own = wardEffect(actor) && wardItem(actor);
  if (own && wardHP(own) > 0 && damageLeft(ditem) > 0) {
    const cut = reduceDamage(ditem, Math.min(wardHP(own), damageLeft(ditem)));
    if (cut > 0) {
      const left = wardHP(own) - cut;
      mark(ditem.options ??= {}, "cgaWard", own, cut, damageLeft(ditem));
      ditem.details?.push?.(`Arcane Ward: -${cut}`);
      await drain(own, cut);
      say(actor, `<strong>Arcane Ward:</strong> the ward absorbs ${cut} damage (${left}/${wardMax(own)} left)${damageLeft(ditem) > 0 ? ` and ${actor.name} takes the remaining ${damageLeft(ditem)}` : ""}.`);
    }
  }
  // Projected Ward: an Abjurer within 30 ft uses a Reaction
  for (const w of scene?.tokens ?? []) {
    if (damageLeft(ditem) <= 0) break;
    const mage = w.actor;
    if (!mage || w === tokenDoc || w.disposition !== tokenDoc.disposition || !hasFeat(mage, "projected-ward")) continue;
    const ward = wardEffect(mage) && wardItem(mage);
    if (!ward || wardHP(ward) <= 0 || edgeDistance(w, tokenDoc, scene) > 30) continue;
    if (MidiQOL.hasUsedReaction?.(mage) || isIncapacitated(mage) || Number(mage.system.attributes.hp?.value ?? 0) <= 0) continue;
    if (!sees(w, tokenDoc)) continue;
    if (!(await askOwner(mage, `Projected Ward: ${w.name}`, `<p>${tokenDoc.name} takes ${damageLeft(ditem)} damage. Use your Reaction to have your Arcane Ward (${wardHP(ward)} HP) absorb it?</p>`))) continue;
    const cut = reduceDamage(ditem, Math.min(wardHP(ward), damageLeft(ditem)));
    if (cut <= 0) continue;
    const left = wardHP(ward) - cut;
    mark(ditem.options ??= {}, "cgaProjected", ward, cut, damageLeft(ditem));
    ditem.details?.push?.(`Projected Ward: -${cut}`);
    await MidiQOL.setReactionUsed?.(mage);
    await drain(ward, cut);
    say(mage, `<strong>Projected Ward:</strong> ${w.name}'s Arcane Ward absorbs ${cut} damage for ${tokenDoc.name} (${left}/${wardMax(ward)} left)${damageLeft(ditem) > 0 ? `; ${tokenDoc.name} takes the remaining ${damageLeft(ditem)}` : ""}.`);
  }
});

// Damage that doesn't come from an attack or spell being resolved (the chat card's Apply buttons, damage typed on the
// token, falls and other effects) and midi-qol's Undo, which gives the ward its Hit Points back.
Hooks.on("dnd5e.preApplyDamage", (actor, amount, updates, options) => {
  try {
    const lent = options?.midi?.cgaProjected, note = options?.midi?.cgaWard;
    if (options?.midiUndo) {
      for (const n of [lent, note]) {
        const back = paidFor(n), ward = back > 0 ? fromUuidSync(n.ward) : null;
        if (!ward || !wardEffect(ward.actor)) continue;
        paid.set(n.id, 0);
        setHP(ward, wardHP(ward) + back);
      }
      return;
    }
    if (lent && !paidFor(lent)) { // applied again after an Undo: the Abjurer's ward pays again
      const ward = fromUuidSync(lent.ward), cut = ward ? Math.min(wardHP(ward), lent.cut) : 0;
      if (cut > 0) { paid.set(lent.id, cut); drain(ward, cut); }
    }
    const ward = wardItem(actor);
    if (!ward || !wardEffect(actor) || options?.isDelta === false) return; // isDelta false: HP set to a number
    let total = Math.max(0, amount), cut;
    if (paidFor(note)) { // the ward has already paid for this damage
      if (total !== note.left + note.cut) return;
      cut = note.cut;    // but this is the full damage again: take the ward's part off
    } else {
      if (note && total === note.left) total += note.cut; // applied again after an Undo, without the ward's part
      if (total <= 0) return;
      cut = Math.min(wardHP(ward), Math.floor(total));
      if (cut > 0) {
        const left = wardHP(ward) - cut;
        if (note) paid.set(note.id, cut);
        else if (options) mark(options, "cgaWard", ward, cut, total - cut);
        drain(ward, cut);
        say(actor, `<strong>Arcane Ward:</strong> the ward absorbs ${cut} damage (${left}/${wardMax(ward)} left)${total > cut ? ` and ${actor.name} takes the remaining ${total - cut}` : ""}.`);
      } else if (total === amount) return;
    }
    const hp = actor.system.attributes.hp, rest = total - cut;
    const temp = Number(hp.temp ?? 0), fromTemp = Math.min(temp, rest);
    if (!(updates["system.attributes.hp.temp"] > temp)) updates["system.attributes.hp.temp"] = temp - fromTemp;
    updates["system.attributes.hp.value"] = Math.max(0, hp.value - (rest - fromTemp));
    if (rest <= 0) delete updates["system.attributes.death.failure"];
  } catch (err) { console.warn(`${MODULE_ID} | Arcane Ward damage failed`, err); }
});

// ------------------------------------------------------------------ The ward ends
Hooks.on("dnd5e.restCompleted", async (actor, result, config) => {
  try {
    if (!(result?.longRest ?? config?.type === "long")) return;
    const effect = wardEffect(actor);
    if (effect) await effect.delete(); // deleteActiveEffect empties the ward
  } catch (err) { console.warn(`${MODULE_ID} | Arcane Ward rest failed`, err); }
});
Hooks.on("deleteActiveEffect", (effect, options, userId) => {
  if (userId !== game.user.id || !effect.flags?.[MODULE_ID]?.[FLAG]) return;
  const ward = wardItem(effect.parent);
  if (ward) setHP(ward, 0);
});

// Mass Apply keeps an item's old uses, and the old version's effect ran midi-qol's macro: put both right.
const busy = new Set();
async function tidy(item) {
  const actor = item?.actor;
  if (!game.users.activeGM?.isSelf || !actor || !isOurs(item) || busy.has(item.uuid)) return;
  busy.add(item.uuid);
  try {
    const old = actor.effects.filter((e) => (e.system?.changes ?? e.changes ?? []).some((c) => c.key === "macro.itemMacro")
      && (e.name === "Arcane Ward" || e.origin === item.uuid)).map((e) => e.id);
    if (old.length) await actor.deleteEmbeddedDocuments("ActiveEffect", old);
    if (item._source.system.uses?.max !== MAX || item._source.system.uses?.recovery?.length)
      await item.update({ "system.uses.max": MAX, "system.uses.recovery": [] });
    if (!wardEffect(actor) && wardHP(item) > 0) await setHP(item, 0); // no ward yet: the sheet shows 0
  } catch (err) { console.warn(`${MODULE_ID} | Arcane Ward setup failed`, err); }
  finally { busy.delete(item.uuid); }
}
Hooks.on("createItem", (item) => tidy(item));
Hooks.on("updateItem", (item, changes) => { if (changes.system?.activities || changes.flags?.cat) tidy(item); }); // Mass Apply
Hooks.once("ready", () => { for (const actor of game.actors) { const item = wardItem(actor); if (item) tidy(item); } });
