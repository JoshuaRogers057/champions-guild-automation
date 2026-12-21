// Champions Guild Automation - spells placed on the map by clicking: Wall of Fire, Mordenkainen's Faithful Hound, Jump.
// The spell items' macros call these through game.modules.get("champions-guild-automation").api.
//
// Wall of Fire (2024):
//  - Cast: a dialog asks the shape (straight wall or ring), its length (up to 60 ft) or diameter (up to 20 ft) and its
//    height (up to 20 ft, shown in chat only). Then on the map, within 120 ft: a line is a click on its start and one on
//    its end (the length is capped), a ring is a click on its centre. Then the caster clicks the side that burns (a
//    line's left or right, a ring's inside or outside). All before the slot is spent; right click or Esc cancels.
//  - The wall is drawn for everyone (a fire line, a shaded 10-ft band and arrows on the burning side) and blocks sight
//    (it is opaque; it doesn't block movement). Creatures in the wall make the DEX save (5d8 Fire, half on a success,
//    +1d8 per slot level above 4).
//  - The active GM runs the spell's hidden "Wall of Fire: Burn" (5d8 Fire, scaled) on a creature that ends its turn
//    inside the wall or within 10 ft of its burning side, and on a creature that enters the wall (first time each turn).
//  - Everything is removed when the caster's Concentration ends.
// Mordenkainen's Faithful Hound (2024): no token. The hound's space is kept on the spell's effect on the caster and is
//  drawn (a marker and its 5-ft bite reach) only for the caster's owners and the GM.
//  - Cast: click an unoccupied space in sight within 30 ft. "Move Hound" (Magic action, a later turn of yours): click a
//    space within 30 ft of the hound; moving it doesn't make it bite. While the hound lasts the caster has a "Move Hound"
//    feature in their favorites that does just that (no cast dialog). "Dismiss Hound" ends it.
//  - At the start of each of the caster's turns the hound bites one enemy within 5 ft of it (the caster picks when there
//    are several): DEX save against the caster's spell save DC or 4d8 Force. No opportunity attacks.
//  - Ends after 8 hours, when dismissed, or when the caster and the hound are more than 300 ft apart.
// Jump (2024): each target gets a 30 ft jump speed while the spell lasts (the spell's effect). Moving the token with the
//  Jump movement action (token HUD or ruler) measures against it, and a jump under the spell costs a third of the
//  distance (30 ft for 10 ft of movement). A jump is at most 30 ft, and in combat one jump on each of the creature's own
//  turns; a longer or second one is stopped with a message.
import { MODULE_ID, askChoice, edgeDistance, turnKey, cgaSocketOf, gmRollSave } from "./main.js";
import { isGM, say } from "./item-rules.js";
import { pickPointHere } from "./teleport.js";
import { grantControl, registerControl } from "./spell-controls.js";

const esc = (s) => foundry.utils.escapeHTML?.(String(s ?? "")) ?? String(s ?? "");
const flagsOf = (doc) => doc?.flags?.[MODULE_ID] ?? {};
const objOf = (t) => (t instanceof foundry.canvas.placeables.Token ? t : t?.object ?? null);

// ------------------------------------------------------------------ GM helpers (players can't create walls)
async function sceneDocsHere(sceneId, action, type, payload, options = {}) {
  const scene = game.scenes.get(sceneId);
  if (!scene || !["Drawing", "Wall", "Region"].includes(type)) return null;
  if (action === "create") return (await scene.createEmbeddedDocuments(type, payload)).map((d) => d.id);
  const coll = scene.getEmbeddedCollection(type);
  const ids = (payload ?? []).filter((id) => coll.has(id));
  if (ids.length) await scene.deleteEmbeddedDocuments(type, ids, options);
  return true;
}
export async function sceneDocs(scene, action, type, payload, options = {}) {
  if (game.user.isGM) return sceneDocsHere(scene.id, action, type, payload, options);
  const socket = cgaSocketOf();
  if (!socket || !game.users.activeGM) { ui.notifications.warn("Champions Guild Automation: a GM must be online for this."); return null; }
  return socket.executeAsGM("cgaSceneDocs", scene.id, action, type, payload, options);
}
async function actorItemsHere(actorUuid, action, payload) {
  const actor = fromUuidSync(actorUuid);
  if (!(actor instanceof Actor)) return null;
  if (action === "create") return (await actor.createEmbeddedDocuments("Item", payload)).map((d) => d.id);
  const ids = (payload ?? []).filter((id) => actor.items.has(id));
  if (ids.length) await actor.deleteEmbeddedDocuments("Item", ids);
  return true;
}
async function actorItems(actor, action, payload) {
  if (actor.isOwner) return actorItemsHere(actor.uuid, action, payload);
  return cgaSocketOf()?.executeAsGM("cgaActorItems", actor.uuid, action, payload);
}
Hooks.once("socketlib.ready", () => {
  const socket = cgaSocketOf();
  socket?.register("cgaSceneDocs", sceneDocsHere);
  socket?.register("cgaActorItems", actorItemsHere);
});

// Run a spell's hidden activity on one creature as the active GM (the same way the summon auras do).
export async function runActivity(activity, tokenDoc, level) {
  const usage = { midiOptions: { targetUuids: [tokenDoc].flat().map((t) => t.uuid), workflowOptions: { targetConfirmation: "none" } },
    consume: { spellSlot: false, resources: false }, concentration: { begin: false, end: null }, create: { measuredTemplate: false } };
  if (level) usage.spell = { slot: `spell${level}` };
  return MidiQOL.completeActivityUse(activity, usage, { configure: false }, {});
}
export const alive = (tokenDoc) => !!tokenDoc?.actor && !tokenDoc.hidden && Number(tokenDoc.actor.system.attributes?.hp?.value ?? 1) > 0;

