// Champions Guild Automation - Trickery Domain: Invoke Duplicity, Trickster's Transposition, Improved Duplicity (2024).
//
// The illusion is intangible and doesn't occupy its space, so it isn't a token: nothing can target or damage it, it has
// no turn, no vision and no bar. Its space is one flag on the cleric's "Invoke Duplicity" effect, and every client that
// can see that space draws the cleric's picture there for itself. Creating, moving or ending it is one small update.
//  - Invoke Duplicity (Bonus Action, a Channel Divinity use): click an unoccupied space you can see within 30 ft. It lasts
//    1 minute (no Concentration) and ends when you dismiss it, have the Incapacitated condition or drop to 0 Hit Points.
//  - Using the feature again while the illusion is up opens a menu instead: Move (Bonus Action, 30 ft, within 120 ft of
//    you), Move / Swap places (Trickster's Transposition), Dismiss (no action).
//  - Cast Spells: a spell whose targets are out of reach from your own space, but not from the illusion's, is cast from
//    the illusion. A ranged spell attack with an enemy next to you is too, when that avoids the Disadvantage. An
//    instantaneous area centered on you (Thunderclap ...) asks which of the two it comes from.
//  - Distract: Advantage on attack rolls against a creature that can see the illusion when both you and it are within 5 ft.
//  - Improved Duplicity (17): your and your allies' attack rolls against a creature within 5 ft of the illusion have
//    Advantage; when the illusion ends, you or a creature within 5 ft of it regains Hit Points equal to your Cleric level.
// It works on the feature by its identifier, so copies from before this version work without Mass Apply too.
import { MODULE_ID, hasFeat, askChoice, askChoiceHere, edgeDistance, isIncapacitated } from "./main.js";
import { classLevel, featItem } from "./class-rules.js";
import { pickPointHere, teleportTo } from "./teleport.js";

const FEATURE = "invoke-duplicity", SWAP = "tricksters-transposition", IMPROVED = "improved-duplicity";
const RANGE = 30, LEASH = 120;
const IMG = "icons/magic/defensive/illusion-evasion-echo-purple.webp";
const isGM = () => !!game.users.activeGM?.isSelf;
const esc = (s) => foundry.utils.escapeHTML(String(s ?? ""));
const say = (actor, html) => ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor }), content: `<p>${html}</p>` });

// ------------------------------------------------------------------ Where the illusion is
// { sceneId, x, y, width, height } (width and height in squares, like a token's) on the effect.
const spaceOf = (effect) => effect?.flags?.[MODULE_ID]?.duplicity ?? null;
const live = (effect) => !!spaceOf(effect) && !effect.disabled && !effect.duration?.expired;
const illusionOf = (actor) => actor?.effects?.find(live) ?? null;
const centreOf = (space, scene) => ({ x: space.x + (space.width * scene.grid.size) / 2, y: space.y + (space.height * scene.grid.size) / 2 });
const tokenOn = (actor, scene) => actor?.getActiveTokens?.(false, true)?.find((t) => t.parent === scene) ?? null;

// The illusions on the scene being viewed: effect uuid -> effect. Filled when the scene is drawn and kept up by the effect
// hooks, so an attack roll or a moving token never searches the actors.
const shown = new Map();
function onScene(scene) {
  return Array.from(shown.values()).filter((e) => live(e) && spaceOf(e).sceneId === scene?.id);
}

/** The middle of the actor's illusion on this scene (a spell can come from there), or null. */
export function illusionCentre(actor, scene) {
  const e = shown.size ? onScene(scene).find((x) => x.parent.uuid === actor?.uuid) : null;
  return e ? centreOf(spaceOf(e), scene) : null;
}

// ------------------------------------------------------------------ Using the feature
const channelDivinity = (actor) => {
  const all = ["channel-divinity-cleric", "channel-divinity"].map((i) => featItem(actor, i)).filter(Boolean);
  return all.find((i) => Number(i.system.uses?.value ?? 0) > 0) ?? all[0] ?? null;
};

async function bonusActionFree(actor, label) {
  if (!actor.inCombat || !MidiQOL.hasUsedBonusAction?.(actor)) return true;
  const enforce = MidiQOL.configSettings?.()?.enforceBonusActions;
  if (enforce !== "all" && enforce !== actor.type) return true;
  return !!(await foundry.applications.api.DialogV2.confirm({ window: { title: label }, rejectClose: false,
    content: `<p>${esc(actor.name)} has already used a Bonus Action this turn. Use another one anyway?</p>` }));
}
const spendBonusAction = async (actor) => {
  if (actor.inCombat && !MidiQOL.hasUsedBonusAction?.(actor)) await MidiQOL.setBonusActionUsed?.(actor);
};

