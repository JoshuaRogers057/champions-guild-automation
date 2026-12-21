// Champions Guild Automation - teleport by clicking a spot inside a ring.
//
// Misty Step, Cloud's Jaunt, Psychic Teleportation, Steps of the Fey and every other "teleport up to N feet to an
// unoccupied space you can see" used to leave it to the player to drag their token (dnd5e / midi-qol plan a drag move,
// older rules switched the token to Blink for its next move). Players found that confusing. Now:
//  - a ring shows how far the teleport reaches, and a ghost of the token follows the mouse (green: you can go there,
//    red: you can't, with the reason on hover)
//  - a left click inside the ring moves the token there at once; right click or Esc cancels
//  - the spot must be on the map, unoccupied and (by default) in sight of the token: no wall that blocks sight between
//    them. Distance is measured the way the grid measures movement.
// The picker runs on the client of the token's owner (a player if one is online, otherwise the GM); the move goes
// through the GM when the picker's user can't move the token.
//
// Jump passes sight "move" (walls that block movement block the path, not sight). pickPointHere is the same ring for a
// spot nothing moves to (Mordenkainen's Faithful Hound).
//
// midi-qol's Teleport activity: when it moves only the caster (Misty Step, Cloud's Jaunt, Benign Transposition), the
// picker replaces midi's drag planning and hands midi the destination, so midi's own checks and hooks still run.
import { MODULE_ID, responsibleUser, gmUpdateTokens, cgaSocketOf } from "./main.js";

const HINT = "click inside the ring to teleport there (right click or Esc to cancel)";
let active = null; // one picker at a time per client

const docOf = (t) => t?.document ?? t;
const objOf = (t) => (t instanceof foundry.canvas.placeables.Token ? t : t?.object ?? null);

function centre(tok, pos) {
  return { x: pos.x + tok.w / 2, y: pos.y + tok.h / 2 };
}

// What must be clear between the start and the spot: true / "sight" (walls that block sight), "move" (walls that block
// movement, for a jump), false (nothing).
function blocked(from, to, sight) {
  if (!sight) return "";
  const type = sight === "move" ? "move" : "sight";
  try {
    if (CONFIG.Canvas.polygonBackends[type].testCollision(from, to, { type, mode: "any" })) return type === "move" ? "a wall is in the way" : "out of sight";
  } catch (err) { /* no walls layer: nothing blocks */ }
  return "";
}

/** Why `tok` can't teleport to the top-left position `pos`, or "" when it can. `sight`: true, "move" or false. */
export function teleportProblem(tok, pos, feet, { sight = true } = {}) {
  const from = centre(tok, tok.document);
  const to = centre(tok, pos);
  const dist = canvas.grid.measurePath([from, to])?.distance ?? Infinity;
  if (dist > feet + 0.01) return `too far (${Math.round(dist)} ft)`;
  const scene = canvas.dimensions.sceneRect;
  if (pos.x < scene.x || pos.y < scene.y || pos.x + tok.w > scene.x + scene.width || pos.y + tok.h > scene.y + scene.height) return "off the map";
  const inset = 2;
  const occupied = canvas.tokens.placeables.some((t) => {
    if (t === tok || t.document.hidden || !t.visible) return false;
    const b = t.document;
    return pos.x + inset < b.x + t.w && pos.x + tok.w - inset > b.x && pos.y + inset < b.y + t.h && pos.y + tok.h - inset > b.y;
  });
  if (occupied) return "occupied";
  return blocked(from, to, sight);
}

/**
 * Let the current user pick where `tokenRef` (a Token, TokenDocument or its uuid) teleports, up to `feet` (scene
 * units). Resolves {x, y} (the token's new top-left) or null when cancelled. `sight`: true, "move" (a jump: walls that
 * block movement block the path) or false. `verb` names the move in the prompts ("Teleport", "Jump").
 */
