// Champions Guild Automation - class feature rules that don't fit on an item (2024 Player's Handbook).
// They run from module hooks, so they work as soon as the module updates (the feature items still need Mass Apply).
//  - Auras: Aura of Protection (+CHA to saves for you and allies in 10 ft / 30 ft at 18; one paladin aura per creature),
//    added as the save is rolled. The other auras are effects on the creatures in range (aura-sync.js).
//  - Damage-reduction Reactions offered to the owner: Deflect Attacks (Monk, with Redirect), Parry (Battle Master),
//    Protective Field (Psi Warrior).
//  - Attack-roll Reactions before hits are checked: Precision Attack (Battle Master), Cutting Words (College of Lore).
//  - Dark One's Blessing (Fiend warlock temp HP when an enemy drops to 0 near you or by you).
//  - Portent: two (three at 14) d20s rolled on every Long Rest.
//  - Rage upkeep: a Rage that wasn't extended this turn (attack, forced save or the Bonus Action) ends at the end of the
//    Barbarian's turn (not from level 15, Persistent Rage).
//  - Martial Arts: Monk weapons and the Unarmed Strike get Finesse, the Martial Arts die and the better of STR/DEX
//    (Grapple/Shove DC too), as an enchantment on each weapon that switches off in armor or with a Shield.
import { MODULE_ID, reduceDamage, hasFeat, askOwner, edgeDistance, isIncapacitated, turnKey, automated } from "./main.js";
import { registerAuras, scheduleActorAuras } from "./aura-sync.js";

export const classLevel = (actor, cls) => Number(actor?.classes?.[cls]?.system?.levels ?? 0);
export const featItem = (actor, identifier) => actor?.items?.find((i) => i.system?.identifier === identifier);
const isGM = () => game.users.activeGM?.isSelf;
const tokenOf = (t) => t?.document ?? t;
const say = (actor, html) => ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor }), content: `<p>${html}</p>` });
const usesLeft = (item) => Number(item?.system?.uses?.value ?? 0);
async function spendUse(item, n = 1) {
  if (!item) return;
  try { await item.update({ "system.uses.spent": Number(item.system.uses.spent ?? 0) + n }); }
  catch (err) { await MidiQOL.socket().executeAsGM("updateItems", { actorUuid: item.actor.uuid, updates: [{ _id: item.id, "system.uses.spent": Number(item.system.uses.spent ?? 0) + n }] }).catch(() => {}); }
}
const reactionFree = (actor) => !MidiQOL.hasUsedReaction?.(actor);
const useReaction = (actor) => MidiQOL.setReactionUsed?.(actor);
export const superiorityDie = (actor) => { const l = classLevel(actor, "fighter"); return l >= 18 ? 12 : l >= 10 ? 10 : 8; };
// Psionic Energy Dice: the Psi Warrior's follow the Fighter level, the Soulknife's the Rogue level (cls).
export const psionicDie = (actor, cls) => { const l = cls ? classLevel(actor, cls) : Math.max(classLevel(actor, "fighter"), classLevel(actor, "rogue")); return l >= 17 ? 12 : l >= 11 ? 10 : l >= 5 ? 8 : 6; };
// "Psionic Power" (psionic-power) is the level-3 feature of two subclasses, each with its own dice: the Psi Warrior
// (Fighter) and the Soulknife (Rogue). A power uses only its own subclass's dice, so find the item that subclass granted.
const PSI_CLASS = { "psi-warrior": "fighter", soulknife: "rogue" };
const grantingSubclass = (item) => {
  const root = item.system?.advancementRootItem ?? item.actor?.items.get(String(item.flags?.dnd5e?.advancementOrigin ?? "").split(".")[0]);
  return root?.type === "subclass" ? root.identifier : null;
};
export function psionicItem(actor, sub) {
  const cls = PSI_CLASS[sub];
  if (!cls || !actor?.items || classLevel(actor, cls) < 3) return null;
  const all = actor.items.filter((i) => i.system?.identifier === "psionic-power");
  const own = all.find((i) => grantingSubclass(i) === sub);
  if (own) return own;
  // Not linked to a subclass (added by hand): only if the character doesn't have the other psionic subclass instead.
  const subs = actor.items.filter((i) => i.type === "subclass").map((i) => i.identifier);
  const other = Object.keys(PSI_CLASS).find((s) => s !== sub);
  if (subs.includes(other) && !subs.includes(sub)) return null;
  return all.find((i) => !PSI_CLASS[grantingSubclass(i)]) ?? null;
}
export const martialArtsDie = (actor) => { const l = classLevel(actor, "monk"); return l >= 17 ? 12 : l >= 11 ? 10 : l >= 5 ? 8 : 6; };
export const bardicDie = (actor) => { const l = classLevel(actor, "bard"); return l >= 15 ? 12 : l >= 10 ? 10 : l >= 5 ? 8 : 6; };

