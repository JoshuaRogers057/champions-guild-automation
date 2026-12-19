// Champions Guild Automation - the Nick weapon mastery (2024).
// Light: "When you take the Attack action on your turn and attack with a Light weapon, you can make one extra attack as a
// Bonus Action later on the same turn with a different Light weapon, and you don't add your ability modifier to the extra
// attack's damage unless that modifier is negative." Nick: "When you make the extra attack of the Light property, you can
// make it as part of the Attack action instead of as a Bonus Action. You can make this extra attack only once per turn."
//  - After an attack of the Attack action (hit or miss) with a Light weapon whose Nick mastery you have, on your turn,
//    you're asked whether to make the extra attack now with another Light weapon you have equipped (you pick which when
//    there are several). Yes makes it against the same target, without your ability modifier to damage (dnd5e's off-hand
//    attack) unless it's negative or you have the Two-Weapon Fighting style. Your Bonus Action stays free.
//  - Once per turn. Declining isn't asked again that turn.
import { MODULE_ID, askChoice, turnKey } from "./main.js";

const asked = new Map(); // actor uuid -> turn key (used or declined)
const esc = (s) => foundry.utils.escapeHTML(String(s ?? ""));
const light = (item) => item?.type === "weapon" && !!item.system?.properties?.has?.("lgt");
const hasNick = (actor, item) => item?.system?.mastery === "nick" && (actor?.type !== "character"
  || !!actor.system?.traits?.weaponProf?.mastery?.value?.has?.(item.system?.type?.baseItem));
const twoWeaponFighting = (actor) => actor?.items?.some((i) => i.system?.identifier === "two-weapon-fighting" || /^(fighting style: )?two-weapon fighting$/i.test(i.name ?? ""));
const myTurn = (actor) => !game.combat?.started || game.combat.combatant?.actor?.uuid === actor.uuid || game.combat.combatant?.actorId === actor.id;

Hooks.on("midi-qol.RollComplete", async (workflow) => {
  try {
    const actor = workflow?.actor, item = workflow?.item, act = workflow?.activity;
    if (!actor || act?.type !== "attack" || !light(item) || !hasNick(actor, item) || workflow.cgaNick) return;
    if (act.activation?.type !== "action" || String(workflow.attackMode ?? workflow.attackRoll?.options?.attackMode ?? "").endsWith("offhand")) return;
    if (!myTurn(actor) || asked.get(actor.uuid) === turnKey() || !actor.isOwner) return;
    // only the client that made the attack asks (a GM rolling for a player's character is that client)
    if (workflow.userId && workflow.userId !== game.user.id) return;
    const others = actor.items.filter((i) => light(i) && i.id !== item.id && i.system.equipped && i.system.activities?.some((a) => a.type === "attack"));
    if (!others.length) return;
    const targets = Array.from(workflow.targets ?? []);
    const against = targets.length ? ` against <strong>${esc(targets.map((t) => t.name ?? t.document?.name).join(", "))}</strong>` : "";
    const pick = await askChoice(actor, `Nick: ${actor.name}`,
      `<p>Nick: make your Light extra attack now${against}, as part of the Attack action (your Bonus Action stays free)? Once per turn.</p>`,
      [...others.map((w, i) => ({ action: w.id, label: `Attack with ${w.name}`, default: i === 0 })), { action: "no", label: "Not now" }], 60);
    asked.set(actor.uuid, turnKey());
    const weapon = others.find((w) => w.id === pick);
    if (!weapon) return;
    const attack = weapon.system.activities.find((a) => a.type === "attack");
    const attackMode = twoWeaponFighting(actor) ? "oneHanded" : "offhand";
    await MidiQOL.completeActivityUse(attack, { attackMode, cgaNick: true,
      midiOptions: { targetUuids: targets.map((t) => (t.document ?? t).uuid), workflowOptions: { targetConfirmation: "none", attackMode } } }, { configure: false }, {});
  } catch (err) { console.warn(`${MODULE_ID} | Nick failed`, err); }
});