// ================================================================== Geometry (canvas pixels)
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
export const footprint = (scene, tokenDoc, pos = tokenDoc) => {
  const g = scene.grid.size, e = g * 0.1; // a little inset: touching an edge isn't being in it
  return { x: pos.x + e, y: pos.y + e, w: Math.max(1, (pos.width ?? tokenDoc.width) * g - 2 * e), h: Math.max(1, (pos.height ?? tokenDoc.height) * g - 2 * e) };
};
const rectPoly = (r) => [{ x: r.x, y: r.y }, { x: r.x + r.w, y: r.y }, { x: r.x + r.w, y: r.y + r.h }, { x: r.x, y: r.y + r.h }];
function project(poly, ax) {
  let lo = Infinity, hi = -Infinity;
  for (const p of poly) { const v = p.x * ax.x + p.y * ax.y; lo = Math.min(lo, v); hi = Math.max(hi, v); }
  return [lo, hi];
}
// Separating-axis test for two convex polygons (a 2-point "polygon" is a segment). Touching doesn't count.
function overlaps(P, Q) {
  for (const poly of [P, Q]) {
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length];
      const ax = { x: -(b.y - a.y), y: b.x - a.x };
      if (!ax.x && !ax.y) continue;
      const [p0, p1] = project(P, ax), [q0, q1] = project(Q, ax);
      if (p1 <= q0 + 1e-6 || q1 <= p0 + 1e-6) return false;
    }
  }
  return true;
}
export const nearDist = (c, r) => Math.hypot(c.x - Math.max(r.x, Math.min(c.x, r.x + r.w)), c.y - Math.max(r.y, Math.min(c.y, r.y + r.h)));
const farDist = (c, r) => Math.max(...rectPoly(r).map((p) => dist(c, p)));

// ================================================================== Wall of Fire
const WOF_FIRE = "#ff4500", WOF_BAND = "#ff8c00", WOF_ARROW = "#ff2a00";
const WOF_RANGE = 120;

function lineNormal(a, b, hot) {
  const len = dist(a, b) || 1;
  return { d: { x: (b.x - a.x) / len, y: (b.y - a.y) / len }, n: { x: (-(b.y - a.y) / len) * hot, y: ((b.x - a.x) / len) * hot }, len };
}
// The 10-ft band beside a straight wall's burning side.
function bandPoly(w, px) {
  const { n } = lineNormal(w.a, w.b, w.hot);
  const D = 10 * px;
  return [w.a, w.b, { x: w.b.x + n.x * D, y: w.b.y + n.y * D }, { x: w.a.x + n.x * D, y: w.a.y + n.y * D }];
}
function inWall(w, rect) {
  if (w.shape === "ring") return nearDist(w.c, rect) < w.r && farDist(w.c, rect) > w.r;
  return overlaps([w.a, w.b], rectPoly(rect));
}
function inBand(w, rect, px) {
  const D = 10 * px;
  if (w.shape === "ring") {
    const near = nearDist(w.c, rect), far = farDist(w.c, rect);
    return w.side === "inside" ? near < w.r && far > w.r - D : near < w.r + D && far > w.r;
  }
  return overlaps(bandPoly(w, px), rectPoly(rect));
}

async function wallDialog(title) {
  const num = (name, label, min, max, value, hint) => `<div class="form-group"><label>${label}</label><div class="form-fields">
    <input type="number" name="${name}" min="${min}" max="${max}" step="1" value="${value}"></div>${hint ? `<p class="hint">${hint}</p>` : ""}</div>`;
  const content = `<p>Shape and size of the wall. You place it on the map next (within ${WOF_RANGE} ft), then click the side that burns.</p>
    <div class="form-group"><label>Shape</label><div class="form-fields"><select name="shape">
      <option value="line">Straight wall</option><option value="ring">Ring</option></select></div></div>
    ${num("length", "Length (straight wall, ft)", 5, 60, 60, "Up to 60 ft.")}
    ${num("diameter", "Diameter (ring, ft)", 5, 20, 20, "Up to 20 ft.")}
    ${num("height", "Height (ft)", 1, 20, 20, "Up to 20 ft (for the table; not modelled).")}`;
  const res = await foundry.applications.api.DialogV2.wait({
    window: { title }, content, rejectClose: false,
    buttons: [{ action: "ok", label: "Place the wall", default: true, callback: (event, button) => new foundry.applications.ux.FormDataExtended(button.form).object },
      { action: "cancel", label: "Cancel" }]
  }).catch(() => null);
  if (!res || typeof res !== "object") return null;
  const clamp = (v, lo, hi, d) => Math.max(lo, Math.min(hi, Number(v) || d));
  return { shape: res.shape === "ring" ? "ring" : "line", length: clamp(res.length, 1, 60, 60), diameter: clamp(res.diameter, 1, 20, 20), height: clamp(res.height, 1, 20, 20) };
}

// Draw a wall (and its burning side, when chosen) into a PIXI.Graphics.
function drawWall(gfx, w, px, { faint = false, ok = true } = {}) {
  const fire = ok ? 0xff4500 : 0xe04040, band = 0xff8c00;
  const thick = Math.max(4, canvas.grid.size * 0.12);
  if (w.shape === "ring") {
    if (w.side) {
      const D = 10 * px;
      if (w.side === "outside") gfx.lineStyle(D, band, 0.3).drawCircle(w.c.x, w.c.y, w.r + D / 2);
      else gfx.lineStyle(0).beginFill(band, 0.3).drawCircle(w.c.x, w.c.y, w.r).endFill();
    }
    gfx.lineStyle(thick, fire, faint ? 0.5 : 0.95).drawCircle(w.c.x, w.c.y, w.r);
  } else {
    if (w.hot) {
      const other = { ...w, hot: -w.hot };
      gfx.lineStyle(0).beginFill(band, 0.08).drawPolygon(bandPoly(other, px).flatMap((p) => [p.x, p.y])).endFill();
      gfx.beginFill(band, 0.35).drawPolygon(bandPoly(w, px).flatMap((p) => [p.x, p.y])).endFill();
    }
    gfx.lineStyle(thick, fire, faint ? 0.5 : 0.95).moveTo(w.a.x, w.a.y).lineTo(w.b.x, w.b.y);
  }
  for (const tri of w.side || w.hot ? arrows(w, px) : []) gfx.lineStyle(0).beginFill(0xff2a00, 0.9).drawPolygon(tri.flatMap((p) => [p.x, p.y])).endFill();
}
// Arrowheads on the burning side, pointing away from the wall into the band.
function arrows(w, px) {
  const s = canvas.grid?.size ? Math.max(12, (w.gridSize ?? canvas.grid.size) * 0.3) : 20;
  const tri = (p, u) => {
    const q = { x: -u.y, y: u.x };
    return [{ x: p.x + u.x * s, y: p.y + u.y * s }, { x: p.x - u.x * s * 0.2 + q.x * s * 0.55, y: p.y - u.y * s * 0.2 + q.y * s * 0.55 },
      { x: p.x - u.x * s * 0.2 - q.x * s * 0.55, y: p.y - u.y * s * 0.2 - q.y * s * 0.55 }];
  };
  const out = [];
  if (w.shape === "ring") {
    const inside = w.side === "inside";
    const n = inside ? 4 : 8;
    const rad = inside ? Math.max(w.r * 0.45, w.r - 4 * px) : w.r + 4 * px;
    for (let i = 0; i < n; i++) {
      const t = (i / n) * Math.PI * 2 + Math.PI / n;
      const u = { x: Math.cos(t) * (inside ? -1 : 1), y: Math.sin(t) * (inside ? -1 : 1) };
      out.push(tri({ x: w.c.x + Math.cos(t) * rad, y: w.c.y + Math.sin(t) * rad }, u));
    }
    return out;
  }
  const { d, n, len } = lineNormal(w.a, w.b, w.hot);
  const count = Math.max(1, Math.round(len / (10 * px)));
  for (let i = 0; i < count; i++) {
    const t = ((i + 0.5) / count) * len;
    out.push(tri({ x: w.a.x + d.x * t + n.x * 4 * px, y: w.a.y + d.y * t + n.y * 4 * px }, n));
  }
  return out;
}