// ------------------------------------------------------------------ Aura of Protection
// Worked out when a saving throw is rolled, not kept as an effect on everyone near the Paladin: adding and removing
// those as tokens moved is what made the game stutter. The bonus shows in the roll, labelled.
const paladinRange = (a) => (classLevel(a, "paladin") >= 18 ? 30 : 10);
const auraUp = (a) => !isIncapacitated(a) && Number(a.system.attributes?.hp?.value ?? 0) > 0;
const protection = (a) => (hasFeat(a, "aura-of-protection") && auraUp(a) ? Math.max(1, Number(a.system.abilities?.cha?.mod ?? 0)) : 0);
// The creature's tokens on the scene being viewed, else on the active scene.
function savingTokens(actor) {
  if (actor.isToken) return actor.token?.parent ? [actor.token] : [];
  for (const scene of [canvas.scene, game.scenes.active]) {
    const own = scene?.tokens.filter((t) => t.actor === actor) ?? [];
    if (own.length) return own;
  }
  return [];
}
/** The Aura of Protection bonus to this creature's saves right now: its own aura or an ally's in range, the best one. */
export function protectionBonus(actor) {
  let best = protection(actor);
  for (const me of savingTokens(actor)) for (const src of me.parent.tokens) {
    if (src === me || !src.actor || src.disposition !== me.disposition) continue;
    const v = protection(src.actor);
    if (v > best && edgeDistance(src, me, me.parent) <= paladinRange(src.actor)) best = v;
  }
  return best;
}
const oldProtection = (e) => e.flags?.[MODULE_ID]?.aura?.key === "paladin-aura"; // the effect used up to 0.60.2
// Death and Concentration saves come through here too. This must be the plain hook, registered as the module loads: it
// runs before midi-qol's own handler, which empties the roll for an automatic success or failure.
Hooks.on("dnd5e.preRollSavingThrow", (config) => {
  try {
    const actor = config?.subject;
    if (!(actor instanceof Actor) || !config.rolls?.length || actor.effects.some((e) => oldProtection(e) && e.active)) return;
    const bonus = protectionBonus(actor);
    if (!bonus) return;
    for (const r of config.rolls) if (!r.options?.midiAutoResult) r.parts = [...(r.parts ?? []), `${bonus}[Aura of Protection]`];
  } catch (err) { console.warn(`${MODULE_ID} | Aura of Protection failed`, err); }
});
// Effects left by an older version, on characters with no token on the scene (the aura scan clears the others).
Hooks.once("ready", async () => {
  if (!isGM()) return;
  for (const a of game.actors) {
    const ids = a.effects.filter(oldProtection).map((e) => e.id);
    if (ids.length) await a.deleteEmbeddedDocuments("ActiveEffect", ids, { animate: false }).catch(() => {});
  }
});