function pickSpace(tok, from, verb, near = false) {
  const doc = tok.document;
  return pickPointHere({ from, feet: RANGE, squares: Math.max(1, Math.ceil(Math.max(doc.width, doc.height))), label: "Invoke Duplicity", verb,
    unoccupied: true, sightFrom: tok.center, leash: near ? { from: tok.center, feet: LEASH } : null });
}
const swapAsk = (actor) => foundry.applications.api.DialogV2.confirm({ window: { title: `Trickster's Transposition: ${actor.name}` }, rejectClose: false,
  content: "<p>Teleport, swapping places with your illusion?</p>" });

async function create(actor, feat, tok) {
  const cd = channelDivinity(actor);
  if (Number(cd?.system.uses?.value ?? 0) <= 0) return void ui.notifications.warn("Invoke Duplicity: no Channel Divinity uses left.");
  if (!(await bonusActionFree(actor, "Invoke Duplicity"))) return;
  const spot = await pickSpace(tok, tok.center, "Place the illusion");
  if (!spot) return;
  await cd.update({ "system.uses.spent": Number(cd.system.uses.spent ?? 0) + 1 });
  await spendBonusAction(actor);
  const doc = tok.document;
  const [effect] = await actor.createEmbeddedDocuments("ActiveEffect", [{
    name: "Invoke Duplicity", img: feat.img || IMG, origin: feat.uuid, transfer: false, disabled: false,
    description: "<p>Your illusion is on the map for 1 minute. Use Invoke Duplicity again to move or dismiss it.</p>",
    duration: { value: 60, units: "seconds" }, showIcon: CONST.ACTIVE_EFFECT_SHOW_ICON?.ALWAYS ?? 2,
    flags: { dae: { stackable: "noneName" },
      [MODULE_ID]: { duplicity: { sceneId: doc.parent.id, x: spot.x, y: spot.y, width: doc.width, height: doc.height, name: doc.name, ...pictureOf(doc) } } }
  }]);
  say(actor, `<strong>Invoke Duplicity:</strong> ${esc(actor.name)} creates a perfect illusion of themself for 1 minute. It can't be targeted or damaged. Use the feature again to move it (Bonus Action) or dismiss it.`);
  if (effect && hasFeat(actor, SWAP) && (await swapAsk(actor))) await swap(actor, effect, tok);
}

async function move(actor, effect, tok, { andSwap = false } = {}) {
  if (!(await bonusActionFree(actor, "Invoke Duplicity"))) return;
  const spot = await pickSpace(tok, centreOf(spaceOf(effect), tok.document.parent), "Move the illusion", true);
  if (!spot || !live(effect)) return;
  await effect.update({ [`flags.${MODULE_ID}.duplicity`]: { x: spot.x, y: spot.y } });
  await spendBonusAction(actor);
  if (andSwap) await swap(actor, effect, tok);
}

// You take the illusion's space and it takes yours. It doesn't occupy its space, so someone may be standing there.
async function swap(actor, effect, tok) {
  const doc = tok.document, scene = doc.parent, to = spaceOf(effect);
  const g = scene.grid.size, inset = 2;
  const taken = scene.tokens.find((t) => t.id !== doc.id && !t.hidden && to.x + inset < t.x + t.width * g && to.x + doc.width * g - inset > t.x
    && to.y + inset < t.y + t.height * g && to.y + doc.height * g - inset > t.y);
  if (taken) { ui.notifications.warn(`Trickster's Transposition: ${taken.name} is in the illusion's space, so you can't swap.`); return false; }
  const from = { x: doc._source.x, y: doc._source.y }; // where it stands, not where a moving token is drawn
  await teleportTo(doc, { x: to.x, y: to.y });
  await effect.update({ [`flags.${MODULE_ID}.duplicity`]: from });
  say(actor, `<strong>Trickster's Transposition:</strong> ${esc(actor.name)} swaps places with the illusion.`);
  return true;
}

