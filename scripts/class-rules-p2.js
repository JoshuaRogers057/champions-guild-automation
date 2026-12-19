// Champions Guild Automation - priority-2 class feature rules (2024 Player's Handbook) that run from module hooks.
//  - Relentless Rage: at 0 HP while raging, a CON save (DC 10, +5 each time until a rest) keeps you at 2x Barbarian level.
//  - World Tree: Life-Giving Force temp HP at the start of your raging turn; Branches of the Tree Reaction teleport.
//  - Heroic Warrior: Heroic Inspiration at the start of your turn.
//  - Attack-roll Reactions: Guided Strike (+10), Homing Strikes (psi die), Illusory Self (the attack misses),
//    Restore Balance (cancel Advantage/Disadvantage), Warding Flare (Disadvantage; Improved: target's temp HP).
//  - Countercharm: reroll a failed save against Charmed/Frightened with Advantage.
//  - Damage: Multiattack Defense, Bastion of Law ward dice, Projected Ward (Arcane Ward for someone else).
//  - Eldritch Hex: Hex also gives Disadvantage on saves of the hexed ability.
//  - Improved Circle Forms: +WIS to CON saves (and the Radiant option) in Wild Shape.
//  - Cosmic Omen (Weal/Woe) rolled on every Long Rest; Improved Warding Flare recharges on a Short Rest.
//  - Ambush: optional-bonus effects sized to your current die (Psi-Bolstered Knack is a chat-card button: check-boosts.js).
//  - Rage riders (Fanatical Focus) end with the Rage.
import { MODULE_ID, reduceDamage, hasFeat, askOwner, askChoice, edgeDistance, isIncapacitated, turnKey, automated } from "./main.js";
import { classLevel, featItem, superiorityDie, psionicDie, psionicItem, rageEffect } from "./class-rules.js";
import { isMoonDruid } from "./polymorph.js";

const isGM = () => game.users.activeGM?.isSelf;
const tokenOf = (t) => t?.document ?? t;
const say = (actor, html) => ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor }), content: `<p>${html}</p>` });
const usesLeft = (item) => Number(item?.system?.uses?.value ?? 0);
const mod = (actor, a) => Number(actor?.system?.abilities?.[a]?.mod ?? 0);
const reactionFree = (actor) => !MidiQOL.hasUsedReaction?.(actor);
const useReaction = (actor) => MidiQOL.setReactionUsed?.(actor);
const alive = (actor) => (actor?.system?.attributes?.hp?.value ?? 0) > 0;
const canReact = (actor) => actor && alive(actor) && reactionFree(actor) && !isIncapacitated(actor);
async function spendUse(item, n = 1) {
  if (!item) return;
  const v = Number(item.system.uses.spent ?? 0) + n;
  try { await item.update({ "system.uses.spent": v }); }
  catch (err) { await MidiQOL.socket().executeAsGM("updateItems", { actorUuid: item.actor.uuid, updates: [{ _id: item.id, "system.uses.spent": v }] }).catch(() => {}); }
}
const asGM = (fn, data) => MidiQOL.socket().executeAsGM(fn, data).catch((err) => console.warn(`${MODULE_ID} | ${fn} failed`, err));
const channelDivinity = (actor) => ["channel-divinity-cleric", "channel-divinity-paladin", "channel-divinity"].map((i) => featItem(actor, i)).find((i) => usesLeft(i) > 0)
  ?? featItem(actor, "channel-divinity-cleric") ?? featItem(actor, "channel-divinity");
function effectData(name, img, changes, { special = [], seconds = null, statuses = [], origin = null, flags = {} } = {}) {
  return { name, img, transfer: false, origin, statuses, duration: seconds ? { seconds } : { value: null, units: "seconds" },
    system: { changes: changes.map(([key, value, type = "override"]) => ({ key, value, type, priority: 50, phase: "initial" })) },
    flags: { dae: { specialDuration: special, stackable: "noneName" }, ...flags } };
}
const addEffect = (actor, data) => asGM("createEffects", { actorUuid: actor.uuid, effects: [data] });