// Click the wall into place. Resolves the wall { shape, a, b, hot } / { shape, c, r, side } or null.
function placeWall(casterToken, cfg, label) {
  return new Promise((resolve) => {
    const px = canvas.dimensions.distancePixels;
    const view = canvas.app.view;
    const layer = canvas.controls ?? canvas.interface;
    const origin = casterToken.center;
    const rangeRing = new PIXI.Graphics();
    rangeRing.lineStyle(3, 0x7fd4ff, 0.9).beginFill(0x7fd4ff, 0.05).drawCircle(origin.x, origin.y, WOF_RANGE * px).endFill();
    const gfx = new PIXI.Graphics();
    const text = new PIXI.Text("", { fontFamily: "Signika", fontSize: 18, fill: 0xffffff, stroke: 0x000000, strokeThickness: 4 });
    layer.addChild(rangeRing, gfx, text);
    const tips = { start: "click where the wall starts", end: `click where it ends (up to ${cfg.length} ft)`, centre: "click the ring's centre",
      side: "click the side that burns" };
    let stage = cfg.shape === "ring" ? "centre" : "start";
    let notice = null;
    const tell = () => {
      try { if (notice) ui.notifications.remove(notice); } catch (err) { /* older core */ }
      notice = ui.notifications.info(`${label}: ${tips[stage]} (Shift: don't snap to the grid; right click or Esc to cancel).`, { permanent: true });
    };
    tell();
    const wall = { shape: cfg.shape, r: (cfg.diameter / 2) * px };
    const inRange = (p) => (canvas.grid.measurePath([origin, p])?.distance ?? Infinity) <= WOF_RANGE + 0.01;
    const pointAt = (ev) => {
      const p = canvas.canvasCoordinatesFromClient({ x: ev.clientX, y: ev.clientY });
      if (ev.shiftKey || canvas.grid.isGridless) return { x: p.x, y: p.y };
      const M = CONST.GRID_SNAPPING_MODES;
      return canvas.grid.getSnappedPoint(p, { mode: M.CENTER | M.VERTEX });
    };
    const capEnd = (p) => {
      const v = { x: p.x - wall.a.x, y: p.y - wall.a.y }, len = Math.hypot(v.x, v.y), max = cfg.length * px;
      return len > max ? { x: wall.a.x + (v.x * max) / len, y: wall.a.y + (v.y * max) / len } : p;
    };
    // Redraw for the mouse at p; returns why the click can't be taken there ("" = fine).
    const update = (p, raw) => {
      gfx.clear();
      let why = "", msg = "";
      if (stage === "start") {
        why = inRange(p) ? "" : "out of range";
        gfx.lineStyle(3, why ? 0xe04040 : 0x40d060, 1).drawCircle(p.x, p.y, 6);
        msg = why ? `Can't: ${why}` : "Start here";
      } else if (stage === "end") {
        const b = capEnd(p);
        const len = dist(wall.a, b) / px;
        why = len < 1 ? "too short" : inRange(b) ? "" : "the end is out of range";
        drawWall(gfx, { ...wall, b }, px, { ok: !why });
        msg = why ? `Can't: ${why}` : `${Math.round(len)} ft`;
        p = b;
      } else if (stage === "centre") {
        why = inRange(p) ? "" : "out of range";
        drawWall(gfx, { ...wall, c: p }, px, { ok: !why });
        msg = why ? `Can't: ${why}` : `Ring, ${cfg.diameter} ft across`;
      } else {
        if (wall.shape === "ring") wall.side = dist(raw, wall.c) < wall.r ? "inside" : "outside";
        else {
          const cross = (wall.b.x - wall.a.x) * (raw.y - wall.a.y) - (wall.b.y - wall.a.y) * (raw.x - wall.a.x);
          wall.hot = cross >= 0 ? 1 : -1;
        }
        drawWall(gfx, wall, px);
        msg = wall.shape === "ring" ? `Burns ${wall.side}` : "Burns on this side";
      }
      text.text = msg;
      text.style.fill = why ? 0xff9090 : 0xffe0b0;
      text.position.set(p.x + 12, p.y + 12);
      return why;
    };
    let done = false;
    const finish = (value) => {
      if (done) return;
      done = true;
      view.removeEventListener("pointermove", onMove, true);
      view.removeEventListener("pointerdown", onDown, true);
      view.removeEventListener("contextmenu", onContext, true);
      document.removeEventListener("keydown", onKey, true);
      for (const o of [rangeRing, gfx, text]) { layer.removeChild(o); o.destroy(); }
      try { if (notice) ui.notifications.remove(notice); } catch (err) { /* older core */ }
      resolve(value);
    };
    const rawAt = (ev) => canvas.canvasCoordinatesFromClient({ x: ev.clientX, y: ev.clientY });
    const onMove = (ev) => update(stage === "side" ? rawAt(ev) : pointAt(ev), rawAt(ev));
    const onDown = (ev) => {
      if (ev.button === 2) { ev.stopImmediatePropagation(); ev.preventDefault(); return finish(null); }
      if (ev.button !== 0) return;
      ev.stopImmediatePropagation();
      ev.preventDefault();
      const raw = rawAt(ev), p = stage === "side" ? raw : pointAt(ev);
      const why = update(p, raw);
      if (why) return void ui.notifications.warn(`${label}: ${why}.`);
      if (stage === "start") { wall.a = p; stage = "end"; }
      else if (stage === "end") { wall.b = capEnd(p); stage = "side"; }
      else if (stage === "centre") { wall.c = p; stage = "side"; }
      else return finish({ ...wall });
      tell();
      update(p, raw);
    };
    const onContext = (ev) => { ev.preventDefault(); ev.stopImmediatePropagation(); };
    const onKey = (ev) => { if (ev.key === "Escape") { ev.stopImmediatePropagation(); ev.preventDefault(); finish(null); } };
    view.addEventListener("pointermove", onMove, true);
    view.addEventListener("pointerdown", onDown, true);
    view.addEventListener("contextmenu", onContext, true);
    document.addEventListener("keydown", onKey, true);
  });
}

