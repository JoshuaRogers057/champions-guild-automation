// Champions Guild Automation - the conditions and Dodge affect rolls by themselves (2024 rules), however they got onto the
// creature: the Token HUD, a spell's effect, a monster's attack, another module. Neither dnd5e nor midi-qol's default
// settings do this for attack rolls. What dnd5e already does is left to it (Poisoned checks, Restrained and Dodge on
// DEX saves, Exhaustion, speeds), and so is what midi does from vision (Invisible).
//  - Attacks against: Paralyzed, Petrified, Restrained, Stunned, Unconscious and Blinded grant Advantage; Prone grants it
//    within 5 ft and Disadvantage beyond; a Dodging creature that sees the attacker grants Disadvantage.
//  - Attacks by: Prone, Restrained, Poisoned, Blinded, Frightened (while the source is in line of sight) and Grappled
//    (against anyone but the grappler) have Disadvantage.
//  - Hits from within 5 ft on a Paralyzed or Unconscious creature are critical hits.
//  - Paralyzed, Petrified, Stunned and Unconscious creatures fail STR and DEX saves.
//  - Frightened: Disadvantage on ability checks while the source is in line of sight.
//  - Charmed: attacking or damaging the charmer asks first.
//  - Dodge put on from the Token HUD ends at the start of the creature's next turn.
// Advantage from several sources doesn't add up, so this is harmless next to midi-qol's own condition rules or another
// module that does the same.
import { MODULE_ID, edgeDistance } from "./main.js";

const SETTING = "conditionsAffectRolls";
Hooks.once("init", () => game.settings.register(MODULE_ID, SETTING, {
  name: "Conditions affect rolls",
  hint: "Conditions and Dodge give Advantage, Disadvantage, failed saves and critical hits by themselves, however they were applied (2024 rules). Turn off if you use another module for this.",
  scope: "world", config: true, type: Boolean, default: true, requiresReload: true
}));
const on = () => game.settings.get(MODULE_ID, SETTING);
const tokenDoc = (t) => t?.document ?? t;

/** Is the creature affected by this condition (and not immune to it)? */
export function hasCondition(actor, status) {
  return !!actor?.statuses?.has(status) && !actor.system?.traits?.ci?.value?.has?.(status);
}
const isProne = (actor) => hasCondition(actor, "prone") || hasCondition(actor, "unconscious");
// dnd5e works out whether Dodge still counts (not while Incapacitated or at Speed 0).
// At Speed 0 only if it has a Speed to lose: many monsters made by hand have none filled in.
function isDodging(actor) {
  if (!actor?.hasConditionEffect?.("dexteritySaveAdvantage")) return false;
  const speeds = (s) => Object.values(s?.attributes?.movement?.speeds ?? {}).map(Number).filter((n) => n > 0).length;
  return speeds(actor.system) > 0 || speeds(actor._source.system) === 0;
}

/** Feet between two tokens, edge to edge (5 = adjacent), counting height. */
export function feetBetween(a, b) {
  a = tokenDoc(a); b = tokenDoc(b);
  return Math.max(edgeDistance(a, b, a.parent), Math.abs(Number(a.elevation ?? 0) - Number(b.elevation ?? 0)));
}
// No token vision on the scene (or no token drawn): everyone counts as seen.
function sees(from, to) {
  try { return from?.object && to?.object ? MidiQOL.canSee(from.object, to.object) !== false : true; } catch (err) { return true; }
}
function inLineOfSight(a, b) {
  try { return !CONFIG.Canvas.polygonBackends.sight.testCollision(a.object.center, b.object.center, { type: "sight", mode: "any" }); } catch (err) { return true; }
}
const blindsight = (actor, feet) => Number(actor?.system?.attributes?.senses?.ranges?.blindsight ?? 0) >= feet;

/** The tokens on `scene` that put this condition on the actor, as far as its effects tell. */
export function conditionSources(actor, status, scene) {
  const out = new Set();
  for (const e of actor.allApplicableEffects?.() ?? actor.effects) {
    if (e.disabled || !e.statuses?.has(status)) continue;
    const id = e.flags?.cat?.grapple?.tokenId;
    if (id && scene.tokens.get(id)) { out.add(scene.tokens.get(id)); continue; }
    const o = e.system?.origin ?? {};
    for (const uuid of [e.origin, o.item, o.activity, o.actor, o.effect]) {
      if (typeof uuid !== "string" || uuid.startsWith("Compendium.")) continue;
      let doc = null;
      try { doc = fromUuidSync(uuid, { strict: false }); } catch (err) {}
      while (doc && !(doc instanceof Actor)) doc = doc instanceof TokenDocument ? doc.actor : doc.parent ?? doc.item ?? null;
      if (!doc || doc === actor) continue;
      for (const t of scene.tokens) if (t.actor === doc || t.actor?.uuid === doc.uuid) out.add(t);
      break;
    }
  }
  return [...out];
}

