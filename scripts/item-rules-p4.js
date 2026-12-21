// Champions Guild Automation - magic item fixes (2024 Dungeon Master's Guide).
// Like item-rules.js these find the item on the character by identifier or name.
//  - Thunderous Greatclub: Strength 20 while ATTUNED (held or not), never just because it's equipped. dnd5e's own
//    "Thunderous Strength" effect needs the club equipped and attuned (or only equipped, on a copy that lost its
//    attunement), so it's switched off and the module gives the Strength instead.
//  - Staff of Fire / Staff of Healing: the spells only while the staff is held (equipped) and attuned; Cure Wounds from
//    the Staff of Healing always asks for the level (1-4, a charge per level); expending the last charge rolls a d20
//    and on a 1 the staff is gone.
//  - Animated Shield: Animate Shield / End Animation (Bonus Actions). While animated (1 minute) the shield keeps its AC
//    but leaves the hands free, so midi-qol's "no Two-Handed or off-hand attacks with a shield" rule lets them through.
//    It ends early if the wielder is Incapacitated or dies, or stops holding (equipped) or attuning to the shield.
//  - Driftglobe: Light and Daylight replace each other (one globe), and Put Out the Light ends either.
import { MODULE_ID, isIncapacitated } from "./main.js";
import { isMagicItem, attuned, say, chg, PASSIVES, ITEM_TOGGLES } from "./item-rules.js";

// ------------------------------------------------------------------ Thunderous Greatclub
const greatclubAttuned = (a) => a.items.some((i) => i.type === "weapon" && isMagicItem(i, "thunderous-greatclub") && i.system.attuned === true);
PASSIVES.push(
  { key: "thunderous-greatclub", active: greatclubAttuned,
    effect: { name: "Thunderous Greatclub (Strength 20)", img: "icons/weapons/clubs/club-banded-brown.webp",
      changes: [chg("system.abilities.str.value", "20", "upgrade")] } }
);
ITEM_TOGGLES.push({ ident: "thunderous-greatclub", keys: ["system.abilities.str.value"], off: () => true });

// ------------------------------------------------------------------ Driftglobe
Hooks.on("dnd5e.postUseActivity", (activity) => {
  if (!["cgaDriftLight000", "cgaDriftDaylight", "cgaDriftOff00000"].includes(activity?.id) || !activity.actor) return;
  const lit = activity.actor.effects.filter((e) => e.flags?.[MODULE_ID]?.driftglobe).map((e) => e.id);
  if (lit.length) activity.actor.deleteEmbeddedDocuments("ActiveEffect", lit).catch(() => {});
});

// ------------------------------------------------------------------ Staffs that cast spells from charges
// What happens to the staff when the last charge is spent and the d20 comes up 1.
const LAST_CHARGE = {
  "staff-of-healing": "vanishes in a flash of light, lost forever",
  "staff-of-fire": "crumbles into cinders and is destroyed",
  "staff-of-birdcalls": "explodes in a harmless cloud of bird feathers and is lost forever",
  "staff-of-flowers": "turns into flower petals and is lost forever"
};
async function lastCharge(actor, staff, key) {
  if (!staff?.system.uses?.max || Number(staff.system.uses.value ?? 0) > 0) return;
  const roll = await new Roll("1d20").evaluate();
  await roll.toMessage({ speaker: ChatMessage.getSpeaker({ actor }), flavor: `${staff.name}: the last charge is spent (on a 1 the staff ${LAST_CHARGE[key]})` });
  if (roll.total !== 1) return;
  await actor.deleteEmbeddedDocuments("Item", [staff.id]);
  say(actor, `<strong>${staff.name}</strong> ${LAST_CHARGE[key]}.`);
}
// The Staff of Birdcalls and the Staff of Flowers spend their charge on their own button.
Hooks.on("dnd5e.postUseActivity", (activity, usageConfig, results) => {
  if (activity?.id !== "cgaStaffCharge00" || !results?.updates?.item?.length) return;
  const { actor, item } = activity;
  const key = Object.keys(LAST_CHARGE).find((k) => isMagicItem(item, k));
  if (key) lastCharge(actor, actor.items.get(item.id), key).catch((err) => console.warn(`${MODULE_ID} | staff last charge failed`, err));
});
// The staff (and its cast activity) behind a spell the character cast from it. The spell is dnd5e's cached copy on
// the character, linked to the staff's cast activity.
function staffOf(activity) {
  const spell = activity?.item;
  if (spell?.type !== "spell" || !spell.flags?.dnd5e?.cachedFor) return null;
  const cast = spell.system.linkedActivity;
  const staff = cast?.item;
  const key = staff && Object.keys(LAST_CHARGE).find((k) => isMagicItem(staff, k));
  return key ? { staff, cast, key } : null;
}
// The spell's casting (not a later follow-up such as Wall of Fire's burn, which spends nothing).
const isCasting = (activity) => activity.consumption?.spellSlot !== false && !activity.midiProperties?.automationOnly;