let busy = false; // one click at a time: the picker and the menus wait for the player
async function useFeature(activity) {
  if (busy) return;
  busy = true;
  try {
    const actor = activity.actor, feat = activity.item, swapping = feat.system.identifier === SWAP;
    const effect = illusionOf(actor);
    const here = effect && spaceOf(effect).sceneId === canvas.scene?.id;
    const tok = tokenOn(actor, canvas.scene)?.object;
    if (!tok) return void ui.notifications.warn(`${feat.name}: ${actor.name} needs a token on the scene you're viewing.`);
    if (isIncapacitated(actor)) return void ui.notifications.warn(`${feat.name}: ${actor.name} is Incapacitated.`);
    if (swapping) {
      if (!here) return void ui.notifications.warn(`${feat.name}: you have no illusion here to swap places with.`);
      if (!(await bonusActionFree(actor, feat.name))) return;
      if (await swap(actor, effect, tok)) await spendBonusAction(actor);
      return;
    }
    if (!effect) return void await create(actor, feat, tok);
    const canSwap = here && hasFeat(actor, SWAP);
    const pick = await foundry.applications.api.DialogV2.wait({ window: { title: `Invoke Duplicity: ${actor.name}` }, rejectClose: false, position: { width: 480 },
      content: here ? "<p>Your illusion is up. What do you want to do? Moving it or swapping takes a Bonus Action; dismissing it takes no action.</p>"
        : "<p>Your illusion is on another scene. Dismiss it (no action)?</p>",
      buttons: [...(here ? [{ action: "move", label: "Move it", icon: "fa-solid fa-up-down-left-right", default: true }] : []),
        ...(canSwap ? [{ action: "moveSwap", label: "Move it, then swap", icon: "fa-solid fa-shuffle" }, { action: "swap", label: "Swap places", icon: "fa-solid fa-right-left" }] : []),
        { action: "dismiss", label: "Dismiss it", icon: "fa-solid fa-xmark", default: !here }] }).catch(() => null);
    if (!live(effect)) return; // it ended while the menu was open
    if (pick === "move") await move(actor, effect, tok);
    else if (pick === "moveSwap") await move(actor, effect, tok, { andSwap: true });
    else if (pick === "swap") { if ((await bonusActionFree(actor, "Invoke Duplicity")) && (await swap(actor, effect, tok))) await spendBonusAction(actor); }
    else if (pick === "dismiss") await effect.delete();
  } catch (err) { console.warn(`${MODULE_ID} | ${activity?.item?.name} failed`, err); }
  finally { busy = false; }
}
// Before midi-qol does anything with it: its own Concentration, target and cast steps don't apply here.
Hooks.on("midi-qol.preTargeting", ({ activity }) => {
  if (activity?.item?.type !== "feat" || ![FEATURE, SWAP].includes(activity.item.system?.identifier)) return;
  useFeature(activity);
  return false;
});