// ------------------------------------------------------------------ Auras that are effects on the creatures in range
const AURAS = [
  { feature: "aura-of-courage", key: "paladin-courage", range: paladinRange, value: () => 1,
    effect: () => ({ name: "Aura of Courage", img: "icons/magic/holy/prayer-hands-glowing-yellow.webp", changes: [chg("system.traits.ci.value", "frightened", "add")] }) },
  { feature: "aura-of-devotion", key: "paladin-devotion", range: paladinRange, value: () => 1,
    effect: () => ({ name: "Aura of Devotion", img: "icons/magic/holy/saint-glass-portrait-halo.webp", changes: [chg("system.traits.ci.value", "charmed", "add")] }) },
  { feature: "aura-of-warding", key: "paladin-warding", range: paladinRange, value: () => 1,
    effect: () => ({ name: "Aura of Warding", img: "icons/magic/defensive/shield-barrier-glowing-triangle-green.webp",
      changes: ["necrotic", "psychic", "radiant"].map((t) => chg("system.traits.dr.value", t, "add")) }) },
  // Aura of Alacrity: allies in the aura move 10 ft faster (your own +10 ft is on the feature).
  { feature: "aura-of-alacrity", key: "paladin-alacrity", self: false, range: (a) => (classLevel(a, "paladin") >= 18 ? 10 : 5), value: () => 1,
    effect: () => ({ name: "Aura of Alacrity (+10 ft)", img: "icons/skills/movement/feet-winged-boots-glowing-yellow.webp", changes: [chg("system.attributes.movement.walk", "10", "add")] }) },
  // Rage of the Wilds (Wolf): enemies within 5 ft of the raging barbarian grant Advantage to the barbarian's allies.
  { feature: "rage-of-the-wilds", key: "wilds-wolf", targets: "enemies", range: () => 5, value: () => 1,
    active: (a) => rageEffect(a)?.getFlag("world", "cgaWilds") === "wolf",
    effect: (a, v, src) => ({ name: "Rage of the Wilds: Wolf's Prey", img: "icons/creatures/mammals/wolf-howl-moon-gray.webp",
      changes: [chg("flags.midi-qol.grants.advantage.attack.all", `workflow?.token?.document?.disposition === ${src.disposition} && workflow?.actor?.uuid !== "${a.uuid}"`)] }) },
  // Power of the Wilds (Lion): enemies within 5 ft of the raging barbarian have Disadvantage attacking anyone else.
  { feature: "power-of-the-wilds", key: "wilds-lion", targets: "enemies", range: () => 5, value: () => 1,
    active: (a) => rageEffect(a)?.getFlag("world", "cgaPower") === "lion",
    effect: (a) => ({ name: "Power of the Wilds: Lion's Roar", img: "icons/creatures/abilities/lion-roar-yellow.webp",
      changes: [chg("flags.midi-qol.disadvantage.attack.all", `targetActorUuid !== "${a.uuid}"`)] }) },
  // Corona of Light (Light 17) and Elder Champion (Ancients 20): enemies in range have Disadvantage on saves against you.
  { feature: "corona-of-light", key: "corona", targets: "enemies", range: () => 60, value: () => 1,
    active: (a) => a.effects.some((e) => e.flags?.world?.cgaAuraSource === "corona" && !e.disabled),
    effect: (a) => ({ name: "Corona of Light", img: "icons/magic/light/explosion-star-glow-yellow.webp",
      changes: [chg("flags.midi-qol.disadvantage.save.all", `workflow?.actor?.uuid === "${a.uuid}"`)] }) },
  { feature: "elder-champion", key: "elder", targets: "enemies", range: () => 10, value: () => 1,
    active: (a) => a.effects.some((e) => e.flags?.world?.cgaAuraSource === "elder" && !e.disabled),
    effect: (a) => ({ name: "Elder Champion", img: "icons/magic/nature/tree-spirit-black.webp",
      changes: [chg("flags.midi-qol.disadvantage.save.all", `workflow?.actor?.uuid === "${a.uuid}"`)] }) }
];
function chg(key, value, type = "override") { return { key, value, type, priority: 20, phase: "initial" }; }
registerAuras((scene, tokens) => {
  const best = new Map(); // creature -> aura key -> the strongest source
  for (const src of tokens) {
    const feats = new Set(src.actor.items.map((i) => i.system?.identifier));
    for (const aura of AURAS) {
      if (!feats.has(aura.feature) || !auraUp(src.actor) || (aura.active && !aura.active(src.actor))) continue;
      const v = aura.value(src.actor), range = aura.range(src.actor);
      for (const t of tokens) {
        if (t === src && (aura.self === false || aura.targets === "enemies")) continue;
        const sideOk = aura.targets === "enemies" ? t.disposition !== src.disposition && t.disposition !== 0 : t.disposition === src.disposition;
        if (t !== src && (!sideOk || edgeDistance(src, t, scene) > range)) continue;
        if (!best.has(t.actor)) best.set(t.actor, new Map());
        const mine = best.get(t.actor);
        if ((mine.get(aura.key)?.v ?? -Infinity) < v) mine.set(aura.key, { aura, v, src });
      }
    }
  }
  const want = new Map();
  for (const [actor, mine] of best) want.set(actor, Array.from(mine, ([key, { aura, v, src }]) => {
    const source = src.actor.uuid, { changes, ...rest } = aura.effect(src.actor, v, src);
    return {
      same: (e) => { const f = e.flags[MODULE_ID].aura; return f.key === key && f.source === source && f.value === v; },
      data: { ...rest, origin: featItem(src.actor, aura.feature)?.uuid, system: { changes }, flags: { [MODULE_ID]: { aura: { key, source, value: v } } } }
    };
  }));
  return { owns: (e) => !!e.flags?.[MODULE_ID]?.aura, want };
});
// Conditions, Rage and the toggled auras switch these on and off (tokens, Hit Points and features: aura-sync.js).
for (const h of ["createActiveEffect", "deleteActiveEffect", "updateActiveEffect"]) Hooks.on(h, (e) => {
  if (!e.flags?.[MODULE_ID]?.aura && (e.statuses?.size || e.flags?.world?.cgaRage || e.flags?.world?.cgaAuraSource)) scheduleActorAuras(e.parent);
});

