// Champions Guild Automation - rules for Player's Handbook spells that the CGA spell items can't do on their own.
// Keyed on the spell's identifier.
//  - Shield of Faith: cast with nothing targeted, it goes on the caster.
//  - Spell areas placed on the map stay visible to everyone (Foundry's default region visibility hides them).
//  - A Concentration whose duration runs out is ended, so the spell's area and its effects go with it.
//  - Darkness: Devil's Sight and Truesight see through it, so the area's Blinded isn't put on those creatures, nor on
//    a creature immune to Blinded.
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

// ------------------------------------------------------------------ Spell areas stay on the map for everyone
// An area placed on the map (Darkness at a point, Fog Cloud, Web ...) is created with Foundry's default region
// visibility, which only shows it while the Regions layer is open: players never see it again after placing it. midi
// sets the visibility only on an emanation it places itself. Give placed areas the visibility the activity's
// region behavior asks for, or Always. They still go away with the spell (concentration or duration).
const ALWAYS = () => CONST.REGION_VISIBILITY.ALWAYS;
function areaVisibility(data) {
  const f = data?.flags ?? {};
  if (!f.dnd5e?.activity) return null; // an activity's area (placed areas don't all carry core.MeasuredTemplate)
  const rb = fromUuidSync(f.dnd5e.activity)?.regionBehavior;
  return rb?.enabled && rb.regionVisibility !== undefined ? Number(rb.regionVisibility) : ALWAYS();
}
// The activity flags can arrive after the region is created, so this is checked on creation and on updates.
async function showArea(region) {
  try {
    if (!isGM() || region.visibility !== CONST.REGION_VISIBILITY.LAYER) return;
    const want = areaVisibility(region);
    if (want !== null && want !== CONST.REGION_VISIBILITY.LAYER) await region.update({ visibility: want });
  } catch (err) { console.warn(`${MODULE_ID} | area visibility failed`, err); }
}
Hooks.on("createRegion", (region) => showArea(region));
Hooks.on("updateRegion", (region, changes) => { if (changes.flags?.dnd5e?.activity) showArea(region); });
// Areas placed before this fix (a Darkness still going when the world loads).
Hooks.once("ready", async () => {
  if (!isGM()) return;
  for (const scene of game.scenes) {
    const updates = scene.regions.filter((r) => r.visibility === CONST.REGION_VISIBILITY.LAYER)
      .map((r) => ({ r, want: areaVisibility(r) })).filter(({ want }) => want !== null && want !== CONST.REGION_VISIBILITY.LAYER)
      .map(({ r, want }) => ({ _id: r.id, visibility: want }));
    if (updates.length) await scene.updateEmbeddedDocuments("Region", updates).catch((err) => console.warn(`${MODULE_ID} | area visibility failed`, err));
  }
});

// ------------------------------------------------------------------ Concentration that runs out ends
// Foundry v14 keeps an effect whose duration has run out on the actor, switched off, instead of deleting it (unless
// DAE's Effect Expiry Action is "delete"). A Concentration left like that keeps the spell's area and everything tied to
// it (Darkness's Blinded, Grave Ground's Difficult Terrain) on the map. So a Concentration that expires is ended.
const expiredConcentration = (e) => e?.parent instanceof Actor && e.statuses?.has("concentrating") && !!e.duration?.expired;
Hooks.on("updateActiveEffect", async (effect, changes) => {
  try {
    if (!isGM() || !foundry.utils.getProperty(changes, "duration.expired") || !expiredConcentration(effect)) return;
    await effect.delete();
  } catch (err) { console.warn(`${MODULE_ID} | ending expired Concentration failed`, err); }
});
Hooks.once("ready", async () => {
  if (!isGM()) return;
  for (const a of game.actors) for (const e of a.effects.filter(expiredConcentration)) await e.delete().catch(() => {});
  for (const t of canvas?.scene?.tokens?.filter((t) => !t.actorLink && t.actor) ?? [])
    for (const e of t.actor.effects.filter(expiredConcentration)) await e.delete().catch(() => {});
});

// ------------------------------------------------------------------ Darkness: Devil's Sight and Truesight see through it
// A creature immune to Blinded doesn't get the effect either (dnd5e would drop the status, but the effect would show).
const seesInMagicalDarkness = (actor) => Number(actor?.system?.attributes?.senses?.ranges?.truesight ?? 0) > 0
  || !!actor?.system?.traits?.ci?.value?.has?.("blinded")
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