// The Drawings (fire line, burning-side band, arrows) and opaque Walls of one Wall of Fire.
function wallDocuments(w, px, gridSize, flags, label) {
  const tag = { [MODULE_ID]: { wof: flags.wof } };
  const base = { interface: true, locked: true, hidden: false, strokeAlpha: 1, fillAlpha: 0, fillType: CONST.DRAWING_FILL_TYPES.NONE, fontFamily: "Signika" };
  const poly = (pts, extra) => {
    const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
    const x = Math.min(...xs), y = Math.min(...ys);
    return { ...base, x, y, shape: { type: "p", width: Math.max(1, Math.ceil(Math.max(...xs) - x)), height: Math.max(1, Math.ceil(Math.max(...ys) - y)),
      points: pts.flatMap((p) => [p.x - x, p.y - y]) }, ...extra };
  };
  const circle = (c, r, extra) => ({ ...base, x: c.x - r, y: c.y - r, shape: { type: "e", width: Math.round(2 * r), height: Math.round(2 * r) }, ...extra });
  const thick = Math.max(4, Math.round(gridSize * 0.12));
  const D = 10 * px;
  const textStyle = { text: `🔥 ${label}: burning side 🔥`, fontSize: Math.max(12, Math.min(48, Math.round(gridSize * 0.22))), textColor: "#ffd8a8" };
  const drawings = [];
  if (w.shape === "ring") {
    drawings.push(w.side === "outside"
      ? circle(w.c, w.r + D / 2, { strokeWidth: Math.round(D), strokeColor: WOF_BAND, strokeAlpha: 0.28, ...textStyle, text: `🔥 ${label}: burns outside 🔥`, flags: { [MODULE_ID]: { wof: flags.wof, wofData: flags.wofData } } })
      : circle(w.c, w.r, { strokeWidth: 0, fillType: CONST.DRAWING_FILL_TYPES.SOLID, fillColor: WOF_BAND, fillAlpha: 0.3, ...textStyle, text: `🔥 burns inside 🔥`, flags: { [MODULE_ID]: { wof: flags.wof, wofData: flags.wofData } } }));
    drawings.push(circle(w.c, w.r, { strokeWidth: thick, strokeColor: WOF_FIRE, strokeAlpha: 0.95, flags: tag }));
  } else {
    drawings.push(poly(bandPoly(w, px), { strokeWidth: 2, strokeColor: WOF_BAND, strokeAlpha: 0.6, fillType: CONST.DRAWING_FILL_TYPES.SOLID, fillColor: WOF_BAND,
      fillAlpha: 0.28, ...textStyle, flags: { [MODULE_ID]: { wof: flags.wof, wofData: flags.wofData } } }));
    drawings.push(poly([w.a, w.b], { strokeWidth: thick, strokeColor: WOF_FIRE, strokeAlpha: 0.95, flags: tag }));
  }
  for (const tri of arrows({ ...w, gridSize }, px)) {
    drawings.push(poly(tri, { strokeWidth: 0, fillType: CONST.DRAWING_FILL_TYPES.SOLID, fillColor: WOF_ARROW, fillAlpha: 0.9, flags: tag }));
  }
  const wallData = (p, q) => ({ c: [p, q].flatMap((o) => [Math.round(o.x), Math.round(o.y)]), move: CONST.WALL_MOVEMENT_TYPES.NONE,
    sight: CONST.EDGE_SENSE_TYPES.NORMAL, light: CONST.EDGE_SENSE_TYPES.NORMAL, sound: CONST.EDGE_SENSE_TYPES.NONE, flags: tag });
  const walls = [];
  if (w.shape === "ring") {
    const n = 24;
    const at = (i) => ({ x: w.c.x + Math.cos((i / n) * Math.PI * 2) * w.r, y: w.c.y + Math.sin((i / n) * Math.PI * 2) * w.r });
    for (let i = 0; i < n; i++) walls.push(wallData(at(i), at(i + 1)));
  } else walls.push(wallData(w.a, w.b));
  return { drawings, walls: walls.filter((d) => d.c[0] !== d.c[2] || d.c[1] !== d.c[3]) };
}

export function findConcentration(actor, item) {
  const conc = (e) => e.statuses?.has?.(CONFIG.specialStatusEffects?.CONCENTRATING ?? "concentrating") && !e.disabled;
  try { const e = MidiQOL.getConcentrationEffect?.(actor, item); if (e) return e; } catch (err) { /* older midi */ }
  return actor.effects.filter((e) => conc(e) && (e.flags?.dnd5e?.item?.id === item?.id || String(e.name ?? "").includes(item?.name ?? "\u0000")))
    .sort((a, b) => (b._stats?.createdTime ?? 0) - (a._stats?.createdTime ?? 0))[0]
    ?? actor.effects.filter(conc).sort((a, b) => (b._stats?.createdTime ?? 0) - (a._stats?.createdTime ?? 0))[0] ?? null;
}

// The tokens in the wall: they make the save.
function tokensInWall(scene, w) {
  return scene.tokens.filter((t) => t.actor && (!t.hidden || game.user.isGM) && inWall(w, footprint(scene, t)));
}