// ------------------------------------------------------------------ Damage-reduction Reactions
Hooks.on("midi-qol.preTargetDamageApplication", async (token, { ditem, workflow }) => {
  const actor = token?.actor;
  if (!actor || !ditem || (ditem.hpDamage ?? 0) + (ditem.tempDamage ?? 0) <= 0) return;
  const tokenDoc = tokenOf(token);
  const attacker = workflow?.actor;
  const wasHit = !!workflow?.activity?.attack && Array.from(workflow.hitTargets ?? []).some((t) => tokenOf(t) === tokenDoc);
  const dealt = () => Math.max(0, (ditem.hpDamage ?? 0) + (ditem.tempDamage ?? 0));
  try {
    // Deflect Attacks (Monk 3; Deflect Energy at 13 = any damage type)
    const types = new Set(((ditem.calculatedDamages ?? ditem.damageDetail) ?? []).filter((d) => (d.value ?? 0) > 0).map((d) => d.type));
    if (wasHit && hasFeat(actor, "deflect-attacks") && reactionFree(actor) && !isIncapacitated(actor)
      && (hasFeat(actor, "deflect-energy") || classLevel(actor, "monk") >= 13 || ["bludgeoning", "piercing", "slashing"].some((t) => types.has(t)))) {
      const bonus = Number(actor.system.abilities.dex?.mod ?? 0) + classLevel(actor, "monk");
      if (await askOwner(actor, `Deflect Attacks: ${actor.name}`, `<p>${attacker?.name ?? "An attack"} hits ${actor.name} for ${dealt()} damage. Use your Reaction to reduce it by 1d10 + ${bonus}?</p>`)) {
        const roll = await new Roll(`1d10 + ${bonus}`).evaluate();
        const cut = reduceDamage(ditem, roll.total);
        await useReaction(actor);
        roll.toMessage({ speaker: ChatMessage.getSpeaker({ actor }), flavor: `Deflect Attacks: ${actor.name} reduces the damage by ${cut}` });
        const focus = featItem(actor, "monks-focus");
        const attackerToken = workflow.token ?? attacker?.getActiveTokens?.()[0];
        if (dealt() === 0 && usesLeft(focus) > 0 && attackerToken && attacker !== actor
          && await askOwner(actor, `Deflect Attacks: ${actor.name}`, `<p>The damage is reduced to 0. Spend 1 Focus Point to redirect it at ${attackerToken.name} (DEX save or two Martial Arts dice + DEX)?</p>`)) {
          await spendUse(focus);
          // The redirect save has no damage of its own; the two Martial Arts dice + DEX are applied here on a failure.
          const act = featItem(actor, "deflect-attacks")?.system.activities.find((a) => a.midiProperties?.identifier === "deflect-redirect");
          const tgt = tokenOf(attackerToken);
          const w = act ? await MidiQOL.completeActivityUse(act, { midiOptions: { targetUuids: [tgt.uuid], workflowOptions: { targetConfirmation: "none" } },
            consume: { resources: false, spellSlot: false } }, { configure: false }, {}).catch((err) => console.warn(`${MODULE_ID} | Redirect failed`, err)) : null;
          if (w && Array.from(w.failedSaves ?? []).some((x) => tokenOf(x) === tgt)) {
            const type = ["bludgeoning", "piercing", "slashing"].find((t) => types.has(t)) ?? [...types][0] ?? "bludgeoning";
            const dmg = await new Roll(`2d${martialArtsDie(actor)} + ${Number(actor.system.abilities.dex?.mod ?? 0)}`).evaluate();
            await dmg.toMessage({ speaker: ChatMessage.getSpeaker({ actor }), flavor: `Deflect Attacks: Redirect (${type})` });
            await MidiQOL.applyTokenDamage([{ value: dmg.total, type }], dmg.total, new Set([tgt.object ?? tgt]), null, new Set(), {});
          }
        }
        return;
      }
    }
    // Parry (Battle Master maneuver): melee attack damage, reduce by die + STR or DEX
    const sup = featItem(actor, "combat-superiority");
    if (wasHit && workflow.activity?.actionType === "mwak" && (hasFeat(actor, "maneuver-parry") || hasFeat(actor, "parry")) && sup && usesLeft(sup) > 0
      && reactionFree(actor) && !isIncapacitated(actor)) {
      const die = superiorityDie(actor), mod = Math.max(Number(actor.system.abilities.str?.mod ?? 0), Number(actor.system.abilities.dex?.mod ?? 0));
      if (await askOwner(actor, `Parry: ${actor.name}`, `<p>${attacker?.name ?? "A melee attack"} hits ${actor.name} for ${dealt()} damage. Spend a Superiority Die (${usesLeft(sup)} left) and your Reaction to reduce it by 1d${die} + ${mod}?</p>`)) {
        await spendUse(sup);
        const roll = await new Roll(`1d${die} + ${mod}`).evaluate();
        const cut = reduceDamage(ditem, roll.total);
        await useReaction(actor);
        roll.toMessage({ speaker: ChatMessage.getSpeaker({ actor }), flavor: `Parry: ${actor.name} reduces the damage by ${cut}` });
        return;
      }
    }
    // Protective Field (Psi Warrior): you or a creature within 30 ft takes damage
    for (const g of tokenDoc.parent?.tokens ?? []) {
      const psi = g.actor && psionicItem(g.actor, "psi-warrior");
      if (!psi || usesLeft(psi) <= 0 || !reactionFree(g.actor) || isIncapacitated(g.actor)) continue;
      if (g !== tokenDoc && (g.disposition !== tokenDoc.disposition || edgeDistance(g, tokenDoc, tokenDoc.parent) > 30)) continue;
      const die = psionicDie(g.actor, "fighter"), int = Number(g.actor.system.abilities.int?.mod ?? 0);
      if (!(await askOwner(g.actor, `Protective Field: ${g.name}`, `<p>${tokenDoc.name} takes ${dealt()} damage. Spend a Psionic Energy Die (${usesLeft(psi)} left) and your Reaction to reduce it by 1d${die} + ${int}?</p>`))) continue;
      await spendUse(psi);
      const roll = await new Roll(`1d${die} + ${int}`).evaluate();
      const cut = reduceDamage(ditem, Math.max(1, roll.total));
      await useReaction(g.actor);
      roll.toMessage({ speaker: ChatMessage.getSpeaker({ actor: g.actor }), flavor: `Protective Field: ${g.name} reduces the damage to ${tokenDoc.name} by ${cut}` });
      break;
    }
    // Dark One's Blessing: an enemy drops to 0 HP by you, or within 10 ft of you
    if ((ditem.oldHP ?? 0) > 0 && (ditem.newHP ?? 1) <= 0) {
      for (const w of tokenDoc.parent?.tokens ?? []) {
        if (!w.actor || !hasFeat(w.actor, "dark-ones-blessing") || w.disposition === tokenDoc.disposition) continue;
        if (attacker !== w.actor && edgeDistance(w, tokenDoc, tokenDoc.parent) > 10) continue;
        const temp = Math.max(1, Number(w.actor.system.abilities.cha?.mod ?? 0) + classLevel(w.actor, "warlock"));
        if (Number(w.actor.system.attributes.hp.temp ?? 0) >= temp) continue;
        await MidiQOL.socket().executeAsGM("updateActor", { actorUuid: w.actor.uuid, updates: { "system.attributes.hp.temp": temp } }).catch(() => {});
        say(w.actor, `<strong>Dark One's Blessing:</strong> ${w.name} gains ${temp} Temporary Hit Points.`);
      }
    }
  } catch (err) { console.warn(`${MODULE_ID} | class damage rules failed`, err); }
});

