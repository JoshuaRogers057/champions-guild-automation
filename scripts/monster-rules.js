// Champions Guild Automation - monster features midi-qol can't express with plain effects (the Arcane Wraith of
// "A House Divided" first). Like the item rules these find the feature on the creature by identifier or name, so a
// creature already in the world works without Mass Apply.
//  - Energy Consumption: necrotic or force damage heals the creature instead (even though it's immune to them).
//    Healing past its maximum HP becomes temporary HP (temp HP don't stack: it keeps the higher amount).
//  - Spell Consumption: a successful save against a spell heals 5 HP per level of the spell (the slot it was cast
//    with); past its maximum HP the rest becomes temporary HP.
//  - Magic Resistance: Advantage on saves against spells and magical effects (midi-qol's magicResistance flag). Any NPC
//    whose Magic Resistance feature says so gets it.
//  - Arcane Strike: a spellcaster it hits may spend one spell slot (Pact slots too) to cut the damage by 5 per slot
//    level. Their player is asked (the GM when no owner is online); no action needed.
//  - Spell Shattering: when a hostile creature within 30 ft casts a spell, the GM may spend the creature's Reaction and
//    one of its 3 daily uses for an Intelligence check against DC 10 + the slot level (cantrips count as 1), with
//    Advantage against Necromancy and healing spells. On a success the spell fails; the slot is still spent. Only
//    the casting itself can be shattered, not a concentration spell's later damage or saves.
//  - CAT listing: the CGA: Monster Features pack holds each automated creature's features (2024, matched to the
//    creature by flags.cat.automation.monsterIdentifier). CAT matches an item by its stored identifier and ruleset, so
//    a creature the pack covers is switched to 2024 and its blank identifiers filled from the item names (an
//    adventure's creatures are often 2014 with blank identifiers). The rules above work either way.
import { MODULE_ID, askOwner, askChoice, edgeDistance, reduceDamage, gmRollCheck } from "./main.js";
import { canReact, useReaction, say, chg, tokenOf, isGM, spendUse, PASSIVES, refreshPassives } from "./item-rules.js";