async function wallOfFireMacro(pass, wf) {
  const caster = wf?.actor, spell = wf?.item;
  if (!caster || !spell) return;
  if (wf.activity?.midiProperties?.automationOnly) return; // the hidden Burn activity
  const label = spell.name;
  const casterToken = objOf(wf.token) ?? caster.getActiveTokens?.().find((t) => t.document.parent === canvas.scene) ?? null;
  const plan = async () => {
    if (!casterToken || casterToken.document.parent !== canvas.scene) {
      ui.notifications.warn(`${label}: ${caster.name} needs a token on the scene you're viewing to place the wall.`);
      return null;
    }
    const cfg = await wallDialog(label);
    if (!cfg) return null;
    const w = await placeWall(casterToken, cfg, label);
    return w ? { ...w, cfg } : null;
  };
  if (pass === "preItemRoll") {
    const w = await plan();
    if (!w) return false;
    wf.cgaWallOfFire = { wall: w };
    return;
  }
  if (pass !== "preDamageRoll" && pass !== "preSave") return;
  const state = wf.cgaWallOfFire ??= {};
  if (!state.wall) {
    state.wall = await plan();
    if (!state.wall) { state.cancelled = true; return; }
  }
  if (state.cancelled) return;
  const scene = casterToken?.document?.parent ?? canvas.scene;
  const w = state.wall;
  if (!state.created) {
    state.created = true;
    const px = scene.dimensions.distancePixels;
    const level = Number(wf.castData?.castLevel ?? wf.spellLevel ?? spell.system.level) || 4;
    const conc = findConcentration(caster, spell);
    const id = foundry.utils.randomID();
    const geometry = w.shape === "ring" ? { shape: "ring", c: w.c, r: w.r, side: w.side } : { shape: "line", a: w.a, b: w.b, hot: w.hot };
    const wofData = { id, ...geometry, actorUuid: caster.uuid, itemId: spell.id, level, conc: conc?.uuid ?? null, name: label,
      expires: conc ? null : game.time.worldTime + 60 };
    const flags = { wof: { id, conc: conc?.uuid ?? null }, wofData };
    const { drawings, walls } = wallDocuments(geometry, px, scene.grid.size, flags, label);
    await sceneDocs(scene, "create", "Drawing", drawings);
    await sceneDocs(scene, "create", "Wall", walls);
    const size = w.shape === "ring" ? `a ring ${w.cfg.diameter} ft across` : `a wall ${Math.round(dist(w.a, w.b) / px)} ft long`;
    const side = w.shape === "ring" ? `its ${w.side}` : "the marked side";
    say(caster, `<strong>${esc(label)}:</strong> ${size}, ${w.cfg.height} ft high and 1 ft thick, burning on ${side} (shaded, with arrows). It blocks sight. A creature that ends its turn in it or within 10 ft of the burning side, or enters it, takes ${level + 1}d8 Fire.`);
  }
  // The creatures in the wall make the save.
  const inside = tokensInWall(scene, geometryOf(w));
  const ids = inside.map((t) => t.id);
  try { canvas.tokens?.setTargets?.(ids); } catch (err) { /* older core */ }
  try { wf.setTargets?.(new Set(inside.map((t) => t.object ?? t))); } catch (err) { /* midi keeps the user's targets */ }
}
const geometryOf = (w) => (w.shape === "ring" ? { shape: "ring", c: w.c, r: w.r, side: w.side } : { shape: "line", a: w.a, b: w.b, hot: w.hot });
const wallsOn = (scene) => (scene?.drawings ?? []).map((d) => flagsOf(d).wofData).filter(Boolean);

async function removeWall(scene, test) {
  const pick = (coll) => coll.filter((d) => flagsOf(d).wof && test(flagsOf(d).wof)).map((d) => d.id);
  const dIds = pick(scene.drawings), wIds = pick(scene.walls);
  if (dIds.length) await scene.deleteEmbeddedDocuments("Drawing", dIds).catch(() => {});
  if (wIds.length) await scene.deleteEmbeddedDocuments("Wall", wIds).catch(() => {});
}

const burnt = new Set();
async function burn(data, scene, tokenDoc, key, why) {
  if (burnt.has(key) || !alive(tokenDoc)) return;
  burnt.add(key);
  const caster = fromUuidSync(data.actorUuid);
  const spell = caster?.items?.get(data.itemId) ?? caster?.items?.find((i) => i.system?.identifier === "wall-of-fire");
  const activity = spell?.system?.activities?.find((a) => a.midiProperties?.identifier === "wallOfFireBurn");
  try {
    if (activity) return void await runActivity(activity, tokenDoc, data.level);
    // No Burn activity (the spell's item is gone): roll it here.
    const roll = await new CONFIG.Dice.DamageRoll(`${Number(data.level ?? 4) + 1}d8`, {}, { type: "fire", types: ["fire"] }).evaluate();
    await roll.toMessage({ speaker: ChatMessage.getSpeaker({ actor: caster }), flavor: `${data.name ?? "Wall of Fire"}: ${tokenDoc.name} (${why})` });
    await MidiQOL.applyTokenDamage([{ value: roll.total, type: "fire" }], roll.total, new Set([tokenDoc.object ?? tokenDoc]), spell ?? null, new Set(), {});
  } catch (err) { console.warn(`${MODULE_ID} | Wall of Fire burn failed`, err); }
}

// A creature ends its turn in the wall or within 10 ft of its burning side.
Hooks.on("updateCombat", async (combat, changed) => {
  if (!isGM() || !("turn" in changed || "round" in changed)) return;
  const scene = combat.scene ?? canvas.scene;
  const walls = wallsOn(scene);
  const prev = combat.previous?.tokenId ? scene?.tokens.get(combat.previous.tokenId) : null;
  if (!walls.length || !prev?.actor) return;
  const px = scene.dimensions.distancePixels;
  const fp = footprint(scene, prev);
  for (const w of walls) {
    if (inWall(w, fp) || inBand(w, fp, px)) await burn(w, scene, prev, `${w.id}|end|${prev.id}|${combat.previous.round}.${combat.previous.turn}`, "ends its turn there");
  }
});
// A creature enters the wall (the first time on a turn). Its path is checked, so crossing the wall counts.
Hooks.on("moveToken", async (tokenDoc, movement) => {
  if (!isGM() || !movement?.origin || !tokenDoc.actor) return;
  const scene = tokenDoc.parent;
  const walls = wallsOn(scene);
  if (!walls.length) return;
  const pts = [movement.origin, ...(movement.passed?.waypoints ?? []), movement.destination ?? tokenDoc].filter((p) => p && Number.isFinite(p.x));
  const step = scene.grid.size / 4;
  for (const w of walls) {
    let was = inWall(w, footprint(scene, tokenDoc, pts[0])), entered = false;
    for (let i = 1; i < pts.length && !entered; i++) {
      const p = pts[i - 1], q = pts[i];
      const n = Math.max(1, Math.ceil(dist(p, q) / step));
      for (let k = 1; k <= n; k++) {
        const s = { x: p.x + ((q.x - p.x) * k) / n, y: p.y + ((q.y - p.y) * k) / n, width: q.width ?? tokenDoc.width, height: q.height ?? tokenDoc.height };
        const now = inWall(w, footprint(scene, tokenDoc, s));
        if (now && !was) { entered = true; break; }
        was = now;
      }
    }
    if (entered) await burn(w, scene, tokenDoc, `${w.id}|enter|${tokenDoc.id}|${turnKey()}`, "enters it");
  }
});
// Concentration ends: the wall goes.
Hooks.on("deleteActiveEffect", async (effect) => {
  if (!isGM() || !(effect.parent instanceof Actor)) return;
  const uuid = effect.uuid;
  for (const scene of game.scenes) {
    if (scene.drawings.some((d) => flagsOf(d).wof?.conc === uuid)) await removeWall(scene, (f) => f.conc === uuid);
  }
});
// Walls whose Concentration is already gone (ended while no GM was on), or that had none and whose minute is up.
async function sweepWalls() {
  if (!isGM()) return;
  for (const scene of game.scenes) {
    for (const data of wallsOn(scene)) {
      const gone = data.conc ? !fromUuidSync(data.conc, { strict: false }) : (data.expires !== null && game.time.worldTime >= data.expires);
      if (gone) await removeWall(scene, (f) => f.id === data.id);
    }
  }
}
Hooks.once("ready", () => sweepWalls());
Hooks.on("updateWorldTime", () => sweepWalls());