// ------------------------------------------------------------------ Attack-roll Reactions (before hits are checked)
Hooks.on("midi-qol.preCheckHits", async (workflow) => {
  try {
    if (!workflow?.attackRoll || workflow.targets?.size !== 1 || workflow.isCritical || workflow.isFumble) return;
    const target = Array.from(workflow.targets)[0];
    const tDoc = tokenOf(target);
    const ac = Number(tDoc.actor?.system?.attributes?.ac?.value ?? 10);
    const attacker = workflow.actor;
    const roll = workflow.attackRoll;
    const adjust = async (delta) => { roll._total = Number(roll.total) + delta; await workflow.setAttackRoll?.(roll); };
    // Precision Attack: the attacker's own miss
    const sup = featItem(attacker, "combat-superiority");
    if ((hasFeat(attacker, "maneuver-precision-attack") || hasFeat(attacker, "precision-attack")) && usesLeft(sup) > 0) {
      const die = superiorityDie(attacker);
      if (roll.total < ac && roll.total + die >= ac
        && await askOwner(attacker, `Precision Attack: ${attacker.name}`, `<p>The attack (${roll.total}) misses ${tDoc.name}. Spend a Superiority Die (${usesLeft(sup)} left) to add 1d${die}?</p>`)) {
        await spendUse(sup);
        const r = await new Roll(`1d${die}`).evaluate();
        r.toMessage({ speaker: ChatMessage.getSpeaker({ actor: attacker }), flavor: "Precision Attack" });
        await adjust(r.total);
      }
    }
    // Cutting Words: a bard within 60 ft of the attacker subtracts the Bardic Inspiration die from a hit
    const atkDoc = tokenOf(workflow.token);
    for (const b of atkDoc?.parent?.tokens ?? []) {
      if (!b.actor || b.disposition === atkDoc.disposition || !hasFeat(b.actor, "cutting-words") || !reactionFree(b.actor) || isIncapacitated(b.actor)) continue;
      const insp = featItem(b.actor, "bardic-inspiration");
      if (usesLeft(insp) <= 0 || edgeDistance(b, atkDoc, atkDoc.parent) > 60) continue;
      const die = bardicDie(b.actor);
      if (!(roll.total >= ac && roll.total - die < ac)) continue;
      if (!(await askOwner(b.actor, `Cutting Words: ${b.name}`, `<p>${atkDoc.name}'s attack (${roll.total}) hits ${tDoc.name} (AC ${ac}). Spend a Bardic Inspiration (${usesLeft(insp)} left) and your Reaction to subtract 1d${die}?</p>`))) continue;
      await spendUse(insp);
      await useReaction(b.actor);
      const r = await new Roll(`1d${die}`).evaluate();
      r.toMessage({ speaker: ChatMessage.getSpeaker({ actor: b.actor }), flavor: `Cutting Words against ${atkDoc.name}` });
      await adjust(-r.total);
      break;
    }
  } catch (err) { console.warn(`${MODULE_ID} | attack-roll reactions failed`, err); }
});