Hooks.on("dnd5e.preUseActivity", (activity, usageConfig, dialogConfig) => {
  try {
    const src = staffOf(activity);
    if (!src || !isCasting(activity)) return;
    const { staff, cast } = src;
    if (staff.system.equipped === false || !attuned(staff)) {
      ui.notifications.warn(`${staff.name}: you must be holding the staff (equipped) and attuned to it to cast its spells.`);
      return false;
    }
    // Cure Wounds (1 charge per level, up to level 4): always show the dialog so the level can be picked.
    if (cast.consumption?.scaling?.allowed && dialogConfig) dialogConfig.configure = true;
  } catch (err) { console.warn(`${MODULE_ID} | staff spell check failed`, err); }
});

Hooks.on("dnd5e.postUseActivity", async (activity, usageConfig, results) => {
  try {
    const src = staffOf(activity);
    // Only a casting that spent the staff's charges (results.updates lists the staff's own update).
    if (!src || !isCasting(activity) || !results?.updates?.item?.some?.((u) => u._id === src.staff.id)) return;
    const actor = src.staff.actor;
    await lastCharge(actor, actor?.items.get(src.staff.id), src.key);
  } catch (err) { console.warn(`${MODULE_ID} | staff last charge failed`, err); }
});

// ------------------------------------------------------------------ Animated Shield
const ANIMATED = "animatedShield"; // effect flag: the shield's item id
const animatedEffect = (actor) => actor?.effects?.find((e) => e.getFlag?.(MODULE_ID, ANIMATED));
const isAnimatedShield = (item) => item?.type === "equipment" && item.system.type?.value === "shield" && isMagicItem(item, "animated-shield");
// The animated shield is the one giving the AC right now, and it's still animate.
function handsFree(actor) {
  const effect = animatedEffect(actor);
  const shield = actor?.system?.attributes?.ac?.equippedShield;
  return !!effect && isAnimatedShield(shield) && effect.getFlag(MODULE_ID, ANIMATED) === shield.id;
}
async function endAnimation(actor, why) {
  const effect = animatedEffect(actor);
  if (!effect) return;
  const shield = actor.items.get(effect.getFlag(MODULE_ID, ANIMATED));
  try { await effect.delete(); }
  catch (err) { await MidiQOL.socket().executeAsGM("removeEffects", { actorUuid: actor.uuid, effects: [effect.id] }).catch(() => {}); }
  say(actor, `<strong>${shield?.name ?? "Animated Shield"}</strong> stops hovering${why ? ` (${why})` : ""} and falls to the ground, or into a free hand.`);
}

Hooks.on("dnd5e.preUseActivity", (activity) => {
  try {
    const shield = activity?.item;
    if (!isAnimatedShield(shield) || activity.name !== "Animate Shield") return;
    const actor = shield.actor;
    if (shield.system.equipped === false || !attuned(shield)) {
      ui.notifications.warn(`${shield.name}: you must be holding the shield (equipped) and attuned to it to animate it.`);
      return false;
    }
    if (isIncapacitated(actor)) { ui.notifications.warn(`${actor.name} is Incapacitated.`); return false; }
    if (animatedEffect(actor)) { ui.notifications.info(`${shield.name} is already animated.`); return false; }
  } catch (err) { console.warn(`${MODULE_ID} | Animated Shield check failed`, err); }
});