/**
 * What the conditions of both creatures do to an attack.
 * @returns {{advantage: string[], disadvantage: string[]}}  The reasons, for the roll's attribution.
 */
export function attackModifiers(attacker, target, { ability } = {}) {
  const advantage = [], disadvantage = [], a = attacker?.actor, t = target?.actor;
  if (!a || !t || a === t) return { advantage, disadvantage };
  const feet = feetBetween(attacker, target);
  for (const [status, label] of [["paralyzed", "Paralyzed"], ["petrified", "Petrified"], ["restrained", "Restrained"], ["stunned", "Stunned"], ["unconscious", "Unconscious"]]) {
    if (hasCondition(t, status)) advantage.push(`${label} target`);
  }
  if (hasCondition(t, "blinded") && !blindsight(t, feet)) advantage.push("Blinded target");
  if (isProne(t)) (feet <= 5 ? advantage : disadvantage).push(feet <= 5 ? "Prone target within 5 ft" : "Prone target beyond 5 ft");
  if (isDodging(t) && !hasCondition(t, "blinded") && sees(target, attacker)) disadvantage.push("Target is dodging");
  if (isProne(a)) disadvantage.push("Prone");
  if (hasCondition(a, "restrained")) disadvantage.push("Restrained");
  if (hasCondition(a, "blinded") && !blindsight(a, feet)) disadvantage.push("Blinded");
  if (hasCondition(a, "poisoned")) disadvantage.push("Poisoned");
  else if (a.hasConditionEffect?.("attackDisadvantage")) disadvantage.push("Condition");
  if (ability && CONFIG.DND5E.abilities[ability]?.type === "physical" && a.hasConditionEffect?.("physicalAttackDisadvantage")) disadvantage.push("Heavily encumbered");
  if (hasCondition(a, "frightened") && fearInSight(attacker)) disadvantage.push("Frightened");
  if (hasCondition(a, "grappled")) {
    const by = conditionSources(a, "grappled", attacker.parent);
    // Put on by hand, nothing tells who the grappler is: it's taken to be one of the creatures next to the attacker.
    if (by.length ? !by.includes(target) : feet > 5) disadvantage.push("Grappled");
  }
  return { advantage, disadvantage };
}
function fearInSight(token) {
  // Fear of a place, not of a creature (Symbol's glyph): it has to be in sight too. The plain condition
  // that comes with a spell's effect has no origin and says nothing about where the fear comes from.
  const places = token.actor.effects.filter((e) => !e.disabled && e.statuses?.has("frightened") && e.origin).map((e) => e.flags?.[MODULE_ID]?.fearPoint ?? null);
  if (places.length && places.every(Boolean)) return places.some((p) => {
    try { return p.sceneId !== token.parent.id || !CONFIG.Canvas.polygonBackends.sight.testCollision(token.getCenterPoint?.() ?? token.object.center, p, { type: "sight", mode: "any" }); } catch (err) { return true; }
  });
  const by = conditionSources(token.actor, "frightened", token.parent);
  return !by.length || by.some((s) => inLineOfSight(token, s));
}

Hooks.on("midi-qol.preAttackRollConfig", async (workflow) => {
  try {
    if (!on()) return;
    const tr = workflow?.attackRollModifierTracker, target = tokenDoc(Array.from(workflow?.targets ?? [])[0]);
    const attacker = tokenDoc(workflow?.rangeDetails?.attackingToken ?? workflow?.token);
    if (!tr || !target || !attacker?.parent || attacker.parent !== target.parent) return;
    const own = attacker.actor === workflow.actor ? attacker : tokenDoc(workflow.token) ?? attacker;
    const { advantage, disadvantage } = attackModifiers(own === attacker ? attacker : own, target, { ability: workflow.activity?.ability });
    // An attack made from somewhere else (Spiritual Weapon, a familiar): Prone counts from there.
    if (own !== attacker && isProne(target.actor)) {
      for (const list of [advantage, disadvantage]) { const i = list.findIndex((x) => x.startsWith("Prone target")); if (i >= 0) list.splice(i, 1); }
      (feetBetween(attacker, target) <= 5 ? advantage : disadvantage).push("Prone target");
    }
    for (const label of advantage) tr.advantage?.add?.(`cga-${label}`, label);
    for (const label of disadvantage) tr.disadvantage?.add?.(`cga-${label}`, label);
  } catch (err) { console.warn(`${MODULE_ID} | condition rules failed`, err); }
});