// ------------------------------------------------------------------ Portent (Long Rest)
Hooks.on("dnd5e.restCompleted", async (actor, result, config) => {
  try {
    if (!(config?.type === "long" || result?.longRest) || !actor.isOwner) return;
    const portent = featItem(actor, "portent");
    if (!portent) return; // the hook runs on the client that took the rest
    const n = classLevel(actor, "wizard") >= 14 || hasFeat(actor, "greater-portent") ? 3 : 2;
    const roll = await new Roll(`${n}d20`).evaluate();
    const dice = roll.dice[0].results.map((r) => r.result);
    await portent.setFlag("world", "cgaPortent", dice);
    roll.toMessage({ speaker: ChatMessage.getSpeaker({ actor }), flavor: `Portent: foretelling rolls ${dice.join(", ")}` }, { rollMode: "gmroll" });
  } catch (err) { console.warn(`${MODULE_ID} | Portent roll failed`, err); }
});

// ------------------------------------------------------------------ Rage upkeep
export const rageEffect = (actor) => actor?.effects?.find((e) => e.flags?.world?.cgaRage && !e.disabled);
Hooks.on("updateCombat", async (combat, changed) => {
  if (!isGM() || !("turn" in changed || "round" in changed)) return;
  const prevId = combat.previous?.combatantId;
  const prev = prevId ? combat.combatants.get(prevId) : null;
  const actor = prev?.actor;
  const rage = rageEffect(actor);
  if (!rage || classLevel(actor, "barbarian") >= 15) return;
  const prevKey = `${combat.id}:${combat.previous.round}:${combat.previous.turn}`;
  if (actor.getFlag("world", "cgaRageKept") === prevKey || rage.getFlag("world", "cgaRageStart") === prevKey) return;
  await rage.delete().catch(() => {});
  say(actor, `<strong>Rage:</strong> ${actor.name}'s Rage ends (no attack, forced save or Bonus Action to extend it this turn).`);
});
export const rageKeyNow = turnKey;

// ------------------------------------------------------------------ Martial Arts: Finesse on Monk weapons
const monkWeapon = (i) => i.type === "weapon" && (i.system.identifier === "unarmed-strike" || /unarmed strike/i.test(i.name)
  || i.system.type?.value === "simpleM" || (i.system.type?.value === "martialM" && i.system.properties?.has("lgt")));