Hooks.on("dnd5e.postUseActivity", async (activity) => {
  try {
    const shield = activity?.item;
    if (!isAnimatedShield(shield)) return;
    const actor = shield.actor;
    if (activity.name === "End Animation") return endAnimation(actor);
    if (activity.name !== "Animate Shield" || animatedEffect(actor)) return;
    const combat = game.combat;
    await actor.createEmbeddedDocuments("ActiveEffect", [{
      name: "Animated Shield", img: shield.img, origin: shield.uuid, transfer: false,
      description: `${shield.name} hovers in your space and protects you as if you were wielding it, leaving your hands free.`,
      duration: { seconds: 60, rounds: combat ? 10 : undefined, startTime: game.time.worldTime, startRound: combat?.round, startTurn: combat?.turn, combat: combat?.id },
      flags: { [MODULE_ID]: { [ANIMATED]: shield.id } }
    }]);
    say(actor, `<strong>${shield.name}</strong> leaps into the air and hovers to protect ${actor.name}, leaving their hands free (1 minute).`);
  } catch (err) { console.warn(`${MODULE_ID} | Animated Shield failed`, err); }
});

// midi-qol refuses a Two-Handed or off-hand attack while ac.shield > 0. With the shield animated, that check sees 0 (the
// AC total is already worked out and stays the same); the real value comes back once the attack is rolled.
const restoring = new Map(); // actor uuid -> hook id
function freeHands(actor, mode) {
  if (!["twoHanded", "offhand"].includes(mode) || !handsFree(actor)) return;
  const ac = actor.system.attributes.ac;
  if (!(ac.shield > 0)) return;
  const value = ac.shield;
  ac.shield = 0;
  if (restoring.has(actor.uuid)) return;
  const done = () => { Hooks.off("dnd5e.rollAttack", id); restoring.delete(actor.uuid); if (ac.shield === 0) ac.shield = value; };
  const id = Hooks.on("dnd5e.rollAttack", (rolls, { subject } = {}) => { if (subject?.actor === actor) done(); });
  restoring.set(actor.uuid, id);
  setTimeout(() => restoring.get(actor.uuid) === id && done(), 5 * 60 * 1000);
}
Hooks.on("dnd5e.preRollAttack", (config) => {
  try { freeHands(config?.subject?.actor, config?.attackMode); } catch (err) { console.warn(`${MODULE_ID} | Animated Shield hands failed`, err); }
});
Hooks.on("dnd5e.postAttackRollConfiguration", (rolls, config) => {
  try { freeHands(config?.subject?.actor, rolls?.[0]?.options?.attackMode); } catch (err) { console.warn(`${MODULE_ID} | Animated Shield hands failed`, err); }
});

// It ends when the wielder is Incapacitated or dies, or lets go of the shield (unequips it, ends the attunement).
function checkAnimated(actor, userId) {
  if (userId !== game.user.id || !actor) return;
  const effect = animatedEffect(actor);
  if (!effect) return;
  const shield = actor.items.get(effect.getFlag(MODULE_ID, ANIMATED));
  if (!shield) return endAnimation(actor, "the shield is gone");
  if (shield.system.equipped === false) return endAnimation(actor, "no longer held");
  if (!attuned(shield)) return endAnimation(actor, "attunement ended");
  if (actor.statuses?.has("dead") || isIncapacitated(actor)) return endAnimation(actor, `${actor.name} is ${actor.statuses?.has("dead") ? "dead" : "Incapacitated"}`);
}
const later = (actor, userId) => setTimeout(() => checkAnimated(actor, userId), 50);
Hooks.on("createActiveEffect", (effect, options, userId) => later(effect.parent, userId));
Hooks.on("updateActiveEffect", (effect, changes, options, userId) => later(effect.parent, userId));
Hooks.on("updateItem", (item, changes, options, userId) => later(item.parent, userId));
Hooks.on("deleteItem", (item, options, userId) => later(item.parent, userId));
Hooks.on("updateActor", (actor, changes, options, userId) => later(actor, userId));