export async function pickSpotHere(tokenRef, feet, label = "Teleport", sight = true, verb = "Teleport") {
  const doc = typeof tokenRef === "string" ? await fromUuid(tokenRef) : docOf(tokenRef);
  if (!doc) return null;
  if (doc.parent !== canvas.scene) {
    await doc.parent?.view?.();
    await new Promise((r) => setTimeout(r, 300));
  }
  const tok = objOf(doc) ?? doc.object;
  if (!tok || !canvas.ready) return null;
  active?.cancel();

  return new Promise((resolve) => {
    const view = canvas.app.view;
    const ring = new PIXI.Graphics();
    const ghost = new PIXI.Graphics();
    const label2 = new PIXI.Text("", { fontFamily: "Signika", fontSize: 18, fill: 0xffffff, stroke: 0x000000, strokeThickness: 4 });
    const layer = canvas.controls ?? canvas.interface;
    const c = centre(tok, tok.document);
    const r = feet * canvas.dimensions.distancePixels;
    ring.lineStyle(4, 0x7fd4ff, 0.95).beginFill(0x7fd4ff, 0.08).drawCircle(c.x, c.y, r).endFill();
    layer.addChild(ring, ghost, label2);
    const notice = ui.notifications.info(`${label}: ${verb === "Teleport" ? HINT : HINT.replace("teleport", verb.toLowerCase())}`, { permanent: true });

    let done = false;
    let last = null;
    const spotAt = (ev) => {
      const p = canvas.canvasCoordinatesFromClient({ x: ev.clientX, y: ev.clientY });
      const raw = { x: p.x - tok.w / 2, y: p.y - tok.h / 2 };
      return canvas.grid.isGridless ? raw : tok.document.getSnappedPosition(raw);
    };
    const draw = (pos) => {
      const why = teleportProblem(tok, pos, feet, { sight });
      const col = why ? 0xe04040 : 0x40d060;
      ghost.clear().lineStyle(3, col, 1).beginFill(col, 0.3).drawRect(pos.x, pos.y, tok.w, tok.h).endFill();
      label2.text = why ? `Can't: ${why}` : `${verb} here`;
      label2.style.fill = why ? 0xff9090 : 0xb0ffb0;
      label2.position.set(pos.x, pos.y + tok.h + 4);
      return why;
    };
    const finish = (value) => {
      if (done) return;
      done = true;
      view.removeEventListener("pointermove", onMove, true);
      view.removeEventListener("pointerdown", onDown, true);
      view.removeEventListener("contextmenu", onContext, true);
      document.removeEventListener("keydown", onKey, true);
      for (const g of [ring, ghost, label2]) { layer.removeChild(g); g.destroy(); }
      try { ui.notifications.remove(notice); } catch (err) { /* older core */ }
      active = null;
      resolve(value);
    };
    const onMove = (ev) => { last = spotAt(ev); draw(last); };
    const onDown = (ev) => {
      if (ev.button === 2) { ev.stopImmediatePropagation(); ev.preventDefault(); return finish(null); }
      if (ev.button !== 0) return; // middle button still pans
      ev.stopImmediatePropagation();
      ev.preventDefault();
      const pos = spotAt(ev);
      const why = draw(pos);
      if (why) return void ui.notifications.warn(`${label}: can't ${verb.toLowerCase()} there - ${why}.`);
      finish({ x: pos.x, y: pos.y });
    };
    const onContext = (ev) => { ev.preventDefault(); ev.stopImmediatePropagation(); };
    const onKey = (ev) => { if (ev.key === "Escape") { ev.stopImmediatePropagation(); ev.preventDefault(); finish(null); } };
    view.addEventListener("pointermove", onMove, true);
    view.addEventListener("pointerdown", onDown, true);
    view.addEventListener("contextmenu", onContext, true);
    document.addEventListener("keydown", onKey, true);
    active = { cancel: () => finish(null) };
  });
}