// ================================================================== Mordenkainen's Faithful Hound
const HOUND = { cast: "oXwEMXLXZLw2Ub0g", move: "vIOe9RHtAUBrnsR6", dismiss: "cgaHoundDismiss1", bite: "faithful-hound-bite" };
const houndEffects = (actor) => (actor?.effects ?? []).filter((e) => flagsOf(e).hound && flagsOf(e).houndPos && !e.disabled && !e.duration?.expired);
const houndCentre = (scene, pos) => ({ x: pos.x + scene.grid.size / 2, y: pos.y + scene.grid.size / 2 });
const casterTokenOn = (actor, scene) => actor?.getActiveTokens?.(false, true)?.find((t) => t.parent === scene) ?? null;

async function endHound(effect, why) {
  const actor = effect.parent;
  try {
    if (actor?.isOwner) await effect.delete();
    else await MidiQOL.socket().executeAsGM("removeEffects", { actorUuid: actor.uuid, effects: [effect.id] });
    ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor }), whisper: game.users.filter((u) => u.isGM || actor.testUserPermission(u, "OWNER")).map((u) => u.id),
      content: `<p><strong>${esc(effect.name)}:</strong> the hound vanishes (${why}).</p>` });
  } catch (err) { console.warn(`${MODULE_ID} | ending Faithful Hound failed`, err); }
}
async function houndTooFar(effect, casterTokenDoc) {
  const pos = flagsOf(effect).houndPos;
  const scene = casterTokenDoc?.parent;
  if (!pos || !scene || pos.sceneId !== scene.id) return false;
  const c = { x: casterTokenDoc.x + (casterTokenDoc.width * scene.grid.size) / 2, y: casterTokenDoc.y + (casterTokenDoc.height * scene.grid.size) / 2 };
  const feet = dist(c, houndCentre(scene, pos)) / scene.dimensions.distancePixels;
  if (feet <= 300) return false;
  await endHound(effect, "you and the hound are more than 300 ft apart");
  return true;
}

async function moveHound(caster, label) {
  const e = houndEffects(caster).sort((a, b) => (b._stats?.createdTime ?? 0) - (a._stats?.createdTime ?? 0))[0];
  if (!e) return void ui.notifications.warn(`${label}: there is no hound to move.`);
  const f = flagsOf(e);
  if (game.combat?.started) {
    if (game.combat.combatant?.actor?.uuid !== caster.uuid && game.combat.combatant?.actorId !== caster.id) return void ui.notifications.warn(`${label}: you can move the hound only on your turn.`);
    if (f.houndCast === turnKey()) return void ui.notifications.warn(`${label}: you can move the hound on your later turns, not the turn you cast it.`);
  }
  if (f.houndPos.sceneId !== canvas.scene?.id) return void ui.notifications.warn(`${label}: view the scene the hound is on to move it.`);
  const spot = await pickPointHere({ from: houndCentre(canvas.scene, f.houndPos), feet: 30, label, verb: "Move the hound", unoccupied: true });
  if (!spot) return;
  await e.update({ [`flags.${MODULE_ID}.houndPos`]: { x: spot.x, y: spot.y, sceneId: canvas.scene.id } });
  const tok = caster.getActiveTokens?.(false, true)?.find((t) => t.parent === canvas.scene);
  if (tok) await houndTooFar(e, tok);
}
registerControl("move-hound", (item) => moveHound(item.actor, "Faithful Hound"));
// Moving or dismissing the hound isn't a casting: no cast dialog for those two.
Hooks.on("dnd5e.preUseActivity", (activity, usage, dialog) => {
  if (activity?.item?.type === "spell" && [HOUND.move, HOUND.dismiss].includes(activity.id) && dialog) dialog.configure = false;
});

async function faithfulHoundMacro(pass, wf) {
  const caster = wf?.actor, spell = wf?.item, act = wf?.activity;
  if (!caster || !spell || !act) return;
  if (act.midiProperties?.identifier === HOUND.bite || act.midiProperties?.automationOnly) return;
  const kind = act.id === HOUND.move || /move/i.test(act.name ?? "") ? "move" : act.id === HOUND.dismiss || /dismiss/i.test(act.name ?? "") ? "dismiss" : "cast";
  const label = spell.name;
  const mine = houndEffects(caster).sort((a, b) => (b._stats?.createdTime ?? 0) - (a._stats?.createdTime ?? 0));
  const tok = objOf(wf.token) ?? caster.getActiveTokens?.().find((t) => t.document.parent === canvas.scene) ?? null;

  if (kind === "dismiss") {
    if (pass !== "preItemRoll") return;
    if (!mine.length) { ui.notifications.warn(`${label}: there is no hound to dismiss.`); return false; }
    for (const e of mine) await endHound(e, "dismissed");
    return false;
  }
  if (kind === "move") {
    if (pass !== "preItemRoll") return;
    await moveHound(caster, label);
    return false; // moving the hound is not a casting
  }
  // Cast
  if (pass === "preItemRoll") {
    if (!tok || tok.document.parent !== canvas.scene) { ui.notifications.warn(`${label}: ${caster.name} needs a token on the scene you're viewing.`); return false; }
    const spot = await pickPointHere({ from: tok.center, feet: 30, label, verb: "Conjure the hound", unoccupied: true, sightFrom: tok.center });
    if (!spot) return false;
    wf.cgaHoundSpot = { x: spot.x, y: spot.y, sceneId: canvas.scene.id };
    return;
  }
  if (pass !== "postActiveEffects") return;
  const fresh = (caster.effects ?? []).filter((e) => flagsOf(e).hound && !flagsOf(e).houndPos)
    .sort((a, b) => (b._stats?.createdTime ?? 0) - (a._stats?.createdTime ?? 0))[0];
  if (!fresh) return void ui.notifications.warn(`${label}: the hound's effect wasn't applied to ${caster.name}; is midi-qol's "Auto apply item effects" on?`);
  let spot = wf.cgaHoundSpot;
  if (!spot && tok) {
    const p = await pickPointHere({ from: tok.center, feet: 30, label, verb: "Conjure the hound", unoccupied: true, sightFrom: tok.center });
    if (p) spot = { x: p.x, y: p.y, sceneId: canvas.scene.id };
  }
  if (!spot) { await fresh.delete().catch(() => {}); return; }
  const level = Number(wf.castData?.castLevel ?? wf.spellLevel ?? spell.system.level) || 4;
  await fresh.update({ [`flags.${MODULE_ID}`]: { houndPos: spot, houndCast: turnKey(), houndItem: spell.id, houndLevel: level } });
  await grantControl(caster, { key: "move-hound", name: "Move Hound", img: spell.img, activation: "action", condition: "Magic action on a later turn", effect: fresh,
    description: "<p>From your <em>Mordenkainen's Faithful Hound</em>: as a Magic action on a later turn, move the hound up to 30 feet (click its new space). Moving it doesn't make it bite. This goes away when the spell ends.</p>" });
  ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor: caster }), whisper: game.users.filter((u) => u.isGM || caster.testUserPermission(u, "OWNER")).map((u) => u.id),
    content: `<p><strong>${esc(label)}:</strong> the hound is conjured (only you and the GM see its marker). At the start of each of your turns it bites one enemy within 5 ft of it. Move it with <em>Move Hound</em> (in your favorites) on a later turn.</p>` });
}

