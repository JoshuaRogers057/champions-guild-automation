// Champions Guild Automation - a critical hit doubles every die the attack deals.
//
//  - Extra damage dice our macros add to a hit (Sneak Attack, Hex, Hunter's Mark, Divine Strike, maneuvers, Eldritch
//    Smite ...): midi-qol rolls the formula a macro returns without telling the roll that the hit was critical. Here
//    it's rolled as critical damage, so midi-qol's and dnd5e's critical damage settings apply as they do to the weapon.
//    Flat bonuses (Rage, Dueling ...) aren't doubled. Works on copies characters already have.
//  - The smite spells: dnd5e doesn't let a damage or save activity crit unless told to, but every smite deals "extra
//    damage from the attack". Searing Smite's burn on later turns isn't from the attack, so it never doubles.
//  - A smite cast from the sheet, not from the Paladin's Smite prompt, doesn't know about the hit it follows, so the
//    caster's last attack this turn is remembered.
//  - Mace of Disruption's extra 2d6 is a separate roll that follows the attack's.
import { MODULE_ID, turnKey } from "./main.js";
import { isMagicItem, tokenOf } from "./item-rules.js";

const commandOf = (item) => String(item?.flags?.dae?.macro?.command ?? "");
// Did one of our macros return this? Other modules' macros usually double their own dice.
async function isOurs(workflow, macro, flavor) {
  const uuid = String(macro ?? "").split("|")[1]?.trim();
  const doc = uuid ? await fromUuid(uuid).catch(() => null) : null;
  const items = [doc instanceof Item ? doc : doc?.parent instanceof Item ? doc.parent : null, ...(workflow.actor?.items ?? [])];
  return items.some((i) => /\bcga[A-Z-]/.test(commandOf(i)) && (i.name === flavor || commandOf(i).includes(`"${flavor}"`)));
}
Hooks.once("ready", () => {
  if (!globalThis.MidiQOL?.workflowClass?.prototype?.callMacro) return void console.warn(`${MODULE_ID} | midi-qol has changed: extra damage dice won't double on a critical hit`);
  libWrapper.register(MODULE_ID, "MidiQOL.workflowClass.prototype.callMacro", async function (wrapped, item, macro, macroData, ...rest) {
    const result = await wrapped(item, macro, macroData, ...rest);
    if (macroData?.macroPass !== "DamageBonus" || !this.isCritical || !this.activity?.attack) return result;
    if (!result?.damageRoll || result instanceof Roll) return result;
    try {
      if (!(await isOurs(this, macro, result.flavor))) return result;
      const { damageRoll, damageType: type, flavor } = result;
      return await new CONFIG.Dice.DamageRoll(String(damageRoll), item?.getRollData?.() ?? this.actor.getRollData(), { type, flavor, isCritical: true }).evaluate();
    } catch (err) { console.warn(`${MODULE_ID} | critical extra damage failed`, err); return result; }
  }, "WRAPPER");
});

// ================================================================== Smites, Mace of Disruption
const SMITE = /^(banishing|blinding|divine|searing|shining|staggering|thunderous|wrathful)[ -]smite$/i;
function smiteHit(activity) {
  const item = activity?.item;
  if (item?.system?.identifier === "paladins-smite") return activity.type === "damage"; // its free Divine Smite
  if (item?.type !== "spell" || !(SMITE.test(item.system?.identifier ?? "") || SMITE.test(item.name))) return false;
  // The burn and the repeat saves happen on later turns.
  return !activity.midiProperties?.automationOnly && !(/^searing/i.test(item.name) && activity.type === "save");
}
const maceDice = (activity) => activity?.type === "damage" && isMagicItem(activity.item, "mace-of-disruption");
Hooks.on("dnd5e.preRollDamageV2", (config) => {
  if (!smiteHit(config?.subject) && !maceDice(config?.subject)) return;
  config.critical = { ...(config.critical ?? {}), allow: true };
});

const lastAttack = new Map(); // actor uuid -> { crit, targets, turn, at }
const turnNow = () => (game.combat?.started ? turnKey() : null);
Hooks.on("midi-qol.hitsChecked", (workflow) => {
  if (!workflow?.actor || !workflow.activity?.attack) return;
  lastAttack.set(workflow.actor.uuid, { crit: !!workflow.isCritical, targets: Array.from(workflow.hitTargets ?? []).map((t) => tokenOf(t)?.uuid), turn: turnNow(), at: Date.now() });
});
Hooks.on("midi-qol.preDamageRoll", (workflow, activity, config) => {
  if (!smiteHit(activity) || !workflow?.actor) return;
  const last = lastAttack.get(workflow.actor.uuid);
  lastAttack.delete(workflow.actor.uuid); // one smite per hit
  if (workflow.isCritical || !last?.crit || last.turn !== turnNow() || Date.now() - last.at > 120000) return;
  const targets = Array.from(workflow.targets ?? []).map((t) => tokenOf(t)?.uuid);
  if (targets.length && !targets.some((t) => last.targets.includes(t))) return;
  workflow.isCritical = true;
  (config.midiOptions ??= {}).isCritical = true; // midi has already copied the old answer here
});