// ------------------------------------------------------------------ Damage
Hooks.on("midi-qol.preTargetDamageApplication", async (token, { ditem, workflow }) => {
  const actor = token?.actor;
  if (!actor || !ditem || (ditem.hpDamage ?? 0) + (ditem.tempDamage ?? 0) <= 0) return;
  const tokenDoc = tokenOf(token);
  const scene = tokenDoc.parent;
  const attacker = workflow?.actor;
  const dealt = () => Math.max(0, (ditem.hpDamage ?? 0) + (ditem.tempDamage ?? 0));
  const wasHit = !!workflow?.activity?.attack && Array.from(workflow.hitTargets ?? []).some((t) => tokenOf(t) === tokenDoc);
  try {
    // Bastion of Law: spend ward dice (d8s) to reduce the damage
    const ward = actor.effects.find((e) => e.flags?.world?.cgaBastion && !e.disabled);
    const dice = Number(ward?.flags.world.cgaBastion ?? 0);
    if (ward && dice > 0) {
      const pick = await askChoice(actor, `Bastion of Law: ${actor.name}`, `<p>${actor.name} takes ${dealt()} damage. Spend ward dice (d8s, ${dice} left) to reduce it?</p>`,
        [...Array.from({ length: dice }, (_, i) => ({ action: String(i + 1), label: `${i + 1}d8` })), { action: "0", label: "None", default: true }]);
      const n = Number(pick ?? 0);
      if (n > 0) {
        const r = await new Roll(`${n}d8`).evaluate();
        const cut = reduceDamage(ditem, r.total);
        r.toMessage({ speaker: ChatMessage.getSpeaker({ actor }), flavor: `Bastion of Law: ${actor.name} reduces the damage by ${cut}` });
        if (dice - n <= 0) asGM("deleteEffectsByUuid", { effectsToDelete: [ward.uuid] });
        else asGM("updateEffects", { actorUuid: actor.uuid, updates: [{ _id: ward.id, "flags.world.cgaBastion": dice - n, name: `Bastion of Law: ${dice - n}d8` }] });
      }
    }
    // Projected Ward: an Abjurer within 30 ft spends Arcane Ward HP (and a Reaction) on someone else
    for (const w of scene?.tokens ?? []) {
      if (dealt() <= 0) break;
      if (!w.actor || w === tokenDoc || w.disposition !== tokenDoc.disposition || !hasFeat(w.actor, "projected-ward") || !canReact(w.actor)) continue;
      const wardItem = featItem(w.actor, "arcane-ward");
      const act = wardItem?.system?.activities?.contents?.[0];
      const hp = Number(act?.uses?.value ?? 0);
      if (hp <= 0 || edgeDistance(w, tokenDoc, scene) > 30) continue;
      if (!(await askOwner(w.actor, `Projected Ward: ${w.name}`, `<p>${tokenDoc.name} takes ${dealt()} damage. Use your Reaction to have your Arcane Ward (${hp} HP) take it?</p>`))) continue;
      const cut = reduceDamage(ditem, Math.min(hp, dealt()));
      await useReaction(w.actor);
      await asGM("updateItems", { actorUuid: w.actor.uuid, updates: [{ _id: wardItem.id, [`system.activities.${act.id}.uses.spent`]: Number(act.uses.spent ?? 0) + cut }] });
      say(w.actor, `<strong>Projected Ward:</strong> ${w.name}'s Arcane Ward absorbs ${cut} damage for ${tokenDoc.name} (${hp - cut} left).`);
      break;
    }
    // Multiattack Defense (Hunter): the attacker has Disadvantage on its other attacks against you this turn
    if (wasHit && attacker && attacker !== actor && featItem(actor, "defensive-tactics")?.getFlag("world", "cgaTactic") === "multiattack") {
      if (!attacker.effects.some((e) => e.flags?.world?.cgaMultiDef === actor.uuid))
        addEffect(attacker, effectData("Multiattack Defense", "icons/skills/melee/shield-block-gray-orange.webp",
          [["flags.midi-qol.disadvantage.attack.all", `targetActorUuid === "${actor.uuid}"`]], { special: ["turnEnd"], seconds: 6, flags: { world: { cgaMultiDef: actor.uuid } } }));
    }
    // Relentless Rage: drop to 0 while raging -> CON save to stay at twice your Barbarian level
    if ((ditem.oldHP ?? 0) > 0 && (ditem.newHP ?? 1) <= 0 && hasFeat(actor, "relentless-rage") && rageEffect(actor)) {
      const dc = Number(actor.getFlag("world", "cgaRelentlessDC") ?? 10);
      const roll = await actor.rollSavingThrow({ ability: "con", target: dc }, { configure: false }, { data: { flavor: `Relentless Rage (DC ${dc})` } }).catch(() => null);
      const r = Array.isArray(roll) ? roll[0] : roll;
      asGM("updateActor", { actorUuid: actor.uuid, updates: { "flags.world.cgaRelentlessDC": dc + 5 } });
      if (r && r.total >= dc) {
        const keep = 2 * classLevel(actor, "barbarian");
        reduceDamage(ditem, dealt());
        setTimeout(() => asGM("updateActor", { actorUuid: actor.uuid, updates: { "system.attributes.hp.value": keep } }), 600);
        say(actor, `<strong>Relentless Rage:</strong> ${actor.name} refuses to fall and stays at ${keep} Hit Points.`);
      }
    }
  } catch (err) { console.warn(`${MODULE_ID} | P2 damage rules failed`, err); }
});