// ------------------------------------------------------------------ Drawing it (each client for itself)
function pictureOf(doc) {
  const src = (doc.ring?.enabled && doc.ring.subject?.texture) || doc.texture.src;
  return { src: foundry.helpers.media.VideoHelper.hasVideoExtension(src) ? doc.actor?.img ?? src : src, scaleX: doc.texture.scaleX ?? 1, scaleY: doc.texture.scaleY ?? 1 };
}
const drawn = new Map(); // effect uuid -> { mesh, mark, centre, mine }
function erase(uuid) {
  const d = drawn.get(uuid);
  if (!d) return;
  drawn.delete(uuid);
  for (const o of [d.mesh, d.mark]) { try { o?.parent?.removeChild(o); if (o && !o.destroyed) o.destroy({ children: true }); } catch (err) { /* the canvas took it down */ } }
}
async function draw(effect) {
  erase(effect.uuid);
  const scene = canvas.scene, space = spaceOf(effect);
  if (!canvas.ready || !live(effect) || space.sceneId !== scene.id) return;
  const g = scene.grid.size, w = space.width * g, h = space.height * g, c = centreOf(space, scene);
  const mark = new PIXI.Container();
  const ring = new PIXI.Graphics();
  ring.lineStyle(Math.max(2, g * 0.03), 0xb76bff, 0.85).drawCircle(c.x, c.y, Math.max(w, h) * 0.5);
  const name = new PIXI.Text(`${space.name ?? effect.parent.name} (illusion)`, { fontFamily: "Signika", fontSize: Math.max(12, Math.round(g * 0.17)), fill: 0xe9d5ff, stroke: 0x000000, strokeThickness: 3 });
  name.anchor.set(0.5, 0);
  name.position.set(c.x, space.y + h + 2);
  mark.addChild(ring, name);
  mark.eventMode = "none";
  (canvas.controls ?? canvas.interface).addChild(mark);
  const d = { mesh: null, mark, centre: c, mine: !!effect.parent?.isOwner };
  drawn.set(effect.uuid, d);
  look(d);
  const texture = await foundry.canvas.loadTexture(space.src, { fallback: CONST.DEFAULT_TOKEN }).catch(() => null);
  if (drawn.get(effect.uuid) !== d || !texture) return; // moved again or ended while the picture loaded
  const { PrimarySpriteMesh } = foundry.canvas.primary;
  const mesh = new PrimarySpriteMesh({ texture, name: `cgaDuplicity.${effect.id}` });
  mesh.anchor.set(0.5, 0.5);
  mesh.resize(w, h, { fit: "contain", scaleX: space.scaleX ?? 1, scaleY: space.scaleY ?? 1 });
  mesh.position.set(c.x, c.y);
  mesh.alpha = 0.7;
  mesh.tint = 0xe2ccff;
  mesh.elevation = tokenOn(effect.parent, scene)?.elevation ?? 0;
  mesh.sortLayer = foundry.canvas.groups.PrimaryCanvasGroup.SORT_LAYERS.TILES; // under the tokens
  mesh.eventMode = "none";
  canvas.primary.addChild(mesh);
  canvas.primary.sortDirty = true;
  d.mesh = mesh;
  look(d);
}
// Players see it when they can see its space (the cleric's owner and the GM always do).
function look(d) {
  const seen = d.mine || game.user.isGM || canvas.visibility.testVisibility(d.centre, { tolerance: canvas.grid.size / 4 });
  d.mark.visible = seen;
  if (d.mesh) d.mesh.visible = seen;
}
const redraw = (effect) => draw(effect).catch((err) => console.warn(`${MODULE_ID} | drawing the illusion failed`, err));
Hooks.on("sightRefresh", () => { for (const d of drawn.values()) look(d); });
Hooks.on("canvasTearDown", () => { for (const uuid of [...drawn.keys()]) erase(uuid); shown.clear(); });
Hooks.on("canvasReady", () => {
  shown.clear();
  const seen = new Set();
  for (const t of canvas.scene?.tokens ?? []) {
    if (!t.actor || seen.has(t.actor.uuid)) continue;
    seen.add(t.actor.uuid);
    const e = illusionOf(t.actor);
    if (e) { shown.set(e.uuid, e); redraw(e); }
  }
});
Hooks.on("createActiveEffect", (effect) => { if (spaceOf(effect) && effect.parent instanceof Actor) { shown.set(effect.uuid, effect); redraw(effect); } });
Hooks.on("updateActiveEffect", (effect, changes) => {
  if (!spaceOf(effect) || !(effect.parent instanceof Actor)) return;
  shown.set(effect.uuid, effect);
  if (changes.flags?.[MODULE_ID]?.duplicity || "disabled" in changes || "duration" in changes) redraw(effect);
});
Hooks.on("deleteActiveEffect", (effect) => { if (spaceOf(effect)) { shown.delete(effect.uuid); erase(effect.uuid); } });
// Deleting the whole cleric (or an unlinked cleric's token) doesn't announce its effects.
function forget(actor) { for (const [uuid, e] of shown) if (e.parent === actor) { shown.delete(uuid); erase(uuid); } }
Hooks.on("deleteActor", forget);
Hooks.on("deleteToken", (doc) => { if (shown.size && !doc.actorLink) forget(doc.actor); });