const martialBusy = new Set();
const isUnarmedStrike = (i) => i.system.identifier === "unarmed-strike" || /unarmed strike/i.test(i.name);
const chgMA = (key, value, type = "override") => ({ key, value, type, priority: 20, phase: "initial" });
// Martial Arts (Monk): while unarmored and without a Shield, Unarmed Strikes and Monk weapons
//  - use the better of STR/DEX for attack and damage (Finesse; the Unarmed Strike's attack is fixed to Strength otherwise),
//  - roll the Martial Arts die (d6, d8 at 5, d10 at 11, d12 at 17) in place of their normal damage when it's bigger,
//  - and the Unarmed Strike's Grapple and Shove use the better of STR/DEX for their save DC.
// Dazzling Footwork (College of Dance) only gives the Unarmed Strike the Dexterity option; its die is its own macro's.
// The changes sit on each weapon as an enchantment, so the sheet shows the real to-hit, damage and DC.
const maChanges = (actor, w, monk) => {
  const best = Number(actor.system.abilities.dex?.mod ?? 0) > Number(actor.system.abilities.str?.mod ?? 0) ? "dex" : "str";
  const out = [chgMA("system.properties", "fin", "add"), chgMA("activities[attack].attack.ability", best)];
  if (!monk) return out;
  const die = martialArtsDie(actor);
  if (isUnarmedStrike(w)) {
    out.push(chgMA("system.damage.base.custom.enabled", true), chgMA("system.damage.base.custom.formula", `1d${die} + @mod`),
      chgMA("activities[save].save.dc.calculation", best));
  } else {
    const base = w.system._source?.damage?.base ?? w.system.damage?.base ?? {};
    if (!base.custom?.enabled && Number(base.number ?? 1) <= 1 && Number(base.denomination ?? 0) < die) {
      out.push(chgMA("system.damage.base.number", 1), chgMA("system.damage.base.denomination", die));
      // Two-handed, a Versatile weapon rolls its own bigger die or the Martial Arts die. Left blank, dnd5e would step the
      // Martial Arts die up a size (1d12 for a level 11 Monk's Spear).
      if (w.system.properties?.has("ver")) {
        const steps = CONFIG.DND5E.dieSteps, own = w.system._source?.damage?.versatile ?? {};
        const two = Number(own.denomination) || steps[steps.indexOf(Number(base.denomination)) + 1] || 0;
        out.push(chgMA("system.damage.versatile.number", 1), chgMA("system.damage.versatile.denomination", Math.max(two, die)));
      }
    }
  }
  return out;
};
const sameChanges = (a, b) => JSON.stringify(a.map((c) => [c.key, String(c.value)])) === JSON.stringify(b.map((c) => [c.key, String(c.value)]));
async function ensureMartialArts(actor) {
  if (!isGM() || !actor?.items || martialBusy.has(actor.uuid) || !automated(actor)) return;
  const monkFeature = featItem(actor, "martial-arts");
  const feature = monkFeature ?? featItem(actor, "dazzling-footwork");
  martialBusy.add(actor.uuid);
  try {
    if (!feature) {
      // The feature is gone: take its enchantments off.
      for (const w of actor.items.filter((i) => i.type === "weapon")) {
        const old = w.effects.filter((e) => e.flags?.[MODULE_ID]?.martialArts).map((e) => e.id);
        if (old.length) await w.deleteEmbeddedDocuments("ActiveEffect", old).catch(() => {});
      }
      return;
    }
    const unarmedOnly = !monkFeature;
    // No armor and no Shield (Bladesong-style check on the actor's equipped items, not the prepared AC).
    const armored = actor.items.some((i) => i.type === "equipment" && i.system.equipped && ["light", "medium", "heavy", "shield"].includes(i.system.type?.value));
    for (const w of actor.items.filter((i) => i.type === "weapon")) {
      const mine = w.effects.filter((e) => e.flags?.[MODULE_ID]?.martialArts);
      const fits = monkWeapon(w) && (!unarmedOnly || isUnarmedStrike(w));
      if (!fits) { if (mine.length) await w.deleteEmbeddedDocuments("ActiveEffect", mine.map((e) => e.id)).catch(() => {}); continue; }
      if (mine.length > 1) await w.deleteEmbeddedDocuments("ActiveEffect", mine.slice(1).map((e) => e.id)).catch(() => {});
      const changes = maChanges(actor, w, !unarmedOnly);
      const name = unarmedOnly ? "Dazzling Footwork (Dexterous Attacks)" : "Martial Arts";
      if (mine.length) {
        const e = mine[0];
        if (e.origin !== feature.uuid || !e.transfer || e.disabled !== armored || e.name !== name || !sameChanges(e.system?.changes ?? [], changes))
          await e.update({ name, origin: feature.uuid, transfer: true, disabled: armored, "system.changes": changes }).catch(() => {});
        continue;
      }
      // dnd5e applies an enchantment to its item only when it is a transfer effect with an origin.
      await w.createEmbeddedDocuments("ActiveEffect", [{ name, type: "enchantment", img: "icons/skills/melee/unarmed-punch-fist.webp",
        transfer: true, disabled: armored, origin: feature.uuid, system: { changes }, flags: { [MODULE_ID]: { martialArts: true } } }])
        .catch((err) => console.warn(`${MODULE_ID} | Martial Arts enchantment failed`, err));
    }
  } finally { martialBusy.delete(actor.uuid); }
}
const maTimers = new Map();
function scheduleMartialArts(actor) {
  if (!(actor instanceof Actor) || !isGM()) return;
  clearTimeout(maTimers.get(actor.uuid));
  maTimers.set(actor.uuid, setTimeout(() => ensureMartialArts(actor), 300));
}
Hooks.on("createItem", (item) => { if (item.parent instanceof Actor && !item.flags?.[MODULE_ID]?.martialArts) scheduleMartialArts(item.parent); });
Hooks.on("deleteItem", (item) => { if (item.parent instanceof Actor) scheduleMartialArts(item.parent); });
// Armor or a Shield on or off, a new Monk level (bigger die), a weapon's own damage or properties changed.
Hooks.on("updateItem", (item, changes) => {
  if (!(item.parent instanceof Actor)) return;
  if ((item.type === "equipment" && foundry.utils.hasProperty(changes, "system.equipped")) || (item.type === "class" && foundry.utils.hasProperty(changes, "system.levels"))
    || (item.type === "weapon" && ["system.damage", "system.type", "system.properties", "name", "system.identifier"].some((k) => foundry.utils.hasProperty(changes, k)))) scheduleMartialArts(item.parent);
});
Hooks.on("updateActor", (actor, changes) => { if (foundry.utils.hasProperty(changes, "system.abilities.dex") || foundry.utils.hasProperty(changes, "system.abilities.str")) scheduleMartialArts(actor); });
Hooks.once("ready", () => { if (isGM()) for (const a of game.actors) if (a.type === "character") ensureMartialArts(a); });
Hooks.on("champions-guild-automation.applied", (actor) => ensureMartialArts(actor));