const slug = (s) => String(s ?? "").toLowerCase().replace(/[’']/g, "").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
const esc = (s) => foundry.utils.escapeHTML(String(s ?? ""));
// The feature by identifier or name; a name may carry a suffix ("Spell Shattering (3/Day)" -> spell-shattering-3-day).
const nameIs = (item, ident) => { const s = slug(item?.name); return s === ident || s.startsWith(`${ident}-`); };
const featOf = (actor, ident) => actor?.items?.find((i) => i.system?.identifier === ident || nameIs(i, ident));
const descOf = (item) => String(item?.system?.description?.value ?? "");
const hpOf = (actor) => actor?.system?.attributes?.hp ?? {};
const maxHP = (actor) => Number(hpOf(actor).effectiveMax ?? hpOf(actor).max ?? 0);
const ordinal = (n) => `${n}${n === 1 ? "st" : n === 2 ? "nd" : n === 3 ? "rd" : "th"}`;
const castLevel = (wf) => Number(wf?.castData?.castLevel ?? wf?.spellLevel ?? wf?.item?.system?.level ?? 0);
async function gmUpdateActor(actor, updates) {
  try { if (actor.isOwner) return await actor.update(updates); } catch (err) {}
  return MidiQOL.socket().executeAsGM("updateActor", { actorUuid: actor.uuid, updates }).catch(() => {});
}
// Split `amount` of absorbed energy into healing (up to max HP) and temporary HP (the rest; temp HP don't stack).
function absorb(hp, temp, max, amount) {
  const heal = Math.max(0, Math.min(amount, max - hp));
  const extra = amount - heal;
  return { hp: hp + heal, temp: Math.max(temp, extra), heal, extra };
}
function absorbText(name, res, what) {
  const parts = [];
  if (res.heal) parts.push(`regains ${res.heal} HP`);
  if (res.extra) parts.push(res.temp > res.extra ? `keeps its ${res.temp} temporary HP (the ${res.extra} don't stack)` : `gains ${res.extra} temporary HP`);
  return `${esc(name)} ${what} and ${parts.join(" and ") || "is already full"}.`;
}

// ------------------------------------------------------------------ Energy Consumption (necrotic / force heal it)
const ENERGY = ["necrotic", "force"];
// The necrotic/force damage the creature would take without its immunity (saves, other modifications still count).
function energyDamage(actor, ditem) {
  const raw = (ditem.damages ?? ditem.rawDamageDetail ?? []).filter((d) => ENERGY.includes(d.type) && (d.value ?? 0) > 0);
  if (!raw.length) return 0;
  try {
    const opts = { ...(ditem.options ?? ditem.calcDamageOptions ?? {}) };
    opts.ignore = { ...(opts.ignore ?? {}), immunity: new Set(ENERGY) };
    const calc = actor.calculateDamage(raw, opts);
    if (Array.isArray(calc)) return Math.max(0, Math.floor(calc.filter((d) => ENERGY.includes(d.type)).reduce((s, d) => s + Math.max(0, d.value ?? 0), 0)));
  } catch (err) { console.warn(`${MODULE_ID} | Energy Consumption damage calc failed`, err); }
  return Math.floor(raw.reduce((s, d) => s + d.value, 0) * Number(ditem.options?.multiplier ?? 1));
}
Hooks.on("midi-qol.preTargetDamageApplication", (token, { ditem }) => {
  try {
    const actor = tokenOf(token)?.actor;
    if (!ditem || !featOf(actor, "energy-consumption")) return;
    const energy = energyDamage(actor, ditem);
    if (energy <= 0) return;
    reduceDamage(ditem, energy, ENERGY); // a copy without the immunity would otherwise still take it
    // midi-qol works out the HP change from the damage list itself (not newHP/hpDamage), netting healing against the
    // hit's other damage: add the absorbed energy as healing, and any overflow past max HP as temporary HP.
    const list = ditem.calculatedDamages ?? ditem.damageDetail;
    if (!Array.isArray(list)) return;
    const hp = hpOf(actor), cur = Number(ditem.oldHP ?? hp.value ?? 0), temp = Number(ditem.oldTempHP ?? hp.temp ?? 0);
    const skip = (d) => ["temphp", "healing", "midi-none", "vitality", "maximum"].includes(d.type) || d.active?.absorption;
    const other = list.reduce((s, d) => s + (skip(d) ? 0 : Math.max(0, Number(d.value ?? 0))), 0);
    const net = other - energy;
    list.push({ type: "healing", value: -energy, properties: new Set(), active: {} });
    if (net >= 0) {
      say(actor, `<strong>Energy Consumption:</strong> ${esc(actor.name)} absorbs ${energy} necrotic/force damage, offsetting the rest of the hit.`);
      return;
    }
    const res = absorb(cur, temp, maxHP(actor), -net);
    if (res.temp > temp) list.push({ type: "temphp", value: res.temp, properties: new Set(), active: {} });
    ditem.newHP = res.hp; ditem.hpDamage = cur - res.hp;
    ditem.newTempHP = res.temp; ditem.tempDamage = temp - res.temp;
    ditem.totalDamage = 0;
    say(actor, `<strong>Energy Consumption:</strong> ${absorbText(actor.name, res, `absorbs ${energy} necrotic/force damage`)}`);
  } catch (err) { console.warn(`${MODULE_ID} | Energy Consumption failed`, err); }
});

// ------------------------------------------------------------------ Spell Consumption (a saved spell heals it)
Hooks.on("midi-qol.RollComplete", async (workflow) => {
  try {
    if (workflow?.item?.type !== "spell" || !workflow.saves?.size) return;
    const level = castLevel(workflow);
    if (level < 1) return;
    for (const t of workflow.saves) {
      const actor = tokenOf(t)?.actor;
      if (!actor || actor === workflow.actor || !featOf(actor, "spell-consumption") || Number(hpOf(actor).value ?? 0) <= 0) continue;
      const res = absorb(Number(hpOf(actor).value ?? 0), Number(hpOf(actor).temp ?? 0), maxHP(actor), 5 * level);
      const upd = {};
      if (res.heal) upd["system.attributes.hp.value"] = res.hp;
      if (res.temp !== Number(hpOf(actor).temp ?? 0)) upd["system.attributes.hp.temp"] = res.temp;
      if (Object.keys(upd).length) await gmUpdateActor(actor, upd);
      say(actor, `<strong>Spell Consumption:</strong> ${absorbText(actor.name, res, `resists ${esc(workflow.item.name)} (level ${level})`)}`);
    }
  } catch (err) { console.warn(`${MODULE_ID} | Spell Consumption failed`, err); }
});

// ------------------------------------------------------------------ Magic Resistance (Advantage on saves vs magic)
const magicResistant = (a) => a?.type === "npc" && a.items.some((i) => nameIs(i, "magic-resistance") && /advantage/i.test(descOf(i)) && /saving throw/i.test(descOf(i)));
PASSIVES.push({ key: "magic-resistance", active: magicResistant,
  effect: { name: "Magic Resistance", img: "icons/magic/defensive/shield-barrier-glowing-triangle-magenta.webp", changes: [chg("flags.midi-qol.magicResistance.all", "1")] } });
Hooks.once("ready", () => { if (isGM()) for (const a of game.actors.filter(magicResistant)) refreshPassives(a); });
Hooks.on("createActor", (a) => { if (isGM() && magicResistant(a)) refreshPassives(a); }); // an import or a compendium drag
// An unlinked token inherits its world actor's effect; only a token whose own items differ needs its own.
const tokenOnly = (t) => !t.actorLink && magicResistant(t.actor) && !magicResistant(t.baseActor);
Hooks.on("createToken", (t) => { if (isGM() && tokenOnly(t)) refreshPassives(t.actor); });
Hooks.on("canvasReady", () => { if (isGM()) for (const t of canvas.scene?.tokens ?? []) if (tokenOnly(t)) refreshPassives(t.actor); });

// ------------------------------------------------------------------ Arcane Strike (spend a spell slot to cut the damage)
// The wraith's own Arcane Strike: its text mentions spell slots, or the creature has the wraith's other features.
const isArcaneStrike = (wf) => wf?.actor?.type === "npc" && (wf.item?.system?.identifier === "arcane-strike" || nameIs(wf.item, "arcane-strike"))
  && (/spell slot/i.test(descOf(wf.item)) || !!featOf(wf.actor, "spell-shattering") || !!featOf(wf.actor, "energy-consumption"));
function openSlots(actor) {
  const out = [];
  for (const [key, s] of Object.entries(actor?.system?.spells ?? {})) {
    const m = /^spell([1-9])$/.exec(key);
    const level = m ? Number(m[1]) : key === "pact" ? Number(s?.level ?? 0) : 0;
    if (level > 0 && Number(s?.value ?? 0) > 0 && Number(s?.max ?? 0) > 0) out.push({ key, level, left: Number(s.value), pact: key === "pact" });
  }
  return out.sort((a, b) => a.level - b.level || (a.pact ? 1 : -1));
}
Hooks.on("midi-qol.preTargetDamageApplication", async (token, { ditem, workflow }) => {
  try {
    if (!ditem || !isArcaneStrike(workflow)) return;
    const tokenDoc = tokenOf(token), target = tokenDoc?.actor;
    if (!target || !Array.from(workflow.hitTargets ?? []).some((t) => tokenOf(t) === tokenDoc)) return;
    const dmg = Number(ditem.hpDamage ?? 0) + Number(ditem.tempDamage ?? 0);
    const slots = openSlots(target);
    if (dmg <= 0 || !slots.length) return;
    const buttons = slots.map((s) => ({ action: s.key,
      label: `${s.pact ? `Pact slot, level ${s.level}` : `${ordinal(s.level)}-level slot`} (${s.left} left): -${Math.min(dmg, 5 * s.level)}` }));
    buttons.push({ action: "none", label: "Don't spend a slot", default: true });
    const pick = await askChoice(target, `Arcane Strike: ${target.name}`,
      `<p>${esc(workflow.actor.name)}'s Arcane Strike hits <strong>${esc(target.name)}</strong> for <strong>${dmg}</strong> damage. Spend one spell slot to reduce it by 5 per slot level? (No action needed.)</p>`, buttons);
    const slot = slots.find((s) => s.key === pick);
    if (!slot) return;
    const live = Number(foundry.utils.getProperty(target, `system.spells.${slot.key}.value`) ?? 0);
    if (live <= 0) return;
    await gmUpdateActor(target, { [`system.spells.${slot.key}.value`]: live - 1 });
    const cut = reduceDamage(ditem, 5 * slot.level);
    say(target, `<strong>Arcane Strike:</strong> ${esc(target.name)} spends a ${slot.pact ? `Pact (level ${slot.level})` : ordinal(slot.level) + "-level"} spell slot to take ${cut} less damage.`);
  } catch (err) { console.warn(`${MODULE_ID} | Arcane Strike failed`, err); }
});

// ------------------------------------------------------------------ Spell Shattering (Reaction: the spell fails)
const isHealingSpell = (item) => Array.from(item?.system?.activities ?? []).some((a) => a.type === "heal"
  || Array.from(a.damage?.parts ?? []).some((p) => Array.from(p.types ?? []).includes("healing")));
function wallBetween(a, b) {
  try {
    if (a.parent !== canvas.scene || !a.object || !b.object) return false;
    return !!CONFIG.Canvas.polygonBackends.sight.testCollision(a.object.center, b.object.center, { type: "sight", mode: "any" });
  } catch (err) { return false; }
}
// Only a casting counts. A spell's later effects (Spirit Guardians' save each turn, Spiritual Weapon's attack,
// Moonbeam's damage, a summon's aura) run the spell again through an activity that is automation-only or uses no slot,
// or with no slot while the caster is already concentrating on that spell.
Hooks.on("dnd5e.preUseActivity", (activity, config) => {
  if (config?.workflow && config.consume?.spellSlot === false) config.workflow._cgaNoSlot = true;
});
const concentratingOn = (actor, item) => Array.from(actor?.concentration?.items ?? []).some((i) => i.id === item.id);
function isCasting(workflow) {
  const item = workflow.item, act = workflow.activity;
  if (act?.midiProperties?.automationOnly) return false;
  if (Number(item.system.level) > 0 && act?.consumption?.spellSlot === false) return false;
  if (workflow._cgaNoSlot && concentratingOn(workflow.actor, item)) return false;
  return true;
}
Hooks.on("midi-qol.targetingComplete", async (workflow) => {
  try {
    const item = workflow?.item, caster = workflow?.actor;
    if (item?.type !== "spell" || !caster || !isCasting(workflow)) return;
    const casterTok = tokenOf(workflow.token);
    if (!casterTok?.parent) return;
    const level = Math.max(1, castLevel(workflow));
    const advantage = item.system.school === "nec" || isHealingSpell(item);
    for (const tok of casterTok.parent.tokens) {
      const actor = tok.actor;
      if (!actor || actor === caster || tok.disposition === casterTok.disposition) continue;
      const feat = featOf(actor, "spell-shattering");
      // 3 uses a day: only counted when the feature has uses set up (a hand-made copy may not).
      const limited = Number(feat?.system?.uses?.max || 0) > 0;
      if (!feat || !canReact(actor) || (limited && Number(feat.system.uses.value ?? 0) <= 0)) continue;
      if (edgeDistance(tok, casterTok, tok.parent) > 30 || wallBetween(tok, casterTok)) continue;
      const dc = 10 + level;
      if (!(await askOwner(actor, `Spell Shattering: ${actor.name}`,
        `<p><strong>${esc(caster.name)}</strong> is casting <strong>${esc(item.name)}</strong> (${castLevel(workflow) >= 1 ? `level ${level}` : "cantrip, counts as level 1"}${advantage ? item.system.school === "nec" ? ", Necromancy" : ", healing" : ""}) within 30 ft. If ${esc(actor.name)} can see the caster, use its Reaction to shatter the spell? Intelligence check DC ${dc}${advantage ? " with Advantage" : ""}${limited ? ` (${feat.system.uses.value} uses left today)` : ""}.</p>`))) continue;
      // Roll first: if the roll can't be made (a GM client still running an older version of the module), nothing
      // is spent and the spell goes ahead.
      const r = await gmRollCheck(actor, "int", dc, advantage).catch((err) => { console.warn(`${MODULE_ID} | Spell Shattering roll failed`, err); return null; });
      if (!r) {
        ui.notifications?.warn(`Spell Shattering: couldn't roll ${actor.name}'s Intelligence check. Make sure every client (GM included) has reloaded since the module was updated.`);
        continue;
      }
      if (limited) await spendUse(feat, 1);
      await useReaction(actor);
      if (!r.success) {
        say(actor, `<strong>Spell Shattering:</strong> ${esc(actor.name)} fails to shatter ${esc(caster.name)}'s ${esc(item.name)} (${r.total} vs DC ${dc}).`);
        continue; // another creature with the feature may still try
      }
      say(actor, `<strong>Spell Shattering:</strong> ${esc(actor.name)} shatters ${esc(caster.name)}'s ${esc(item.name)} (${r.total} vs DC ${dc}). The spell fails${castLevel(workflow) >= 1 && !["innate", "atwill"].includes(item.system.method) ? ", and the spell slot is still spent" : ""}.`);
      return false;
    }
  } catch (err) { console.warn(`${MODULE_ID} | Spell Shattering failed`, err); }
});

// ------------------------------------------------------------------ CAT listing: automated creatures on 2024
// The creatures the Monster Features pack covers, by CAT's monster identifier (the actor's "Match Name", or its name
// slugified - "arcane-wraith").
let coveredMonsters = null;
async function covered() {
  if (coveredMonsters) return coveredMonsters;
  const idx = await game.packs.get(`${MODULE_ID}.cga-monster-features`)?.getIndex({ fields: ["flags.cat.automation.monsterIdentifier"] }).catch(() => null);
  coveredMonsters = new Set(Array.from(idx ?? []).map((e) => e.flags?.cat?.automation?.monsterIdentifier).filter(Boolean));
  return coveredMonsters;
}
const monsterKey = (a) => a?.flags?.cat?.identifier || a?.name?.slugify?.();
async function to2024(actor) {
  try {
    if (!isGM() || actor?.type !== "npc" || !(await covered()).has(monsterKey(actor))) return;
    const items = actor.items.map((i) => {
      const u = { _id: i.id };
      if (i.system?.source && i.system.source.rules !== "2024") u["system.source.rules"] = "2024";
      if (!i.system?.identifier) u["system.identifier"] = i.name.slugify({ strict: true });
      return u;
    }).filter((u) => Object.keys(u).length > 1);
    if (actor.system?.source && actor.system.source.rules !== "2024") await actor.update({ "system.source.rules": "2024" });
    if (items.length) await actor.updateEmbeddedDocuments("Item", items);
    if (items.length) console.log(`${MODULE_ID} | ${actor.name}: ${items.length} item(s) set to the 2024 rules for CAT`);
  } catch (err) { console.warn(`${MODULE_ID} | couldn't set ${actor?.name} to 2024`, err); }
}
const unlinkedTokens = (scene) => Array.from(scene?.tokens ?? []).filter((t) => !t.actorLink && t.actor);
Hooks.once("ready", async () => {
  if (!isGM()) return;
  for (const a of game.actors.filter((x) => x.type === "npc")) await to2024(a);
  for (const t of unlinkedTokens(canvas.scene)) await to2024(t.actor);
});
Hooks.on("createActor", (a) => to2024(a));
Hooks.on("createToken", (t) => { if (!t.actorLink) to2024(t.actor); });
Hooks.on("canvasReady", async () => { if (isGM()) for (const t of unlinkedTokens(canvas.scene)) await to2024(t.actor); });