// ------------------------------------------------------------------ When it ends
// The minute is up: Foundry only switches an effect off, so it's deleted. Incapacitated, or 0 Hit Points: it ends.
Hooks.on("updateActiveEffect", (effect, changes) => {
  if (isGM() && spaceOf(effect) && (changes.disabled === true || foundry.utils.getProperty(changes, "duration.expired"))) effect.delete().catch(() => {});
});
Hooks.on("createActiveEffect", (effect) => {
  if (!isGM() || !effect.statuses?.size || !(effect.parent instanceof Actor)) return;
  const e = illusionOf(effect.parent);
  if (e && isIncapacitated(effect.parent)) e.delete().catch(() => {});
});
Hooks.on("updateActor", (actor, changes) => {
  if (!isGM() || !("value" in (changes.system?.attributes?.hp ?? {})) || Number(actor.system.attributes.hp.value) > 0) return;
  illusionOf(actor)?.delete().catch(() => {});
});
// Healing Illusion (Improved Duplicity), and the message that it's gone. The active GM's client runs this once.
Hooks.on("deleteActiveEffect", async (effect) => {
  const space = spaceOf(effect), actor = effect.parent;
  if (!space || !isGM() || !(actor instanceof Actor)) return;
  try {
    say(actor, `<strong>Invoke Duplicity:</strong> ${esc(actor.name)}'s illusion vanishes.`);
    const scene = game.scenes.get(space.sceneId);
    if (!scene || !hasFeat(actor, IMPROVED)) return;
    const { FRIENDLY, HOSTILE } = CONST.TOKEN_DISPOSITIONS;
    const me = tokenOn(actor, scene) ?? actor.getActiveTokens?.(false, true)?.[0] ?? null;
    const side = me?.disposition ?? FRIENDLY;
    const hurt = (t) => { const hp = t.actor?.system?.attributes?.hp; return Number(hp?.max) > 0 && Number(hp.value) < Number(hp.effectiveMax ?? hp.max); };
    const near = scene.tokens.filter((t) => t !== me && !t.hidden && t.disposition !== (side === HOSTILE ? FRIENDLY : HOSTILE) && hurt(t) && edgeDistance(space, t, scene) <= 5);
    const list = [...(me && hurt(me) ? [me] : []), ...near];
    if (!list.length) return;
    const amount = classLevel(actor, "cleric");
    const pick = await askChoice(actor, `Improved Duplicity: ${actor.name}`, `<p>Your illusion ends. Who regains ${amount} Hit Points (you, or a creature within 5 ft of the illusion)?</p>`,
      [...list.map((t, i) => ({ action: t.id, label: `${t.name} (${t.actor.system.attributes.hp.value}/${t.actor.system.attributes.hp.max})`, default: i === 0 })), { action: "none", label: "No one" }]);
    const t = list.find((x) => x.id === pick);
    if (t) await MidiQOL.applyTokenDamage([{ value: amount, type: "healing" }], amount, new Set([t.object ?? t]), null, new Set(), {});
  } catch (err) { console.warn(`${MODULE_ID} | Invoke Duplicity's end failed`, err); }
});

// ------------------------------------------------------------------ Casting from the illusion
// The spell's reach, measured by midi-qol from the caster (with its range bonuses). Feet, or 0 when it has none.
function reach(activity, tok, targets) {
  const r = MidiQOL.checkActivityRange(activity, tok, new Set(targets), false);
  return { ok: r.result === "normal", feet: Math.max(Number(r.range) || 0, Number(r.longRange) || 0) };
}
function fromIllusion(space, targets, feet, scene) {
  const c = centreOf(space, scene);
  return feet > 0 && targets.every((t) => {
    if (edgeDistance(space, t.document, scene) > feet) return false;
    try { return !CONFIG.Canvas.polygonBackends.move.testCollision(c, t.center, { type: "move", mode: "any" }); } catch (err) { return true; }
  });
}
const enemyNear = (tDoc, space, scene) => scene.tokens.some((t) => t.id !== tDoc.id && t.actor && !t.hidden && Number(t.actor.system.attributes?.hp?.value ?? 1) > 0
  && t.disposition * tDoc.disposition < 0 && !isIncapacitated(t.actor) && edgeDistance(space, t, scene) <= 5);
const casting = (activity) => (activity?.item?.type === "spell" ? onScene(canvas.scene).find((e) => e.parent.uuid === activity.actor?.uuid) : null);