// The hound's marker and bite reach: drawn only for the caster's owners and the GM.
const houndGfx = [];
function clearHounds() { while (houndGfx.length) { const g = houndGfx.pop(); try { g.parent?.removeChild(g); g.destroy({ children: true }); } catch (err) { /* torn down */ } } }
function drawHounds() {
  clearHounds();
  const scene = canvas.scene;
  if (!canvas.ready || !scene) return;
  const layer = canvas.controls ?? canvas.interface;
  const g = scene.grid.size;
  const actors = new Set([...game.actors.filter((a) => a.isOwner), ...scene.tokens.filter((t) => !t.actorLink && t.actor?.isOwner).map((t) => t.actor)]);
  for (const actor of actors) {
    for (const e of houndEffects(actor)) {
      const pos = flagsOf(e).houndPos;
      if (pos.sceneId !== scene.id) continue;
      const box = new PIXI.Container();
      const reach = new PIXI.Graphics();
      reach.lineStyle(2, 0x9b7bff, 0.55).beginFill(0x9b7bff, 0.06).drawRoundedRect(pos.x - g, pos.y - g, g * 3, g * 3, g * 0.25).endFill();
      const mark = new PIXI.Graphics();
      mark.lineStyle(3, 0xd8ccff, 0.9).beginFill(0x5a3fd0, 0.55).drawCircle(pos.x + g / 2, pos.y + g / 2, g * 0.38).endFill();
      const icon = new PIXI.Text("🐕", { fontSize: Math.round(g * 0.42) });
      icon.anchor.set(0.5);
      icon.position.set(pos.x + g / 2, pos.y + g / 2);
      const name = new PIXI.Text(`${actor.name}'s hound`, { fontFamily: "Signika", fontSize: Math.max(11, Math.round(g * 0.16)), fill: 0xe8e0ff, stroke: 0x000000, strokeThickness: 3 });
      name.anchor.set(0.5, 0);
      name.position.set(pos.x + g / 2, pos.y + g + 2);
      box.addChild(reach, mark, icon, name);
      layer.addChild(box);
      houndGfx.push(box);
    }
  }
}
let houndTimer = null;
const redrawHounds = () => { clearTimeout(houndTimer); houndTimer = setTimeout(() => { try { drawHounds(); } catch (err) { console.warn(`${MODULE_ID} | hound marker failed`, err); } }, 50); };
Hooks.on("canvasReady", redrawHounds);
Hooks.on("canvasTearDown", clearHounds);
for (const h of ["createActiveEffect", "updateActiveEffect", "deleteActiveEffect"]) {
  Hooks.on(h, (effect) => { if (flagsOf(effect).hound) redrawHounds(); });
}
// 8 hours are up: the effect goes (Foundry would only switch it off).
Hooks.on("updateActiveEffect", async (effect, changes) => {
  if (!isGM() || !flagsOf(effect).hound || !foundry.utils.getProperty(changes, "duration.expired")) return;
  await effect.delete().catch(() => {});
});
// The caster moves more than 300 ft from the hound.
Hooks.on("moveToken", async (tokenDoc) => {
  if (!isGM() || !tokenDoc.actor) return;
  for (const e of houndEffects(tokenDoc.actor)) await houndTooFar(e, tokenDoc);
});
// The bite: start of the caster's turn.
const bitten = new Set();
Hooks.on("updateCombat", async (combat, changed) => {
  if (!isGM() || !("turn" in changed || "round" in changed)) return;
  const curr = combat.combatant?.token;
  const caster = curr?.actor;
  const hounds = houndEffects(caster);
  if (!hounds.length) return;
  const scene = curr.parent;
  const { FRIENDLY, HOSTILE } = CONST.TOKEN_DISPOSITIONS;
  const enemy = (d) => (curr.disposition === HOSTILE ? d === FRIENDLY : d === HOSTILE);
  for (const e of hounds) {
    const pos = flagsOf(e).houndPos;
    if (pos.sceneId !== scene.id) continue;
    const key = `${e.uuid}|${combat.id}|${combat.round}.${combat.turn}`;
    if (bitten.has(key)) continue;
    bitten.add(key);
    const space = { x: pos.x, y: pos.y, width: 1, height: 1 };
    const near = scene.tokens.filter((t) => alive(t) && t.id !== curr.id && enemy(t.disposition) && edgeDistance(space, t, scene) <= 5)
      .sort((a, b) => edgeDistance(space, a, scene) - edgeDistance(space, b, scene));
    if (!near.length) continue;
    let target = near[0];
    if (near.length > 1) {
      const pick = await askChoice(caster, `${e.name}: bite`, `<p>Your hound can bite one enemy within 5 ft of it. Which one?</p>`,
        near.map((t, i) => ({ action: t.id, label: t.name, default: i === 0 })));
      target = near.find((t) => t.id === pick) ?? near[0];
    }
    await houndBite(e, caster, target);
  }
});
async function houndBite(effect, caster, target) {
  const f = flagsOf(effect);
  const spell = caster.items.get(f.houndItem) ?? caster.items.find((i) => ["faithful-hound", "mordenkainens-faithful-hound"].includes(i.system?.identifier));
  const activity = spell?.system?.activities?.find((a) => a.midiProperties?.identifier === HOUND.bite);
  try {
    if (activity) return void await runActivity(activity, target, Number(f.houndLevel) || 4);
    // The caster's item has no Bite activity (not Mass Applied with this version): roll it here.
    const dc = Number(caster.system.attributes?.spell?.dc ?? 8 + Number(caster.system.attributes?.prof ?? 2) + Number(caster.system.abilities?.[caster.system.attributes?.spellcasting ?? "int"]?.mod ?? 0));
    const saved = await gmRollSave(target.actor, "dex", dc);
    if (saved) return void say(caster, `<strong>${esc(effect.name)}:</strong> ${esc(target.name)} avoids the hound's bite.`);
    const roll = await new CONFIG.Dice.DamageRoll("4d8", {}, { type: "force", types: ["force"] }).evaluate();
    await roll.toMessage({ speaker: ChatMessage.getSpeaker({ actor: caster }), flavor: `${effect.name}: the hound bites ${target.name}` });
    await MidiQOL.applyTokenDamage([{ value: roll.total, type: "force" }], roll.total, new Set([target.object ?? target]), spell ?? null, new Set(), {});
  } catch (err) { console.warn(`${MODULE_ID} | Faithful Hound bite failed`, err); }
}