/**
 * Pick a spot that no token moves to: the space of something conjured there (Mordenkainen's Faithful Hound). A ring of
 * `feet` around `from` (a canvas point) and a ghost of `squares` x `squares` grid squares that follows the mouse.
 *   leash: { from, feet } - the spot must also be this close to a second point (the caster), or null
 *   unoccupied: no visible token may be there;  sightFrom: a canvas point the spot must be in sight of (or null)
 * Resolves the spot's top-left {x, y} or null when cancelled (right click / Esc).
 */
export async function pickPointHere({ from, feet, squares = 1, label = "Place", verb = "Place", unoccupied = true, sightFrom = null, leash = null } = {}) {
  if (!canvas.ready || !from) return null;
  active?.cancel();
  const g = canvas.grid.size;
  const w = squares * g, h = squares * g;
  const problem = (pos) => {
    const to = { x: pos.x + w / 2, y: pos.y + h / 2 };
    const dist = canvas.grid.measurePath([from, to])?.distance ?? Infinity;
    if (dist > feet + 0.01) return `too far (${Math.round(dist)} ft)`;
    if (leash && (canvas.grid.measurePath([leash.from, to])?.distance ?? Infinity) > leash.feet + 0.01) return `more than ${leash.feet} ft from you`;
    const scene = canvas.dimensions.sceneRect;
    if (pos.x < scene.x || pos.y < scene.y || pos.x + w > scene.x + scene.width || pos.y + h > scene.y + scene.height) return "off the map";
    const inset = 2;
    if (unoccupied && canvas.tokens.placeables.some((t) => {
      if (t.document.hidden || !t.visible) return false;
      const b = t.document;
      return pos.x + inset < b.x + t.w && pos.x + w - inset > b.x && pos.y + inset < b.y + t.h && pos.y + h - inset > b.y;
    })) return "occupied";
    return sightFrom ? blocked(sightFrom, to, true) : "";
  };
  return new Promise((resolve) => {
    const view = canvas.app.view;
    const ring = new PIXI.Graphics();
    const ghost = new PIXI.Graphics();
    const text = new PIXI.Text("", { fontFamily: "Signika", fontSize: 18, fill: 0xffffff, stroke: 0x000000, strokeThickness: 4 });
    const layer = canvas.controls ?? canvas.interface;
    ring.lineStyle(4, 0x7fd4ff, 0.95).beginFill(0x7fd4ff, 0.08).drawCircle(from.x, from.y, feet * canvas.dimensions.distancePixels).endFill();
    layer.addChild(ring, ghost, text);
    const notice = ui.notifications.info(`${label}: click inside the ring to ${verb.toLowerCase()} there (right click or Esc to cancel)`, { permanent: true });
    let done = false;
    const spotAt = (ev) => {
      const p = canvas.canvasCoordinatesFromClient({ x: ev.clientX, y: ev.clientY });
      const raw = { x: p.x - (w - g) / 2, y: p.y - (h - g) / 2 };
      return canvas.grid.isGridless ? { x: p.x - w / 2, y: p.y - h / 2 } : canvas.grid.getTopLeftPoint(raw);
    };
    const draw = (pos) => {
      const why = problem(pos);
      const col = why ? 0xe04040 : 0x40d060;
      ghost.clear().lineStyle(3, col, 1).beginFill(col, 0.3).drawRect(pos.x, pos.y, w, h).endFill();
      text.text = why ? `Can't: ${why}` : `${verb} here`;
      text.style.fill = why ? 0xff9090 : 0xb0ffb0;
      text.position.set(pos.x, pos.y + h + 4);
      return why;
    };
    const finish = (value) => {
      if (done) return;
      done = true;
      view.removeEventListener("pointermove", onMove, true);
      view.removeEventListener("pointerdown", onDown, true);
      view.removeEventListener("contextmenu", onContext, true);
      document.removeEventListener("keydown", onKey, true);
      for (const o of [ring, ghost, text]) { layer.removeChild(o); o.destroy(); }
      try { ui.notifications.remove(notice); } catch (err) { /* older core */ }
      active = null;
      resolve(value);
    };
    const onMove = (ev) => draw(spotAt(ev));
    const onDown = (ev) => {
      if (ev.button === 2) { ev.stopImmediatePropagation(); ev.preventDefault(); return finish(null); }
      if (ev.button !== 0) return;
      ev.stopImmediatePropagation();
      ev.preventDefault();
      const pos = spotAt(ev);
      const why = draw(pos);
      if (why) return void ui.notifications.warn(`${label}: can't ${verb.toLowerCase()} there - ${why}.`);
      finish({ x: pos.x, y: pos.y });
    };
    const onContext = (ev) => { ev.preventDefault(); ev.stopImmediatePropagation(); };
    const onKey = (ev) => { if (ev.key === "Escape") { ev.stopImmediatePropagation(); ev.preventDefault(); finish(null); } };
    view.addEventListener("pointermove", onMove, true);
    view.addEventListener("pointerdown", onDown, true);
    view.addEventListener("contextmenu", onContext, true);
    document.addEventListener("keydown", onKey, true);
    active = { cancel: () => finish(null) };
  });
}