// ------------------------------------------------------------------ Starry Form light, Primal Companion, browser
// Starry Form sheds light while active: put the token's light back when the form's effect ends.
Hooks.on("deleteActiveEffect", async (effect) => {
  if (!effect.flags?.world?.cgaStarry || !(effect.parent instanceof Actor)) return;
  if (effect.parent.effects.some((e) => e.id !== effect.id && e.flags?.world?.cgaStarry)) return; // changed constellation
  for (const t of effect.parent.getActiveTokens?.() ?? []) {
    const prev = t.document.getFlag("world", "cgaStarryLight");
    if (!prev || !t.document.isOwner) continue;
    await t.document.update({ "light.bright": prev.bright ?? 0, "light.dim": prev.dim ?? 0, "flags.world.-=cgaStarryLight": null }).catch(() => {});
  }
});
// Primal Companion: summoning a new beast makes the old one vanish.
Hooks.on("createToken", async (tokenDoc) => {
  if (!isGM()) return;
  const origin = tokenDoc.actor?.flags?.dnd5e?.summon?.origin;
  if (!origin || fromUuidSync(origin)?.system?.identifier !== "primal-companion") return;
  for (const scene of game.scenes) {
    const old = scene.tokens.filter((t) => t.id !== tokenDoc.id && t.actor?.flags?.dnd5e?.summon?.origin === origin);
    if (old.length) await scene.deleteEmbeddedDocuments("Token", old.map((t) => t.id)).catch(() => {});
  }
});
// Keep the module's summoned creatures out of dnd5e's Compendium Browser (so they aren't offered as Wild Shape forms).
// Set once; a DM who turns the pack back on in "Compendium Browser Sources" keeps that choice.
Hooks.once("ready", async () => {
  if (!game.user.isGM) return;
  const key = `${MODULE_ID}.cga-summons`;
  const cfg = foundry.utils.deepClone(game.settings.get("dnd5e", "packSourceConfiguration") ?? {});
  if (key in cfg) return;
  cfg[key] = false;
  await game.settings.set("dnd5e", "packSourceConfiguration", cfg).catch(() => {});
});