// ------------------------------------------------------------------ saves and critical hits
// Set while the actor is prepared, like an effect on it would: dnd5e and midi-qol then do the rest.
const FAILS = ["paralyzed", "petrified", "stunned", "unconscious"];
Hooks.once("setup", () => {
  if (!globalThis.libWrapper) return console.warn(`${MODULE_ID} | libWrapper missing: conditions won't affect saves`);
  libWrapper.register(MODULE_ID, "dnd5e.dataModels.actor.CommonTemplate.prototype.prepareAbilities", function (wrapped, ...args) {
    try {
      const actor = this.parent;
      if (actor instanceof Actor && on()) {
        if (FAILS.some((s) => hasCondition(actor, s))) for (const id of ["str", "dex"]) {
          const roll = this.abilities?.[id]?.save?.roll;
          if (roll) roll.fail = true;
        }
        if (hasCondition(actor, "paralyzed") || hasCondition(actor, "unconscious")) {
          const now = Number(foundry.utils.getProperty(actor.flags, "midi-qol.grants.critical.range"));
          if (!(now > 5)) foundry.utils.setProperty(actor.flags, "midi-qol.grants.critical.range", "5");
        }
      }
    } catch (err) { console.warn(`${MODULE_ID} | condition rules failed`, err); }
    return wrapped(...args);
  }, "WRAPPER");
});

// ------------------------------------------------------------------ Frightened: ability checks
Hooks.on("dnd5e.preRollAbilityCheck", (config) => {
  try {
    const actor = config?.subject;
    if (!(actor instanceof Actor) || !on() || !hasCondition(actor, "frightened")) return;
    const token = tokenDoc(actor.token ?? actor.getActiveTokens?.()[0]);
    if (token?.parent && !fearInSight(token)) return;
    for (const roll of config.rolls ?? []) (roll.options ??= {}).disadvantage = true;
  } catch (err) { console.warn(`${MODULE_ID} | Frightened check failed`, err); }
});

// ------------------------------------------------------------------ Charmed
Hooks.on("midi-qol.targetingComplete", async (workflow) => {
  try {
    const actor = workflow?.actor, act = workflow?.activity, me = tokenDoc(workflow?.token);
    if (!on() || !actor || !me?.parent || !hasCondition(actor, "charmed")) return;
    if (!act?.attack && !act?.damage?.parts?.length) return;
    const by = conditionSources(actor, "charmed", me.parent);
    const charmer = Array.from(workflow.targets ?? []).map(tokenDoc).find((t) => by.includes(t));
    if (!charmer) return;
    const esc = foundry.utils.escapeHTML;
    const go = await foundry.applications.api.DialogV2.confirm({ window: { title: "Charmed" }, rejectClose: false,
      content: `<p>${esc(me.name)} is Charmed by ${esc(charmer.name)} and can't attack or harm them. Do it anyway?</p>` }).catch(() => false);
    if (!go) return false;
  } catch (err) { console.warn(`${MODULE_ID} | Charmed check failed`, err); }
});

// ------------------------------------------------------------------ Dodge ends at the start of the next turn
// Only the plain status: a spell or feature that makes a creature dodge keeps its own duration.
const plainDodge = (e) => e.statuses?.has("dodging") && e.statuses.size === 1 && !e.origin && !Object.values(e.system?.origin ?? {}).some(Boolean);
Hooks.on("updateCombat", (combat, changes) => {
  if (!("turn" in changes || "round" in changes) || !game.users.activeGM?.isSelf || !combat.started || !on()) return;
  const actor = combat.combatant?.actor, ids = actor?.effects.filter(plainDodge).map((e) => e.id) ?? [];
  if (ids.length) actor.deleteEmbeddedDocuments("ActiveEffect", ids).catch(() => {});
});