// ------------------------------------------------------------------ Attack-roll Reactions (before hits are checked)
Hooks.on("midi-qol.preCheckHits", async (workflow) => {
  try {
    if (!workflow?.attackRoll || workflow.targets?.size !== 1 || workflow.isCritical || workflow.isFumble) return;
    const tDoc = tokenOf(Array.from(workflow.targets)[0]);
    const atkDoc = tokenOf(workflow.token);
    const ac = Number(tDoc.actor?.system?.attributes?.ac?.value ?? 10);
    const attacker = workflow.actor;
    const roll = workflow.attackRoll;
    const adjust = async (delta) => { roll._total = Number(roll.total) + delta; await workflow.setAttackRoll?.(roll); };
    const scene = atkDoc?.parent;
    // Homing Strikes (Soulknife): a Psychic Blade attack misses -> add a psi die; spent only if it then hits
    const psi = psionicItem(attacker, "soulknife");
    if (roll.total < ac && hasFeat(attacker, "soul-blades") && workflow.item?.system?.identifier === "psychic-blades" && usesLeft(psi) > 0) {
      const die = psionicDie(attacker, "rogue");
      if (roll.total + die >= ac && await askOwner(attacker, `Homing Strikes: ${attacker.name}`, `<p>Your Psychic Blade (${roll.total}) misses. Roll a Psionic Energy Die (d${die}, ${usesLeft(psi)} left) and add it? It's spent only if the attack then hits.</p>`)) {
        const r = await new Roll(`1d${die}`).evaluate();
        r.toMessage({ speaker: ChatMessage.getSpeaker({ actor: attacker }), flavor: "Homing Strikes" });
        await adjust(r.total);
        if (roll.total >= ac) await spendUse(psi);
        say(attacker, `<strong>Homing Strikes:</strong> ${roll.total >= ac ? `the attack now hits (${roll.total}); a Psionic Energy Die is spent.` : `the attack still misses (${roll.total}); no die is spent.`}`);
      }
    }
    // Guided Strike (War Domain): you or a creature within 30 ft misses -> Channel Divinity for +10
    const natural = Number(roll.dice?.[0]?.total ?? roll.terms?.[0]?.total ?? 0);
    if (roll.total < ac && roll.total + 10 >= ac && natural !== 1) { // a natural 1 misses whatever is added
      for (const c of scene?.tokens ?? []) {
        if (!c.actor || !hasFeat(c.actor, "guided-strike") || isIncapacitated(c.actor) || !alive(c.actor)) continue;
        const self = c.actor === attacker;
        if (!self && (c.disposition !== atkDoc.disposition || edgeDistance(c, atkDoc, scene) > 30 || !reactionFree(c.actor))) continue;
        const cd = channelDivinity(c.actor);
        if (usesLeft(cd) <= 0) continue;
        if (!(await askOwner(c.actor, `Guided Strike: ${c.name}`, `<p>${self ? "Your" : `${atkDoc.name}'s`} attack roll of ${roll.total} misses ${tDoc.name}. Spend Channel Divinity (${usesLeft(cd)} left)${self ? "" : " and your Reaction"} to add +10?</p>`))) continue;
        await spendUse(cd);
        if (!self) await useReaction(c.actor);
        say(c.actor, `<strong>Guided Strike:</strong> +10 to ${atkDoc.name}'s attack.`);
        // Show the +10 in the roll's formula too; the total is what midi checks against AC next (checkHits).
        try { const T = foundry.dice.terms; const plus = new T.NumericTerm({ number: 10, options: { flavor: "Guided Strike" } }); plus._evaluated = true; roll.terms.push(new T.OperatorTerm({ operator: "+" }), plus); roll.resetFormula(); } catch (err) { /* total below still counts */ }
        await adjust(10);
        break;
      }
    }
    // Illusory Self (Illusionist): an attack would hit you -> it misses
    if (roll.total >= ac && hasFeat(tDoc.actor, "illusory-self") && canReact(tDoc.actor)) {
      const it = featItem(tDoc.actor, "illusory-self");
      const slots = tDoc.actor.system.spells ?? {};
      const slotKey = usesLeft(it) > 0 ? null : [2, 3, 4, 5, 6, 7, 8, 9].map((l) => `spell${l}`).find((k) => Number(slots[k]?.value ?? 0) > 0);
      if ((usesLeft(it) > 0 || slotKey) && await askOwner(tDoc.actor, `Illusory Self: ${tDoc.name}`,
        `<p>${atkDoc.name}'s attack (${roll.total}) would hit you. Use your Reaction${usesLeft(it) > 0 ? "" : ` and a ${slotKey.slice(5)}th-level spell slot`} so your illusory duplicate takes it and the attack misses?</p>`)) {
        if (usesLeft(it) > 0) await spendUse(it);
        else asGM("updateActor", { actorUuid: tDoc.actor.uuid, updates: { [`system.spells.${slotKey}.value`]: Number(slots[slotKey].value) - 1 } });
        await useReaction(tDoc.actor);
        say(tDoc.actor, `<strong>Illusory Self:</strong> the attack strikes an illusion of ${tDoc.name} and misses.`);
        await adjust(ac - 1 - roll.total);
      }
    }
  } catch (err) { console.warn(`${MODULE_ID} | P2 attack reactions failed`, err); }
});

// Restore Balance (Clockwork Sorcery): cancel an enemy's Advantage or an ally's Disadvantage on an attack within 60 ft.
Hooks.on("midi-qol.preAttackRollConfig", async (workflow) => {
  try {
    const tr = workflow?.attackRollModifierTracker;
    const atkDoc = tokenOf(workflow?.token);
    if (!tr || !atkDoc) return;
    // midi has worked out Advantage/Disadvantage by preAttackRollConfig (not yet at preAttackRoll).
    const adv = !!workflow.advantage || !!tr.advantage?.isActive, dis = !!workflow.disadvantage || !!tr.disadvantage?.isActive;
    if (adv === dis) return;
    for (const s of atkDoc.parent?.tokens ?? []) {
      if (!s.actor || !hasFeat(s.actor, "restore-balance") || !canReact(s.actor) || s === atkDoc) continue;
      const it = featItem(s.actor, "restore-balance");
      const ally = s.disposition === atkDoc.disposition;
      if ((ally && !dis) || (!ally && !adv) || usesLeft(it) <= 0 || edgeDistance(s, atkDoc, atkDoc.parent) > 60) continue;
      if (!(await askOwner(s.actor, `Restore Balance: ${s.name}`, `<p>${atkDoc.name} is about to attack with ${adv ? "Advantage" : "Disadvantage"}. Use your Reaction (${usesLeft(it)} uses left) to cancel it?</p>`))) continue;
      await spendUse(it); await useReaction(s.actor);
      if (adv) tr.disadvantage?.add?.("restore-balance", "Restore Balance"); else tr.advantage?.add?.("restore-balance", "Restore Balance");
      say(s.actor, `<strong>Restore Balance:</strong> ${atkDoc.name}'s attack is rolled normally.`);
      break;
    }
  } catch (err) { console.warn(`${MODULE_ID} | Restore Balance failed`, err); }
});
// Warding Flare (Light Domain): a creature the cleric can see within 30 ft makes an attack roll, and it's hostile to the
// cleric or it targets one of the cleric's allies (or the cleric) ->
// Reaction + a use: Disadvantage on that roll, before it's rolled. Improved Warding Flare (6) also gives the attack's
// target 2d6 + WIS Temporary Hit Points. midi's own reaction prompt only asks the attack's target, so the item's
// reaction activity is kept out of midi's prompts (useCondition "false") and this rule asks for every case.
Hooks.on("midi-qol.preAttackRollConfig", async (workflow) => {
  try {
    const tr = workflow?.attackRollModifierTracker;
    const atkDoc = tokenOf(workflow?.token);
    const scene = atkDoc?.parent;
    if (!tr || !atkDoc || !scene || !workflow.activity?.attack) return;
    if (workflow.disadvantage || tr.disadvantage?.isActive) return; // already has Disadvantage: the flare would change nothing
    if (atkDoc.hidden || atkDoc.actor?.statuses?.has("invisible")) return; // the cleric must see the attacker
    const targets = Array.from(workflow.targets ?? []).map(tokenOf).filter((t) => t?.actor);
    for (const c of scene.tokens) {
      const hostile = c.disposition * atkDoc.disposition < 0;
      const allyTargeted = targets.some((t) => t === c || (t.disposition === c.disposition && t.disposition !== CONST.TOKEN_DISPOSITIONS.NEUTRAL));
      if (!c.actor || c === atkDoc || (!hostile && !allyTargeted) || !hasFeat(c.actor, "warding-flare") || !canReact(c.actor) || c.actor.statuses?.has("blinded")) continue;
      const wf = featItem(c.actor, "warding-flare");
      const left = wf?.system?.uses?.max ? usesLeft(wf) : null; // no uses set up yet (Mass Apply not run): ask anyway
      if (left === 0 || edgeDistance(c, atkDoc, scene) > 30) continue;
      const improved = hasFeat(c.actor, "improved-warding-flare");
      const friends = targets.filter((t) => t.disposition === c.disposition || t === c);
      const against = targets.length ? ` against <strong>${targets.map((t) => t.name).join(", ")}</strong>` : "";
      if (!(await askOwner(c.actor, `Warding Flare: ${c.name}`, `<p><strong>${atkDoc.name}</strong> is making an attack roll${against}. Use your Reaction and Warding Flare${left === null ? "" : ` (${left} left)`} to give it Disadvantage${improved && friends.length ? ` and give ${friends.length === 1 ? friends[0].name : "its target"} 2d6 + WIS Temporary Hit Points` : ""}?</p>`))) continue;
      if (left !== null) await spendUse(wf);
      await useReaction(c.actor);
      tr.disadvantage?.add?.("warding-flare", "Warding Flare");
      say(c.actor, `<strong>Warding Flare:</strong> light flares before ${atkDoc.name}'s attack: it has Disadvantage.`);
      if (improved && friends.length) {
        let t = friends[0];
        if (friends.length > 1) {
          const pick = await askChoice(c.actor, `Improved Warding Flare: ${c.name}`, "<p>Which target gets the Temporary Hit Points?</p>", friends.map((f, i) => ({ action: f.id, label: f.name, default: i === 0 })));
          t = friends.find((f) => f.id === pick) ?? friends[0];
        }
        const r = await new Roll(`2d6 + ${mod(c.actor, "wis")}`).evaluate();
        await r.toMessage({ speaker: ChatMessage.getSpeaker({ actor: c.actor }), flavor: `Improved Warding Flare: ${t.name} gains Temporary Hit Points` });
        if (Number(t.actor.system.attributes.hp.temp ?? 0) < r.total) await asGM("updateActor", { actorUuid: t.actor.uuid, updates: { "system.attributes.hp.temp": r.total } });
      }
      break;
    }
  } catch (err) { console.warn(`${MODULE_ID} | Warding Flare failed`, err); }
});

// ------------------------------------------------------------------ Countercharm (Bard 7)
Hooks.on("midi-qol.preSavesComplete", async (workflow) => {
  try {
    const statuses = (workflow?.activity?.effects ?? []).flatMap((e) => Array.from(e.effect?.statuses ?? []));
    if (!statuses.some((s) => s === "charmed" || s === "frightened") || !workflow.failedSaves?.size) return;
    const ability = workflow.activity?.save?.ability?.first?.() ?? Array.from(workflow.activity?.save?.ability ?? [])[0] ?? "wis";
    const dc = Number(workflow.activity?.save?.dc?.value ?? workflow.saveDC ?? 10);
    for (const t of Array.from(workflow.failedSaves)) {
      const tDoc = tokenOf(t);
      const bard = (tDoc.parent?.tokens ?? []).find((b) => b.actor && hasFeat(b.actor, "countercharm") && canReact(b.actor)
        && b.disposition === tDoc.disposition && (b === tDoc || edgeDistance(b, tDoc, tDoc.parent) <= 30));
      if (!bard || !(await askOwner(bard.actor, `Countercharm: ${bard.name}`, `<p>${tDoc.name} fails a save against being Charmed or Frightened. Use your Reaction so it rerolls with Advantage?</p>`))) continue;
      await useReaction(bard.actor);
      const res = await tDoc.actor.rollSavingThrow({ ability, target: dc, advantage: true, midiOptions: { advantage: true } }, { configure: false }, { data: { flavor: `Countercharm reroll (DC ${dc})` } }).catch(() => null);
      const r = Array.isArray(res) ? res[0] : res;
      if (r && r.total >= dc) {
        workflow.failedSaves.delete(t);
        workflow.saves?.add?.(t);
        say(bard.actor, `<strong>Countercharm:</strong> ${tDoc.name} succeeds on the reroll (${r.total}).`);
      } else say(bard.actor, `<strong>Countercharm:</strong> ${tDoc.name} still fails (${r?.total ?? "?"}).`);
    }
  } catch (err) { console.warn(`${MODULE_ID} | Countercharm failed`, err); }
});

// ------------------------------------------------------------------ Start of turn
Hooks.on("updateCombat", async (combat, changed) => {
  if (!isGM() || !("turn" in changed || "round" in changed) || !combat.started) return;
  const cur = combat.combatant;
  const actor = cur?.actor;
  const tDoc = cur?.token;
  if (!actor || !tDoc) return;
  try {
    // Heroic Warrior (Champion 10)
    if (hasFeat(actor, "heroic-warrior") && !actor.system.attributes.inspiration) {
      await actor.update({ "system.attributes.inspiration": true });
      say(actor, `<strong>Heroic Warrior:</strong> ${actor.name} gains Heroic Inspiration.`);
    }
    // Life-Giving Force (Vitality of the Tree): give Rage-Damage d6s of temp HP to another creature within 10 ft
    if (hasFeat(actor, "vitality-of-the-tree") && rageEffect(actor)) {
      const near = tDoc.parent.tokens.filter((o) => o.actor && o !== tDoc && alive(o.actor) && edgeDistance(tDoc, o, tDoc.parent) <= 10);
      const n = classLevel(actor, "barbarian") >= 16 ? 4 : classLevel(actor, "barbarian") >= 9 ? 3 : 2;
      if (near.length) {
        const pick = await askChoice(actor, `Life-Giving Force: ${actor.name}`, `<p>Give ${n}d6 Temporary Hit Points to a creature within 10 ft (they last until your Rage ends)?</p>`,
          [...near.map((o) => ({ action: o.id, label: o.name })), { action: "none", label: "No one", default: true }]);
        const o = near.find((x) => x.id === pick);
        if (o) {
          const r = await new Roll(`${n}d6`).evaluate();
          await r.toMessage({ speaker: ChatMessage.getSpeaker({ actor }), flavor: `Life-Giving Force: ${o.name} gains Temporary Hit Points` });
          if (Number(o.actor.system.attributes.hp.temp ?? 0) < r.total) await o.actor.update({ "system.attributes.hp.temp": r.total });
        }
      }
    }
    // Branches of the Tree (World Tree 6): a raging barbarian pulls a creature starting its turn within 30 ft
    for (const b of tDoc.parent.tokens) {
      if (!b.actor || b === tDoc || b.disposition === tDoc.disposition || !hasFeat(b.actor, "branches-of-the-tree") || !rageEffect(b.actor) || !canReact(b.actor)) continue;
      if (edgeDistance(b, tDoc, tDoc.parent) > 30) continue;
      if (!(await askOwner(b.actor, `Branches of the Tree: ${b.name}`, `<p>${tDoc.name} starts its turn within 30 ft. Use your Reaction: STR save or it's teleported next to you and its Speed becomes 0 this turn?</p>`))) continue;
      await useReaction(b.actor);
      const act = featItem(b.actor, "branches-of-the-tree")?.system.activities.find((a) => a.midiProperties?.identifier === "branches-save");
      const w = act ? await MidiQOL.completeActivityUse(act, { midiOptions: { targetUuids: [tDoc.uuid], workflowOptions: { targetConfirmation: "none" } } }, { configure: false }, {}).catch(() => null) : null;
      if (!w || !Array.from(w.failedSaves ?? []).some((x) => tokenOf(x) === tDoc)) continue;
      const g = tDoc.parent.grid.size;
      const spots = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]].map(([dx, dy]) => ({ x: b.x + dx * g * (dx > 0 ? b.width : tDoc.width), y: b.y + dy * g * (dy > 0 ? b.height : tDoc.height) }));
      const free = spots.find((p) => !tDoc.parent.tokens.some((o) => o !== tDoc && Math.abs(o.x - p.x) < g * o.width && Math.abs(o.y - p.y) < g * o.height)) ?? spots[0];
      await tDoc.update(free, { animate: false, teleport: true }).catch(() => {});
      await tDoc.actor.createEmbeddedDocuments("ActiveEffect", [effectData("Branches of the Tree: Speed 0", "icons/magic/nature/root-vine-entangle-foot-green.webp",
        ["walk", "fly", "swim", "climb", "burrow"].map((m) => [`system.attributes.movement.${m}`, "0", "override"]), { special: ["turnEnd"], seconds: 6 })]).catch(() => {});
      break;
    }
  } catch (err) { console.warn(`${MODULE_ID} | P2 turn-start rules failed`, err); }
});

// Improved Warding Flare upgrades the one Warding Flare item: its uses come back on a Short Rest (dnd5e's "sr" period
// also recovers on a Long Rest), so the sheet shows it. No second item or prompt.
async function syncWardingFlare(actor) {
  if (!isGM() || !actor?.items || !automated(actor) || !hasFeat(actor, "improved-warding-flare")) return;
  const wf = featItem(actor, "warding-flare");
  const rec = wf?.system?.uses?.recovery ?? [];
  if (!wf || !wf.system.uses?.max || rec.some((r) => r.period === "sr")) return;
  await wf.update({ "system.uses.recovery": [{ period: "sr", type: "recoverAll" }] }).catch((err) => console.warn(`${MODULE_ID} | Warding Flare recovery`, err));
}
Hooks.on("createItem", (item) => { if (item.parent instanceof Actor && ["warding-flare", "improved-warding-flare"].includes(item.system?.identifier)) syncWardingFlare(item.parent); });
Hooks.on("updateItem", (item, changes) => { if (item.parent instanceof Actor && item.system?.identifier === "warding-flare" && foundry.utils.hasProperty(changes, "system.uses")) syncWardingFlare(item.parent); });
Hooks.once("ready", () => { if (isGM()) for (const a of game.actors) if (a.type === "character") syncWardingFlare(a); });
Hooks.on("champions-guild-automation.applied", (actor) => syncWardingFlare(actor));

// ------------------------------------------------------------------ Rests
Hooks.on("dnd5e.restCompleted", async (actor, result, config) => {
  try {
    if (!actor.isOwner) return;
    const long = config?.type === "long" || result?.longRest;
    if (actor.getFlag("world", "cgaRelentlessDC")) await actor.unsetFlag("world", "cgaRelentlessDC");
    // Improved Warding Flare: Warding Flare recharges on a Short Rest too (syncWardingFlare also sets its recovery)
    if (!long && hasFeat(actor, "improved-warding-flare")) { const wfItem = featItem(actor, "warding-flare"); if (wfItem && Number(wfItem.system.uses?.spent ?? 0) > 0) await wfItem.update({ "system.uses.spent": 0 }); }
    // Cosmic Omen: even = Weal, odd = Woe
    const omen = featItem(actor, "cosmic-omen");
    if (long && omen) {
      const r = await new Roll("1d20").evaluate();
      const kind = r.total % 2 === 0 ? "weal" : "woe";
      await omen.setFlag("world", "cgaOmen", kind);
      r.toMessage({ speaker: ChatMessage.getSpeaker({ actor }), flavor: `Cosmic Omen: ${kind === "weal" ? "Weal (even) - add 1d6" : "Woe (odd) - subtract 1d6"}` });
    }
  } catch (err) { console.warn(`${MODULE_ID} | P2 rest rules failed`, err); }
});

// ------------------------------------------------------------------ Eldritch Hex: Hex also hinders saves of that ability
Hooks.on("createActiveEffect", async (effect) => {
  try {
    if (!isGM() || !(effect.parent instanceof Actor)) return;
    const m = /^Hexed (\w+)/.exec(effect.name ?? "");
    if (m && !effect.flags?.world?.cgaEldritchHex) {
      let src = effect.origin ? fromUuidSync(effect.origin) : null;
      while (src && !(src instanceof Actor)) src = src.parent;
      if (!src || !hasFeat(src, "eldritch-hex")) return;
      const abl = Object.entries(CONFIG.DND5E.abilities).find(([k, v]) => (v.label ?? "").toLowerCase() === m[1].toLowerCase() || k === m[1].toLowerCase().slice(0, 3))?.[0];
      if (!abl) return;
      await effect.update({ "flags.world.cgaEldritchHex": true, "system.changes": [...effect.toObject().system.changes,
        { key: `system.abilities.${abl}.save.roll.mode`, value: -1, type: "add", priority: 20, phase: "initial" }] });
    }
  } catch (err) { console.warn(`${MODULE_ID} | Eldritch Hex failed`, err); }
});
// Rage riders end with the Rage
Hooks.on("deleteActiveEffect", async (effect) => {
  if (!effect.flags?.world?.cgaRage || !(effect.parent instanceof Actor) || !effect.parent.isOwner) return;
  const riders = effect.parent.effects.filter((e) => e.flags?.world?.cgaRageRider);
  if (riders.length) await effect.parent.deleteEmbeddedDocuments("ActiveEffect", riders.map((e) => e.id)).catch(() => {});
});
// Invoke Duplicity: the duplicate vanishes when its effect ends
Hooks.on("deleteActiveEffect", async (effect) => {
  if (!effect.flags?.world?.cgaDuplicity || !isGM()) return;
  const owner = effect.parent?.uuid;
  for (const scene of game.scenes) {
    const dupes = scene.tokens.filter((t) => t.flags?.world?.cgaDuplicate === owner);
    if (dupes.length) await scene.deleteEmbeddedDocuments("Token", dupes.map((t) => t.id)).catch(() => {});
  }
});

// ------------------------------------------------------------------ Improved Circle Forms: in Wild Shape only
Hooks.on("dnd5e.transformActor", (original, source, data) => {
  try {
    if (!hasFeat(original, "improved-circle-forms")) return;
    const it = (data.items ?? []).find((i) => i.system?.identifier === "improved-circle-forms");
    if (!it) return;
    it.effects = (it.effects ?? []).filter((e) => !e.flags?.world?.cgaMoonForm); // Wild Shape again from a form
    it.effects.push({ _id: foundry.utils.randomID(), name: "Improved Circle Forms", img: "icons/magic/nature/wolf-paw-glow-large-green.webp", type: "base", transfer: true, disabled: false,
      system: { changes: [{ key: "system.abilities.con.bonuses.save", value: `+${Math.max(0, mod(original, "wis"))}`, type: "add", priority: 20, phase: "initial" },
        { key: "flags.midi-qol.onUseMacroName", value: "ItemMacro,postDamageRoll", type: "custom", priority: 20, phase: "initial" }] },
      flags: { world: { cgaMoonForm: true } } });
  } catch (err) { console.warn(`${MODULE_ID} | Improved Circle Forms failed`, err); }
});

// ------------------------------------------------------------------ Circle Forms / Moon Spells / Beast Spells: in Wild Shape only
// dnd5e's Wild Shape keeps Moon spells through its "subclass:circle-moon" spell list and reads @subclasses.circle-moon,
// neither of which exists without the Player's Handbook module (and the website's subclass is circle-of-the-moon), so
// a Moon Druid lost the Moon spells, the AC 13 + WIS floor and the 3 x level Temporary Hit Points. Put them back here.
const MOON_SPELLS = [[3, "cure-wounds"], [3, "moonbeam"], [3, "starry-wisp"], [5, "conjure-animals"], [7, "fount-of-moonlight"], [9, "mass-cure-wounds"]];
const wildShaping = (settings) => settings?.preset === "wildshape"
  || (settings?.keep?.has?.("class") && settings.keep.has("feats") && !settings.keep.has("self") && !settings.keep.has("spells"));
Hooks.on("dnd5e.transformActor", (original, source, data, settings) => {
  try {
    if (!wildShaping(settings) || !data?.system) return;
    const druid = classLevel(original, "druid");
    if (druid < 2) return;
    const beastSpells = druid >= 18 && (hasFeat(original, "beast-spells-druid") || hasFeat(original, "beast-spells"));
    const moon = isMoonDruid(original);
    if (!moon && !beastSpells) return;
    // Spells castable in the form (Beast Spells: all of them; Circle of the Moon Spells: the subclass list).
    const want = new Set(MOON_SPELLS.filter(([lvl]) => moon && druid >= lvl).map(([, id]) => id));
    const have = new Set((data.items ?? []).map((i) => i._id));
    const add = original.items.filter((i) => i.type === "spell" && !have.has(i.id) && (beastSpells || want.has(i.system.identifier)));
    if (add.length) {
      data.items = [...(data.items ?? []), ...add.map((i) => i.toObject())];
      data.system.attributes.spellcasting = original._source.system.attributes.spellcasting;
    }
    if (!moon) return;
    // Circle Forms: AC 13 + WIS if higher than the Beast's, and 3 x Druid level Temporary Hit Points.
    const ac = data.system.attributes.ac ??= {};
    const minAC = 13 + mod(original, "wis");
    if (minAC > Number(source.system.attributes.ac.value ?? 0) && minAC > Number(ac.flat ?? 0)) { ac.calcs = ["natural"]; ac.flat = minAC; }
    const hp = data.system.attributes.hp ??= {};
    hp.temp = Math.max(Number(hp.temp ?? 0), 3 * druid);
  } catch (err) { console.warn(`${MODULE_ID} | Circle Forms failed`, err); }
});

// ------------------------------------------------------------------ Optional-bonus effects sized to the current die
const dieBusy = new Set();
async function ensureDieEffects(actor) {
  if (!isGM() || !actor?.items || dieBusy.has(actor.uuid) || !automated(actor)) return;
  dieBusy.add(actor.uuid);
  try {
    const want = [];
    // Psi-Bolstered Knack is a button on the check's chat card now (check-boosts.js): midi's failed-check bonus only
    // showed up when the roll had a DC and spent the die even when the check still failed. "knack" below removes the
    // old effect from characters that have it.
    if ((hasFeat(actor, "maneuver-ambush") || hasFeat(actor, "ambush")) && featItem(actor, "combat-superiority")) {
      const d = `1d${superiorityDie(actor)}`;
      want.push({ key: "ambush", name: `Ambush (${d})`, img: "icons/magic/perception/silhouette-stealth-shadow.webp", changes: [
        ["flags.midi-qol.optional.cgaAmbush.label", `Ambush: spend a Superiority Die (+${d})`], ["flags.midi-qol.optional.cgaAmbush.skill.ste", d],
        ["flags.midi-qol.optional.cgaAmbush.count", "ItemUses.identifier.combat-superiority"]] });
    }
    // Peerless Skill (Lore 14): the Bardic Inspiration die on a failed check
    if (hasFeat(actor, "peerless-skill") && featItem(actor, "bardic-inspiration")) {
      const l = classLevel(actor, "bard"); const d = `1d${l >= 15 ? 12 : l >= 10 ? 10 : l >= 5 ? 8 : 6}`;
      want.push({ key: "peerless", name: `Peerless Skill (${d})`, img: "icons/skills/trades/academics-study-reading-book.webp", changes: [
        ["flags.midi-qol.optional.cgaPeerless.label", `Peerless Skill: spend Bardic Inspiration (+${d})`], ["flags.midi-qol.optional.cgaPeerless.check.fail.all", d], ["flags.midi-qol.optional.cgaPeerless.skill.fail.all", d],
        ["flags.midi-qol.optional.cgaPeerless.count", "ItemUses.identifier.bardic-inspiration"]] });
    }
    // Commanding Presence / Tactical Assessment maneuvers: the Superiority Die on those skill checks
    for (const [key, ident, label, skills] of [["presence", "commanding-presence", "Commanding Presence", ["itm", "prf", "per"]], ["assessment", "tactical-assessment", "Tactical Assessment", ["his", "inv", "ins"]]]) {
      if (!(hasFeat(actor, `maneuver-${ident}`) || hasFeat(actor, ident)) || !featItem(actor, "combat-superiority")) continue;
      const d = `1d${superiorityDie(actor)}`;
      const name = label.replace(/s/g, "");
      want.push({ key, name: `${label} (${d})`, img: "icons/skills/melee/maneuver-sword-katana-yellow.webp", changes: [
        [`flags.midi-qol.optional.cga${name}.label`, `${label}: spend a Superiority Die (+${d})`], ...skills.map((sk) => [`flags.midi-qol.optional.cga${name}.skill.${sk}`, d]),
        [`flags.midi-qol.optional.cga${name}.count`, "ItemUses.identifier.combat-superiority"]] });
    }
    for (const key of ["knack", "ambush", "peerless", "presence", "assessment"]) {
      const have = actor.effects.filter((e) => e.flags?.[MODULE_ID]?.dieEffect === key);
      const w = want.find((x) => x.key === key);
      const keep = w ? have.find((e) => e.name === w.name) : null;
      const drop = have.filter((e) => e !== keep);
      if (drop.length) await actor.deleteEmbeddedDocuments("ActiveEffect", drop.map((e) => e.id)).catch(() => {});
      if (w && !keep) await actor.createEmbeddedDocuments("ActiveEffect", [{ ...effectData(w.name, w.img, w.changes, { flags: { [MODULE_ID]: { dieEffect: key } } }) }]).catch(() => {});
    }
  } finally { dieBusy.delete(actor.uuid); }
}
for (const h of ["createItem", "deleteItem"]) Hooks.on(h, (item) => { if (item.parent instanceof Actor) ensureDieEffects(item.parent); });
Hooks.on("updateItem", (item, changes) => { if (item.parent instanceof Actor && item.type === "class" && foundry.utils.hasProperty(changes, "system.levels")) ensureDieEffects(item.parent); });
Hooks.once("ready", () => { if (isGM()) for (const a of game.actors) if (a.type === "character") ensureDieEffects(a); });
Hooks.on("champions-guild-automation.applied", (actor) => ensureDieEffects(actor));