// ================================================================== Jump
async function jumpGrant(wf) {
  const spell = wf?.item;
  for (const t of Array.from(wf?.targets ?? [])) {
    const actor = (t.document ?? t)?.actor;
    const old = actor?.items.filter((i) => flagsOf(i).jumpEffect).map((i) => i.id) ?? [];
    if (old.length) await actorItems(actor, "delete", old);
  }
  const names = Array.from(wf?.targets ?? []).map((t) => (t.document ?? t)?.name).filter(Boolean);
  if (names.length && spell) say(wf.actor, `<strong>${esc(spell.name)}:</strong> ${esc(names.join(", "))} ${names.length > 1 ? "have" : "has"} a 30 ft jump speed for 1 minute: once on each of their turns, move with the <em>Jump</em> movement action to jump up to 30 ft for 10 ft of movement.`);
}
// The spell's creatures: their Jump moves cost a third (30 ft for 10 ft of movement).
const jumpOn = (actor) => !!actor?.effects?.some((e) => flagsOf(e).jump && !e.disabled && !e.duration?.expired);
// dnd5e works the jump speed out from Strength (in prepareMovement, after every effect), so the spell's 30 ft is set
// after that. The cost of a Jump move is a third, on the token's own movement cost function (midi-qol replaces the Jump
// action's cost function at "ready", so a wrap there doesn't last).
Hooks.once("setup", () => {
  if (!globalThis.libWrapper) return console.warn(`${MODULE_ID} | libWrapper missing: Jump's 30 ft won't show`);
  libWrapper.register(MODULE_ID, "dnd5e.dataModels.actor.AttributesFields.prepareMovement", function (wrapped, ...args) {
    const out = wrapped(...args);
    try {
      const speeds = this.attributes?.movement?.speeds;
      if (speeds && jumpOn(this.parent)) speeds.jump = Math.max(Number(speeds.jump) || 0, 30);
    } catch (err) { /* keep dnd5e's number */ }
    return out;
  }, "WRAPPER");
});
Hooks.once("setup", () => {
  if (!globalThis.libWrapper) return;
  libWrapper.register(MODULE_ID, "CONFIG.Token.objectClass.prototype._getMovementCostFunction", function (wrapped, ...args) {
    const cost = wrapped(...args);
    if (typeof cost !== "function" || !jumpOn(this.document?.actor)) return cost;
    // a jump clears what's under it: a third of the distance, whatever the ground
    return (from, to, distance, segment) => {
      const c = cost(from, to, distance, segment);
      return segment?.action === "jump" && Number.isFinite(c) ? distance / 3 : c;
    };
  }, "WRAPPER");
});
// Prepared before their effects counted on load: creatures under the spell get their 30 ft jump speed again.
Hooks.once("ready", () => {
  const actors = new Set([...game.actors, ...game.scenes.contents.flatMap((sc) => sc.tokens.filter((t) => !t.actorLink && t.actor).map((t) => t.actor))]);
  for (const a of actors) if (jumpOn(a)) { a.reset(); a.sheet?.rendered && a.sheet.render(); }
});
// A jump is up to 30 ft, once on each of the creature's own turns in combat.
Hooks.on("preUpdateToken", (doc, changes, options) => {
  try {
    const m = options?.movement?.[doc.id];
    if (!m?.waypoints?.some((w) => w.action === "jump") || !jumpOn(doc.actor) || doc.parent !== canvas.scene) return;
    let prev = { x: doc.x, y: doc.y }, longest = 0, run = 0;
    for (const w of m.waypoints) {
      const next = { x: w.x ?? prev.x, y: w.y ?? prev.y };
      if (w.action === "jump") { run += canvas.grid.measurePath([prev, next]).distance; longest = Math.max(longest, run); }
      else run = 0;
      prev = next;
    }
    if (longest > 30 + 0.01) { ui.notifications.warn(`Jump: a jump is up to 30 ft (this one is ${Math.round(longest)} ft).`); return false; }
    const effect = doc.actor.effects.find((e) => flagsOf(e).jump && !e.disabled);
    const c = game.combat?.started ? game.combat.combatant : null;
    if (c && (c.actor?.uuid === doc.actor.uuid || c.tokenId === doc.id)) {
      if (flagsOf(effect).jumpTurn === turnKey()) { ui.notifications.warn("Jump: you've already jumped this turn."); return false; }
      if (effect?.isOwner) effect.setFlag(MODULE_ID, "jumpTurn", turnKey()).catch(() => {});
    }
  } catch (err) { console.warn(`${MODULE_ID} | Jump move check failed`, err); }
});
// The spell ends: its Jump features go.
async function dropJumpItems(effect) {
  const actor = effect.parent;
  if (!(actor instanceof Actor)) return;
  const ids = actor.items.filter((i) => flagsOf(i).jumpEffect === effect.id).map((i) => i.id);
  if (ids.length) await actor.deleteEmbeddedDocuments("Item", ids).catch(() => {});
}
Hooks.on("deleteActiveEffect", (effect) => { if (isGM() && flagsOf(effect).jump) dropJumpItems(effect); });
Hooks.on("updateActiveEffect", (effect, changes) => {
  if (!isGM() || !flagsOf(effect).jump) return;
  if (foundry.utils.getProperty(changes, "duration.expired") || changes.disabled === true) dropJumpItems(effect);
});

Hooks.once("ready", () => {
  const mod = game.modules.get(MODULE_ID);
  if (mod) mod.api = Object.assign(mod.api ?? {}, { wallOfFireMacro, faithfulHoundMacro, jumpGrant });
});