/** Move a token to a picked spot: a teleport (no animation, no path), through the GM when the user can't. */
export async function teleportTo(tokenRef, pos) {
  const doc = docOf(tokenRef);
  if (!doc || !pos) return false;
  const update = { _id: doc.id, x: pos.x, y: pos.y };
  const opts = { animate: false, teleport: true };
  if (doc.isOwner) await doc.update({ x: pos.x, y: pos.y }, opts);
  else await gmUpdateTokens(doc.parent, [update], opts);
  return true;
}

/**
 * Teleport an actor's (or a token's) token by click, up to `feet`. The picker opens for whoever controls it.
 * Returns "moved", "cancelled" or "unavailable" (no token on a scene, or nobody to ask).
 */
export async function teleportByClick(actorOrToken, feet, label = "Teleport", { sight = true } = {}) {
  let doc = docOf(actorOrToken);
  if (doc instanceof Actor) {
    const toks = doc.getActiveTokens?.(false, true) ?? [];
    doc = toks.find((t) => t.parent === canvas.scene) ?? toks[0] ?? null;
  }
  if (!(doc instanceof TokenDocument)) return "unavailable";
  const user = responsibleUser(doc.actor);
  if (!user) return "unavailable";
  let pos = null;
  if (user.isSelf) pos = await pickSpotHere(doc, feet, label, sight);
  else {
    const socket = cgaSocketOf();
    if (!socket) return "unavailable";
    try { pos = await socket.executeAsUser("pickSpot", user.id, doc.uuid, feet, label, sight); }
    catch (err) { console.warn(`${MODULE_ID} | teleport picker on ${user.name}'s client failed`, err); return "unavailable"; }
  }
  if (!pos) return "cancelled";
  await teleportTo(doc, pos);
  return "moved";
}

// A teleport doesn't turn the token: midi-qol faces it along the line it travelled (its moveToken turns by default, and
// so does a planned blink with Foundry's "auto-rotate" setting on). Ordinary movement still follows that setting.
Hooks.on("preMoveToken", (doc, movement) => {
  try {
    const steps = movement?.passed?.waypoints ?? [];
    if (movement?.autoRotate && steps.length && steps.every((w) => CONFIG.Token.movement.actions[w.action]?.teleport)) movement.autoRotate = false;
  } catch (err) { console.warn(`${MODULE_ID} | couldn't keep a teleporting token's facing`, err); }
});

// Misty Step and Cloud's Jaunt that never got this module's copy (a character filled in from the website before Mass
// Apply, or dragged in from dnd5e's compendium) only put a Teleport button in chat, after the use was spent.
const SELF_TELEPORTS = new Set(["misty-step", "clouds-jaunt"]);
Hooks.on("dnd5e.preUseActivity", (activity) => {
  const own = activity?.midiTeleport;
  if (activity?.type !== "teleport" || !own || own.movers !== "default" || !SELF_TELEPORTS.has(activity.item?.system?.identifier)) return;
  Object.assign(own, { movers: "caster", plan: "auto", blocked: "refuse", requireSight: true });
});