// The usage is about to be made and the targets are known. This activity is midi's copy for this one casting, so easing
// its range and cover here changes nothing on the character.
Hooks.on("dnd5e.postUseActivity", (activity, usage) => {
  try {
    const effect = shown.size ? casting(activity) : null;
    const workflow = usage?.workflow;
    const targets = Array.from(workflow?.targets?.tokens ?? workflow?.targets ?? []).map((t) => t?.object ?? t).filter((t) => t?.document);
    if (!effect || !targets.length || activity.target?.template?.type) return;
    const scene = canvas.scene, tok = tokenOn(activity.actor, scene)?.object;
    if (!tok) return;
    const { ok, feet } = reach(activity, tok, targets);
    const space = spaceOf(effect);
    if (!fromIllusion(space, targets, feet, scene)) return;
    const pressed = activity.actionType === "rsak" && enemyNear(tok.document, tok.document, scene) && !enemyNear(tok.document, space, scene);
    if (ok && !pressed) return;
    workflow.cgaFromIllusion = effect.uuid;
    Object.assign(activity.range, { value: null, long: null, reach: null, units: "spec" });
    if (activity.midiProperties) activity.midiProperties.ignoreFullCover = true;
    say(activity.actor, `${esc(activity.actor.name)} casts <strong>${esc(activity.item.name)}</strong> from the illusion's space.`);
  } catch (err) { console.warn(`${MODULE_ID} | casting from the illusion failed`, err); }
});
// An instantaneous area centered on the caster: ask where it comes from, then put the area there as it's created.
const centred = new Map(); // activity uuid -> effect
Hooks.on("midi-qol.preTargeting", async ({ activity }) => {
  if (!shown.size) return;
  const effect = casting(activity);
  if (!effect || activity.duration?.units !== "inst" || !["self", "", null, undefined].includes(activity.range?.units) || !["radius", "squareRadius"].includes(activity.target?.template?.type)) return;
  centred.delete(activity.uuid);
  const pick = await askChoiceHere(`${activity.item.name}: ${activity.actor.name}`, "<p>Where does the spell come from?</p>",
    [{ action: "me", label: "My space", default: true }, { action: "illusion", label: "My illusion's space" }], 60);
  if (pick === "illusion" && live(effect)) centred.set(activity.uuid, effect);
});
// midi-qol ties the area to the caster's token afterwards, which would pull it back there, unless it's stationary.
Hooks.on("dnd5e.preUseActivity", (activity) => {
  if (centred.size && centred.has(activity?.uuid) && activity.target?.template) activity.target.template.stationary = true;
});
Hooks.on("preCreateRegion", (region) => {
  const uuid = region.flags?.dnd5e?.activity;
  const effect = uuid && centred.get(uuid);
  if (!effect) return;
  centred.delete(uuid);
  const space = spaceOf(effect), c = centreOf(space, region.parent);
  const shapes = region.toObject().shapes.map((s) => (s.type === "emanation" && s.base ? { ...s, base: { ...s.base, x: space.x, y: space.y } } : { ...s, x: c.x, y: c.y }));
  region.updateSource({ shapes, attachment: { token: null } });
});

// ------------------------------------------------------------------ Attack rolls
// midi-qol measured "an enemy within 5 ft" from the cleric. The spell comes from the illusion, so put that right.
function nearbyFoe(tr, near) {
  const on = !!tr.attribution?.DIS?.nearbyFoe;
  if (near && !on) tr.disadvantage.add("nearbyFoe", "Nearby foe");
  if (near || !on) return;
  const others = tr.disadvantage.count - 1;
  tr.disadvantage.clear();
  for (let i = 0; i < others; i++) tr.disadvantage.add();
  delete tr.attribution.DIS.nearbyFoe;
}
Hooks.on("midi-qol.preAttackRollConfig", (workflow) => {
  if (!shown.size) return;
  try {
    const tr = workflow?.attackRollModifierTracker;
    const me = workflow?.token?.document ?? workflow?.token;
    const target = Array.from(workflow?.targets?.tokens ?? workflow?.targets ?? [])[0];
    const tDoc = target?.document ?? target;
    if (!tr || !me || !tDoc?.actor) return;
    const scene = tDoc.parent;
    for (const effect of onScene(scene)) {
      const space = spaceOf(effect), cleric = effect.parent, own = cleric.uuid === workflow.actor?.uuid;
      if (own && workflow.cgaFromIllusion === effect.uuid) {
        if (workflow.activity?.actionType === "rsak") nearbyFoe(tr, enemyNear(me, space, scene));
      }
      if (edgeDistance(space, tDoc, scene) > 5) continue;
      if (hasFeat(cleric, IMPROVED) && (own || tokenOn(cleric, scene)?.disposition === me.disposition)) tr.advantage?.add?.(IMPROVED, "Improved Duplicity");
      else if (own && edgeDistance(me, tDoc, scene) <= 5 && !tDoc.actor.statuses?.has("blinded")) tr.advantage?.add?.(FEATURE, "Invoke Duplicity");
    }
  } catch (err) { console.warn(`${MODULE_ID} | Invoke Duplicity attack rules failed`, err); }
});

// ------------------------------------------------------------------ Tokens left by the old version (a copy of the cleric's token)
Hooks.once("ready", () => {
  if (!isGM()) return;
  for (const scene of game.scenes) {
    const old = scene.tokens.filter((t) => t.flags?.world?.cgaDuplicate).map((t) => t.id);
    if (old.length) scene.deleteEmbeddedDocuments("Token", old).catch(() => {});
  }
});
