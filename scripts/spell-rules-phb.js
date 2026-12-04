// Champions Guild Automation - rules for Player's Handbook spells that the CGA spell items can't do on their own.
// Keyed on the spell's identifier.
//  - Shield of Faith: cast with nothing targeted, it goes on the caster.
//  - Darkness: Devil's Sight and Truesight see through it, so the area's Blinded isn't put on those creatures.
//  - Laeral's Silver Lance: the Line starts at the caster, who is never one of its targets.
import { MODULE_ID } from "./main.js";
import { tokenOf, isGM } from "./item-rules.js";

const spellIdent = (activity) => activity?.item?.type === "spell" ? activity.item.system?.identifier : null;

// ------------------------------------------------------------------ Shield of Faith: yourself when nothing is targeted
const SELF_IF_UNTARGETED = new Set(["shield-of-faith"]);
Hooks.on("midi-qol.preTargeting", ({ activity, token }) => {
  try {
    if (!SELF_IF_UNTARGETED.has(spellIdent(activity)) || game.user.targets.size) return;
    const me = token ?? activity.actor?.getActiveTokens?.()[0];
    (me?.object ?? me)?.setTarget?.(true, { releaseOthers: true, groupSelection: false });
  } catch (err) { console.warn(`${MODULE_ID} | self-target failed`, err); }
});

// ------------------------------------------------------------------ Darkness: Devil's Sight and Truesight see through it
const seesInMagicalDarkness = (actor) => Number(actor?.system?.attributes?.senses?.ranges?.truesight ?? 0) > 0
  || actor?.items?.some((i) => i.system?.identifier === "devils-sight" || /devil'?s sight/i.test(i.name ?? ""));
Hooks.on("createActiveEffect", async (effect) => {
  try {
    if (!isGM() || !effect.flags?.[MODULE_ID]?.darkness || !(effect.parent instanceof Actor)) return;
    if (seesInMagicalDarkness(effect.parent)) await effect.delete();
  } catch (err) { console.warn(`${MODULE_ID} | Darkness sight check failed`, err); }
});

// ------------------------------------------------------------------ Laeral's Silver Lance: not the caster
// midi reads the targets again before the saves, so the caster is taken out at both points (and un-targeted).
const NOT_THE_CASTER = new Set(["laerals-silver-lance"]);
function dropCaster(workflow, reset) {
  try {
    if (!NOT_THE_CASTER.has(spellIdent(workflow?.activity)) || !workflow.token) return;
    const me = tokenOf(workflow.token);
    me?.object?.isTargeted && me.object.setTarget(false, { releaseOthers: false, groupSelection: false });
    const all = Array.from(workflow.targets ?? []);
    const mine = all.filter((t) => tokenOf(t) === me);
    if (!mine.length) return;
    if (reset) return workflow.setTargets?.(new Set(all.filter((t) => tokenOf(t) !== me)));
    for (const set of [workflow.targets, workflow.hitTargets, workflow.hitTargetsEC, workflow.failedSaves]) {
      for (const t of mine) { set?.delete?.(t); set?.delete?.(me); }
    }
  } catch (err) { console.warn(`${MODULE_ID} | Silver Lance targets failed`, err); }
}
Hooks.on("midi-qol.targetingComplete", (workflow) => dropCaster(workflow, true));
Hooks.on("midi-qol.preCheckSaves", (workflow) => dropCaster(workflow, false));