// A Cloud Goliath's sheet can also have only the text: "Giant Ancestry" (with Cloud picked) or a Cloud's Jaunt with
// nothing to use. Using one of those is using Cloud's Jaunt.
const JAUNT = "clouds-jaunt", JAUNT_UUID = `Compendium.${MODULE_ID}.cga-features.Item.cgaFeaCloudJaunt`;
const plain = (s) => String(s ?? "").toLowerCase().replace(/['’‘]/g, "");
const isJaunt = (i) => i?.type === "feat" && (String(i.system.identifier ?? "").startsWith(JAUNT) || plain(i.name).includes("clouds jaunt"));
function cloudAncestry(item) {
  if (item?.type !== "feat" || !/giants? ancestry/.test(plain(item.name))) return false;
  if (/cloud/.test(plain(item.name))) return true;
  const race = item.actor.items.find((i) => i.type === "race");
  const picked = [item, race].map((i) => i?.flags?.[MODULE_ID]?.site?.choice ?? /<strong>Chosen:<\/strong>\s*([^<]+)/i.exec(i?.system.description?.value ?? "")?.[1]);
  return picked.some((p) => /^\s*cloud/i.test(p ?? "")) || item.actor.items.some((i) => isJaunt(i) && i.system.activities?.size);
}
async function useJaunt(item) {
  const actor = item.actor;
  let jaunt = actor.items.find((i) => isJaunt(i) && i.system.activities?.size);
  if (!jaunt) {
    const source = (await fromUuid(JAUNT_UUID))?.toObject();
    if (!source) return void ui.notifications.warn("Cloud's Jaunt: the compendium copy is missing.");
    const { activities, uses, identifier } = source.system;
    const empty = actor.items.find((i) => isJaunt(i));
    if (empty) await empty.update({ "system.activities": activities, "system.uses": uses, "system.identifier": identifier });
    else { delete source._id; await actor.createEmbeddedDocuments("Item", [source]); }
    jaunt = actor.items.find((i) => isJaunt(i) && i.system.activities?.size);
  }
  return jaunt?.use({}, {}, {});
}
Hooks.on("dnd5e.preDisplayCard", (item) => {
  if (!item?.actor?.isOwner || item.system.activities?.size || !(isJaunt(item) || cloudAncestry(item))) return;
  useJaunt(item).catch((err) => console.warn(`${MODULE_ID} | Cloud's Jaunt failed`, err));
  return false;
});

// midi-qol's Teleport activity, caster only: pick the spot by click and give it to midi as the destination.
Hooks.on("midi-qol.preTeleport", async (workflow, config) => {
  try {
    if (!workflow || config?.movers !== "caster") return;
    const given = workflow.workflowOptions?.teleport;
    if (given && typeof given === "object" && given.destinations) return;
    const tok = objOf(config.tokens?.[0]);
    if (!tok?.document?.isOwner) return;
    const sight = workflow.activity?.midiTeleport?.requireSight !== false;
    const pos = await pickSpotHere(tok.document, config.maxDistance, workflow.item?.name ?? "Teleport", sight);
    if (!pos) return false;
    workflow.workflowOptions ??= {};
    workflow.workflowOptions.teleport = { destinations: { [tok.document.uuid]: { x: pos.x, y: pos.y } } };
  } catch (err) { console.warn(`${MODULE_ID} | teleport picker failed - falling back to midi's drag`, err); }
});

Hooks.once("ready", () => {
  const mod = game.modules.get(MODULE_ID);
  if (mod) mod.api = Object.assign(mod.api ?? {}, { teleportByClick, pickSpot: pickSpotHere, teleportTo, pickPoint: pickPointHere });
});
