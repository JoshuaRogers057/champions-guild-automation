// Champions Guild Automation - rules for Player's Handbook spells that the CGA spell items can't do on their own.
// Keyed on the spell's identifier.
//  - Shield of Faith: cast with nothing targeted, it goes on the caster.
//  - Spell areas placed on the map stay visible to everyone (Foundry's default region visibility hides them).
//  - A Concentration whose duration runs out is ended, so the spell's area and its effects go with it.
//  - Darkness: Devil's Sight and Truesight see through it, so the area's Blinded isn't put on those creatures, nor on
//    a creature immune to Blinded, nor on a Shadow Sorcerer in Darkness of their own (Power of Shadow: Eyes of the Dark).
//  - Laeral's Silver Lance: the Line starts at the caster, who is never one of its targets.
//  - Spiritual Weapon: the spectral force gets a 20 ft speed, and its action is a plain Attack.
//  - Moonbeam: a "Move Moonbeam" feature while it lasts; the beam's save comes once per creature per turn.
import { MODULE_ID, turnKey } from "./main.js";
import { tokenOf, isGM } from "./item-rules.js";
import { grantControl, registerControl, dropControls, updateRegion } from "./spell-controls.js";
import { pickPointHere } from "./teleport.js";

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
// Eyes of the Dark: "if a spell you cast creates an area of Darkness, you can see normally through that spell's Darkness."
const eyesOfTheDark = (actor) => actor?.items?.some((i) => i.type === "feat" && (i.system?.identifier === "power-of-shadow" || /^(power of shadow|eyes of the dark)$/i.test(i.name ?? "")));
// The area's effect comes from the map region's behavior; the region keeps the spell that made it.
function casterOf(effect) {
  try {
    const o = effect.origin ? fromUuidSync(effect.origin) : null;
    if (o instanceof Actor) return o;
    const region = o?.documentName === "RegionBehavior" ? o.parent : o?.documentName === "Region" ? o : null;
    const src = region ? region.flags?.dnd5e?.item ?? region.flags?.["midi-qol"]?.actorUuid : null;
    if (src) { const d = fromUuidSync(src); return d instanceof Actor ? d : d?.actor ?? null; }
    return o?.actor ?? o?.parent?.actor ?? null;
  } catch (err) { return null; }
}
Hooks.on("createActiveEffect", async (effect) => {
  try {
    if (!isGM() || !effect.flags?.[MODULE_ID]?.darkness || !(effect.parent instanceof Actor)) return;
    const own = eyesOfTheDark(effect.parent) && casterOf(effect) === effect.parent;
    if (own || seesInMagicalDarkness(effect.parent)) await effect.delete();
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

// ------------------------------------------------------------------ Spiritual Weapon: a 20 ft speed and a plain Attack
// dnd5e's spectral force has no speed and one "Move and Attack". It gets a 20 ft speed (flying, hovering; walking too, so
// the token ruler measures it whichever way it's dragged) and the action is just "Attack": as the Bonus Action on later
// turns, drag the weapon up to 20 ft, then use its Attack.
Hooks.on("dnd5e.preSummonToken", (activity, profile, data) => {
  try {
    if (activity?.item?.system?.identifier !== "spiritual-weapon" || !data?.actorUpdates) return;
    Object.assign(data.actorUpdates, { "system.attributes.movement.walk": 20, "system.attributes.movement.fly": 20, "system.attributes.movement.hover": true });
    const attack = data.actor?.items?.find((i) => i.system?.identifier === "move-and-attack" || /move and attack/i.test(i.name ?? ""));
    if (!attack) return;
    const items = data.actorUpdates.items ?? (data.actorUpdates.items = []);
    let upd = items.find((u) => u._id === attack.id);
    if (!upd) items.push(upd = { _id: attack.id });
    Object.assign(upd, { name: "Attack", "system.description.value": "<p>As a Bonus Action on your later turns, move the weapon up to 20 feet (drag its token) and make this melee spell attack against a creature within 5 feet of it. On a hit, the target takes Force damage equal to 1d8 plus your spellcasting ability modifier (+1d8 for each slot level above 2).</p>" });
  } catch (err) { console.warn(`${MODULE_ID} | Spiritual Weapon setup failed`, err); }
});

// ------------------------------------------------------------------ Moonbeam: Move Moonbeam, and one save a turn
// While the beam lasts the caster has a "Move Moonbeam" feature (in their favorites): a Magic action on a later turn,
// click where the beam's centre goes, within 60 ft of where it is. A creature the beam moves into makes the save (midi's
// region rule runs it); a creature makes this save only once per turn, however often it's caught.
const MOONBEAM = "move-moonbeam";
const regionSpell = (region) => { try { const i = fromUuidSync(region?.flags?.dnd5e?.item ?? ""); return i?.system ? i : null; } catch (err) { return null; } };
// The region is made before the caster's Concentration is linked to it, so this runs on its later update too.
async function moonbeamControl(region, userId) {
  try {
    if (userId !== game.user.id || regionSpell(region)?.system?.identifier !== "moonbeam") return;
    const spell = regionSpell(region), caster = spell.actor;
    const effect = fromUuidSync(region.flags.dnd5e.dependentOn ?? "");
    if (!caster || !(effect instanceof ActiveEffect) || effect.parent !== caster) return;
    await grantControl(caster, { key: MOONBEAM, name: "Move Moonbeam", img: spell.img, activation: "action", condition: "Magic action on a later turn",
      description: "<p>From your <em>Moonbeam</em>: as a Magic action on a later turn, move the beam up to 60 feet (click where its centre goes). A creature the beam moves into makes the Constitution save (once per turn). This goes away when the spell ends.</p>",
      effect, data: { region: region.uuid, castTurn: turnKey() } });
  } catch (err) { console.warn(`${MODULE_ID} | Move Moonbeam setup failed`, err); }
}
Hooks.on("createRegion", (region, options, userId) => moonbeamControl(region, userId));
Hooks.on("updateRegion", (region, changes, options, userId) => { if (foundry.utils.hasProperty(changes, "flags.dnd5e.dependentOn")) moonbeamControl(region, userId); });
registerControl(MOONBEAM, async (item, data) => {
  const caster = item.actor, region = fromUuidSync(data.region ?? "");
  if (!region) { ui.notifications.warn("Moonbeam: the beam is gone."); return dropControls(caster, MOONBEAM, item.flags[MODULE_ID].spellControl.effect); }
  if (region.parent !== canvas.scene) return void ui.notifications.warn("Moonbeam: view the scene the beam is on to move it.");
  if (game.combat?.started) {
    const c = game.combat.combatant;
    if (c?.actor?.uuid !== caster.uuid && c?.actorId !== caster.id) return void ui.notifications.warn("Moonbeam: you can move the beam on your turn.");
    if (data.castTurn === turnKey()) return void ui.notifications.warn("Moonbeam: you can move the beam on your later turns, not the turn you cast it.");
  }
  const shape = region.shapes[0];
  if (!shape) return;
  const g = canvas.grid.size, from = { x: shape.x, y: shape.y };
  const pos = await pickPointHere({ from, feet: 60, squares: 2, label: "Moonbeam", verb: "Move the beam", unoccupied: false });
  if (!pos) return;
  const to = { x: pos.x + g, y: pos.y + g };
  const shapes = region.shapes.map((s) => ({ ...(s.toObject?.() ?? s), x: (s.x ?? 0) + to.x - from.x, y: (s.y ?? 0) + to.y - from.y }));
  await updateRegion(region, { shapes });
  ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor: caster }), content: `<p><strong>Moonbeam:</strong> ${foundry.utils.escapeHTML(caster.name)} moves the beam (Magic action). A creature it moves into makes the Constitution save.</p>` });
});
// One save a turn: the beam's save is skipped for a creature that already made it this turn.
const beamSaved = new Map(); // "region-or-spell|token" -> turn key
Hooks.on("midi-qol.preambleComplete", (workflow) => {
  try {
    const act = workflow?.activity;
    if (act?.item?.system?.identifier !== "moonbeam" || !act.midiProperties?.automationOnly) return;
    const key = turnKey(), base = act.item.uuid;
    const fresh = Array.from(workflow.targets ?? []).filter((t) => beamSaved.get(`${base}|${t.document?.uuid ?? t.uuid}`) !== key);
    if (!fresh.length) return false;
    for (const t of fresh) beamSaved.set(`${base}|${t.document?.uuid ?? t.uuid}`, key);
    if (fresh.length !== workflow.targets.size) workflow.targets = new Set(fresh);
  } catch (err) { console.warn(`${MODULE_ID} | Moonbeam once-a-turn check failed`, err); }
});
