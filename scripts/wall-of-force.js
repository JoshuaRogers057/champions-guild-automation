// Champions Guild Automation - Wall of Force (2024).
//
//  - Cast: a dialog asks the form (dome or globe with a radius of up to 10 ft, an upright flat wall, or a level flat
//    sheet) and its elevation, then it's clicked into place within 120 ft, before the slot is spent. The flat forms are
//    made of up to ten 10-ft panels: an upright wall is a straight run (longer or taller), a level sheet is clicked
//    together panel by panel, each sharing an edge with another.
//  - A creature whose space the wall cuts through is pushed to the side the caster picks.
//  - It's Invisible: sight and light pass. Movement doesn't: ordinary Foundry walls stop it, but only at the wall's own
//    height, and a dome's roof, a globe's roof and floor and a level sheet are surfaces that stop going up or down.
//  - Nothing physical gets through, whatever midi-qol's "walls block range" setting is: an attack, a spell or a touch
//    whose target is wholly behind the wall is refused before anything is spent, and an area misses the creatures that
//    the wall shields from where it starts. Teleporting past it works.
//  - Disintegrate can be aimed at it and destroys it. Damage and Dispel Magic do nothing to it.
//  - It ends with the caster's Concentration. A wall made by a player's character is drawn for everyone; one made by the
//    GM's creature is drawn for the GM only until something runs into it.
//
// Nothing here runs unless the scene has a Wall of Force: the hooks look at a short list that's filled when the scene is
// drawn and when a wall comes or goes.
import { MODULE_ID, gmUpdateTokens, cgaSocketOf } from "./main.js";
import { sceneDocs, findConcentration } from "./spell-rules-placed.js";
import { illusionCentre } from "./duplicity.js";

const SPELL = "wall-of-force", RANGE = 120, PANEL = 10, PANELS = 10, MINUTES = 10;
const COLOR = 0x8fd8ff, COLOR_CSS = "#8fd8ff";
const isGM = () => !!game.users.activeGM?.isSelf;
const esc = (s) => foundry.utils.escapeHTML(String(s ?? ""));
const say = (actor, html) => ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor }), content: `<p>${html}</p>` });
const docOf = (t) => t?.document ?? t;
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const flagOf = (doc) => doc?.flags?.[MODULE_ID]?.wallOfForce ?? null;

// ================================================================== The wall's shape
// { id, form, bottom, top, c, r } (dome, globe), { ..., a, b } (upright) or { ..., panels: [{x, y}] } (level, top-left
// corners of 10-ft squares). Points are canvas pixels, bottom and top are elevations.
// Dome and globe are as wide at every height as they are at the ground, like Foundry's own round areas.
const round = (w) => w.form === "dome" || w.form === "globe";
const SIDES = 16;
// In whole pixels, exactly like the Foundry walls made from it: a creature stopped by one stands right against it.
function outline(w) {
  const px = (x, y) => ({ x: Math.round(x), y: Math.round(y) });
  if (w.form === "line") return [[px(w.a.x, w.a.y), px(w.b.x, w.b.y)]];
  if (!round(w)) return [];
  const at = (i) => px(w.c.x + Math.cos((i / SIDES) * Math.PI * 2) * w.r, w.c.y + Math.sin((i / SIDES) * Math.PI * 2) * w.r);
  return Array.from({ length: SIDES }, (_, i) => [at(i), at(i + 1)]);
}
const flats = (w) => (w.form === "dome" ? [w.top] : w.form === "globe" ? [w.bottom, w.top] : w.form === "level" ? [w.bottom] : []);
function overFlat(w, p, px) {
  if (round(w)) return dist(p, w.c) < w.r;
  const s = PANEL * px;
  return w.panels.some((q) => p.x >= q.x && p.x <= q.x + s && p.y >= q.y && p.y <= q.y + s);
}
// Does the straight line from p to q ({x, y, z}) meet the wall?
function crosses(w, p, q, px) {
  if (p.x !== q.x || p.y !== q.y) for (const [a, b] of outline(w)) {
    const hit = foundry.utils.lineSegmentIntersection(p, q, a, b);
    if (!hit) continue;
    const z = p.z + (q.z - p.z) * hit.t0;
    if (z > w.bottom && z < w.top) return true;
  }
  for (const z of flats(w)) {
    if ((p.z - z) * (q.z - z) >= 0) continue;
    const t = (z - p.z) / (q.z - p.z);
    if (overFlat(w, { x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t }, px)) return true;
  }
  return false;
}
// The middle of each square a token takes up (its own middle when it's smaller than one).
function cells(t, scene, pos = t._source ?? t) {
  const g = scene.grid.size, out = [];
  const w = Math.max(1, Math.round(t.width)), h = Math.max(1, Math.round(t.height));
  for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) out.push({ x: pos.x + ((i + 0.5) / w) * t.width * g, y: pos.y + ((j + 0.5) / h) * t.height * g });
  return out;
}
const lowOf = (t) => Number(t._source?.elevation ?? t.elevation) || 0;
const tall = (t, scene) => Math.max(0.5, Number(t.depth ?? Math.max(t.width, t.height)) || 1) * scene.grid.distance;
const middle = (t, scene) => lowOf(t) + tall(t, scene) / 2;
const nearestOn = (w, p, px) => {
  if (round(w)) return Math.abs(dist(p, w.c) - w.r);
  if (w.form === "line") {
    const { a, b } = w, l2 = (b.x - a.x) ** 2 + (b.y - a.y) ** 2 || 1;
    const t = Math.max(0, Math.min(1, ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / l2));
    return dist(p, { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
  }
  const s = PANEL * px;
  return Math.min(...w.panels.map((q) => Math.hypot(Math.max(q.x - p.x, 0, p.x - q.x - s), Math.max(q.y - p.y, 0, p.y - q.y - s))));
};

// ================================================================== The walls on the scene being viewed
let here = [];
const collect = (scene) => (scene?.drawings ?? []).map((d) => flagOf(d)?.wall).filter(Boolean);
const refresh = () => { here = canvas.ready ? collect(canvas.scene) : []; };
const wallsOf = (scene) => (scene === canvas.scene ? here : collect(scene));
Hooks.on("canvasReady", refresh);
Hooks.on("canvasTearDown", () => { here = []; });
for (const h of ["createDrawing", "updateDrawing", "deleteDrawing"]) Hooks.on(h, (doc) => { if (flagOf(doc)?.wall && doc.parent === canvas.scene) refresh(); });

// A Foundry wall reaches from the ground to the sky. Ours only counts for something at its own height.
let ghost = false; // true while asking what the scene's other walls stop
function atItsHeight(wallDoc) {
  const edge = flagOf(wallDoc) && wallDoc.edge;
  if (!edge || edge.cgaHeight) return;
  const { bottom, top } = flagOf(wallDoc);
  edge.cgaHeight = true;
  const orient = edge.orientPoint;
  // Foundry leaves out an edge that the starting point is in line with (0).
  edge.orientPoint = function (point) {
    const z = Number(point?.elevation ?? NaN);
    return ghost || (Number.isFinite(z) && (z >= top || z < bottom)) ? 0 : orient.call(this, point);
  };
}
Hooks.on("initializeEdges", (scene) => { for (const w of scene?.walls ?? []) if (flagOf(w)) atItsHeight(w); });
Hooks.on("createWall", atItsHeight);
Hooks.on("updateWall", atItsHeight);

// ================================================================== What it stops
// The places a creature can be reached at (and reach out from): the middle and near the top of each of its squares, and the
// corners of its space. One that's on the other side of a wall than the square it belongs to doesn't count.
function pointsOf(t, scene, walls, px) {
  const g = scene.grid.size, s = t._source ?? t, W = t.width * g, H = t.height * g, e = Math.min(W, H) * 0.1;
  const mid = middle(t, scene), top = lowOf(t) + tall(t, scene) * 0.9, squares = cells(t, scene), out = [];
  const corners = [[e, e], [W - e, e], [W - e, H - e], [e, H - e]].map(([x, y]) => ({ x: s.x + x, y: s.y + y }));
  const add = (from, p) => { if (!walls.some((w) => crosses(w, from, p, px))) out.push(p); };
  for (const c of squares) { out.push({ ...c, z: mid }); add({ ...c, z: mid }, { ...c, z: top }); }
  for (const c of corners) {
    const near = squares.reduce((a, b) => (dist(b, c) < dist(a, c) ? b : a));
    for (const z of [mid, top]) add({ ...near, z: mid }, { ...c, z });
  }
  return out;
}
// The Wall of Force that wholly shields a token from every one of `origins` ({x, y, z?} canvas points; without a height
// they're level with the token), or null when there's a clear line.
function shieldedBy(origins, target, scene) {
  const walls = wallsOf(scene);
  if (!walls.length || !origins.length) return null;
  const px = scene.dimensions.distancePixels, points = pointsOf(target, scene, walls, px);
  let by = null;
  for (const o of origins) for (const q of points) {
    const p = { x: o.x, y: o.y, z: o.z ?? q.z };
    const w = walls.find((x) => crosses(x, p, q, px));
    if (!w) return null;
    by ??= w;
  }
  return by;
}
const tokenOrigins = (t, scene) => pointsOf(t, scene, wallsOf(scene), scene.dimensions.distancePixels);

// Spells, attacks and anything that touches, harms or heals. Talking to someone (Bardic Inspiration) isn't stopped.
const THROUGH = new Set(["message", "sending", "dream", "scrying", "telepathy", "rarys-telepathic-bond", "telepathic-bond"]);
function physical(activity) {
  const item = activity?.item;
  if (!item || THROUGH.has(item.system?.identifier)) return false;
  if (["any", "unlimited"].includes(activity.range?.units)) return false;
  return item.type === "spell" || item.type === "weapon" || ["attack", "save", "damage", "heal"].includes(activity.type) || activity.range?.units === "touch";
}
const targetsOf = (wf) => Array.from(wf?.targets?.documents ?? wf?.targets ?? []).map(docOf).filter((t) => t?.actor);
function keepTargets(wf, docs) {
  try { if (!wf.workflowOptions?.ignoreUserTargets) canvas.tokens?.setTargets?.(docs.map((t) => t.id)); } catch (err) { /* older core */ }
  wf.setTargets?.(new Set(docs.map((t) => t.object ?? t)));
}
const nameList = (docs) => docs.map((t) => t.name).join(", ");

// An invisible wall someone has run into isn't a secret any more.
async function reveal(sceneId, id) {
  const scene = game.scenes.get(sceneId);
  const docs = scene?.drawings.filter((d) => flagOf(d)?.id === id && d.hidden) ?? [];
  if (docs.length) await scene.updateEmbeddedDocuments("Drawing", docs.map((d) => ({ _id: d.id, hidden: false })));
}
const found = (scene, w) => {
  if (!scene.drawings.some((d) => flagOf(d)?.id === w.id && d.hidden)) return;
  if (isGM()) reveal(scene.id, w.id); else cgaSocketOf()?.executeAsGM("cgaForceReveal", scene.id, w.id);
};

// Targets picked by hand: the use is refused before anything is spent.
Hooks.on("midi-qol.preItemRoll", ({ activity, token, config }) => {
  if (!here.length || !physical(activity) || activity.target?.template?.type) return;
  const wf = config?.workflow, me = docOf(token) ?? docOf(wf?.token);
  if (aimed.has(wf)) return void keepTargets(wf, []); // Disintegrate, at the wall itself
  if (!me?.parent || me.parent !== canvas.scene) return;
  const scene = me.parent, targets = targetsOf(wf).filter((t) => t.parent === scene);
  if (!targets.length) return;
  const origins = tokenOrigins(me, scene);
  const illusion = activity.item.type === "spell" ? illusionCentre(activity.actor, scene) : null;
  if (illusion) origins.push({ ...illusion, z: middle(me, scene) });
  const shut = targets.filter((t) => t.id !== me.id).map((t) => ({ t, w: shieldedBy(origins, t, scene) })).filter((x) => x.w);
  if (!shut.length) return;
  for (const { w } of shut) found(scene, w);
  const left = targets.filter((t) => !shut.some((x) => x.t === t));
  if (!left.length) {
    ui.notifications.warn(`${activity.item.name}: a Wall of Force is between ${me.name} and ${nameList(shut.map((x) => x.t))}. Nothing was spent.`);
    return false;
  }
  keepTargets(wf, left);
  ui.notifications.warn(`${activity.item.name}: a Wall of Force shields ${nameList(shut.map((x) => x.t))}.`);
});

// midi-qol sees the wall as endlessly tall. When it would refuse a shot that really goes over, under or around the wall,
// and nothing else is in the way, its cover check is off for this one use (this is midi's copy of the activity).
Hooks.on("dnd5e.postUseActivity", (activity, usage) => {
  if (!here.length || !physical(activity) || activity.target?.template?.type || !activity.midiProperties) return;
  const wf = usage?.workflow, me = docOf(wf?.token), scene = canvas.scene;
  if (me?.parent !== scene || !me.object) return;
  const stopped = (t) => { try { return CONFIG.Canvas.polygonBackends.move.testCollision(me.object.center, t.object.center, { type: "move", mode: "any", source: me }); } catch (err) { return false; } };
  const targets = targetsOf(wf).filter((t) => t.parent === scene && t.id !== me.id && t.object);
  if (!targets.some(stopped)) return;
  ghost = true;
  try { if (!targets.some(stopped)) activity.midiProperties.ignoreFullCover = true; } finally { ghost = false; }
});

// Areas: the creatures the wall shields from the point where the area starts aren't affected.
function areaOrigin(region, scene) {
  const s = region?.shapes?.[0];
  if (!s) return null;
  const g = scene.grid.size;
  let p = { x: s.x, y: s.y };
  if (s.type === "emanation" && s.base) p = { x: s.base.x + ((s.base.width ?? 1) * g) / 2, y: s.base.y + ((s.base.height ?? 1) * g) / 2 };
  else if (s.type === "rectangle") {
    const rot = Math.toRadians(s.rotation ?? 0), ax = (0.5 - (s.anchorX ?? 0)) * s.width, ay = (0.5 - (s.anchorY ?? 0)) * s.height;
    p = { x: s.x + ax * Math.cos(rot) - ay * Math.sin(rot), y: s.y + ax * Math.sin(rot) + ay * Math.cos(rot) };
  }
  return Number.isFinite(p.x) && Number.isFinite(p.y) ? p : null;
}
Hooks.on("midi-qol.targetingComplete", (wf) => {
  if (!here.length || !physical(wf?.activity)) return;
  const area = wf.activity.target?.template?.type;
  if (!area) return;
  const me = docOf(wf.token), scene = canvas.scene;
  const regions = Array.from(wf.templateUuids ?? []).map((u) => fromUuidSync(u, { strict: false })).filter((r) => r?.parent === scene);
  const spots = regions.map((r) => areaOrigin(r, scene)).filter(Boolean);
  const z = me?.parent === scene ? middle(me, scene) : null;
  // A cone, a line or an area around the caster starts at the caster's height; one placed elsewhere at its targets'.
  const own = ["cone", "line", "radius", "squareRadius"].includes(area);
  const origins = spots.length ? spots.map((p) => ({ ...p, ...(own && z !== null ? { z } : {}) })) : me?.parent === scene ? tokenOrigins(me, scene) : [];
  const targets = targetsOf(wf);
  const shut = targets.map((t) => ({ t, w: t.parent === scene && t.id !== me?.id ? shieldedBy(origins, t, scene) : null })).filter((x) => x.w);
  if (!shut.length) return;
  keepTargets(wf, targets.filter((t) => !shut.some((x) => x.t === t)));
  for (const { w } of shut) found(scene, w);
  ui.notifications.info(`${wf.item?.name}: a Wall of Force shields ${nameList(shut.map((x) => x.t))}.`);
});

// ================================================================== Placing it
async function askForm(tok, title, flat) {
  const z = lowOf(tok.document);
  const runs = [1, 2, 3, 5, 10].map((rows) => ({ rows, length: Math.floor(PANELS / rows) * PANEL, height: rows * PANEL }));
  const opt = (v, label, on) => `<option value="${v}"${on ? " selected" : ""}>${label}</option>`;
  const content = `<div class="form-group"><label>Form</label><div class="form-fields"><select name="form">
      ${opt("dome", "Dome (open at the bottom)", !flat)}${opt("globe", "Globe (closed all around)")}
      ${opt("line", "Upright wall", flat)}${opt("level", "Level sheet (floor or ceiling)")}</select></div></div>
    <div class="form-group" data-for="dome globe"><label>Radius</label><div class="form-fields"><select name="radius">${opt(10, "10 ft", true)}${opt(5, "5 ft")}</select></div></div>
    <div class="form-group" data-for="line"><label>Size (ten 10-ft panels)</label><div class="form-fields"><select name="rows">
      ${runs.map((r) => opt(r.rows, `up to ${r.length} ft long, ${r.height} ft high`)).join("")}</select></div></div>
    <div class="form-group"><label data-elevation>Elevation of its bottom (ft)</label><div class="form-fields"><input type="number" name="elevation" step="any" value="${z}"></div></div>
    <p class="hint">You click it into place next, starting within ${RANGE} ft of you. Nothing is spent until it's placed.</p>`;
  const res = await foundry.applications.api.DialogV2.wait({
    window: { title }, position: { width: 460 }, content, rejectClose: false,
    render: (event, dialog) => {
      const el = dialog.element ?? dialog, q = (s) => el.querySelector(s);
      const show = () => {
        const f = q("select[name=form]").value;
        for (const group of el.querySelectorAll("[data-for]")) group.style.display = group.dataset.for.split(" ").includes(f) ? "" : "none";
        q("[data-elevation]").textContent = f === "globe" ? "Elevation of its center (ft)" : f === "level" ? "Elevation of the sheet (ft)" : "Elevation of its bottom (ft)";
      };
      q("select[name=form]").addEventListener("change", (ev) => {
        const input = q("input[name=elevation]"), level = ev.target.value === "level";
        if (Number(input.value) === (level ? z : z + PANEL)) input.value = level ? z + PANEL : z; // a ceiling, unless a height was typed
        show();
      });
      show();
    },
    buttons: [{ action: "ok", label: "Place the wall", icon: "fa-solid fa-location-crosshairs", default: true, callback: (event, button) => new foundry.applications.ux.FormDataExtended(button.form).object },
      { action: "cancel", label: "Cancel" }]
  }).catch(() => null);
  if (!res || typeof res !== "object") return null;
  const run = runs.find((r) => r.rows === Number(res.rows)) ?? runs[0];
  return { form: ["dome", "globe", "line", "level"].includes(res.form) ? res.form : "dome", radius: Number(res.radius) === 5 ? 5 : 10,
    length: run.length, height: run.height, elevation: Number(res.elevation) || 0 };
}

function paint(gfx, w, px, ok = true) {
  const col = ok ? COLOR : 0xe04040, thick = Math.max(3, canvas.grid.size * 0.06);
  if (round(w)) gfx.lineStyle(thick, col, 0.95).beginFill(col, 0.15).drawCircle(w.c.x, w.c.y, w.r).endFill();
  else if (w.form === "line") {
    gfx.lineStyle(thick * 1.5, col, 0.95).moveTo(w.a.x, w.a.y).lineTo(w.b.x, w.b.y);
    const n = Math.max(1, Math.round(dist(w.a, w.b) / (PANEL * px)));
    for (let i = 0; i <= n; i++) gfx.lineStyle(0).beginFill(col, 1).drawCircle(w.a.x + ((w.b.x - w.a.x) * i) / n, w.a.y + ((w.b.y - w.a.y) * i) / n, thick * 1.2).endFill();
  } else for (const p of w.panels) gfx.lineStyle(thick, col, 0.95).beginFill(col, 0.2).drawRect(p.x, p.y, PANEL * px, PANEL * px).endFill();
}

// Click it into place. Resolves the wall's shape, or null when it's cancelled.
function place(tok, cfg, title) {
  return new Promise((resolve) => {
    const px = canvas.dimensions.distancePixels, view = canvas.app.view, layer = canvas.controls ?? canvas.interface, from = tok.center;
    const ring = new PIXI.Graphics(), gfx = new PIXI.Graphics();
    ring.lineStyle(3, COLOR, 0.9).beginFill(COLOR, 0.04).drawCircle(from.x, from.y, RANGE * px).endFill();
    const text = new PIXI.Text("", { fontFamily: "Signika", fontSize: 18, fill: 0xffffff, stroke: 0x000000, strokeThickness: 4 });
    layer.addChild(ring, gfx, text);
    const size = PANEL * px, base = { form: cfg.form }, panels = [], M = CONST.GRID_SNAPPING_MODES;
    let start = null, notice = null, done = false;
    const tip = () => {
      if (round(cfg)) return `click the ${cfg.form}'s center`;
      if (cfg.form === "line") return start ? `click where it ends (up to ${cfg.length} ft)` : "click where the wall starts";
      return panels.length ? `click the next panel (${panels.length} of ${PANELS} placed). Enter, or a click on a placed panel, finishes; right click takes one back` : "click the first 10-ft panel";
    };
    const tell = () => {
      try { if (notice) ui.notifications.remove(notice); } catch (err) { /* older core */ }
      notice = ui.notifications.info(`${title}: ${tip()} (Shift: don't snap; Esc cancels).`, { permanent: true });
    };
    const inRange = (p) => (canvas.grid.measurePath([from, p])?.distance ?? Infinity) <= RANGE + 0.01;
    const raw = (ev) => canvas.canvasCoordinatesFromClient({ x: ev.clientX, y: ev.clientY });
    const free = (ev) => ev.shiftKey || canvas.grid.isGridless;
    const snap = (ev, mode) => { const p = raw(ev); return free(ev) ? { x: p.x, y: p.y } : canvas.grid.getSnappedPoint(p, { mode }); };
    // Whole panels from the start towards the mouse.
    const end = (p) => {
      const len = dist(start, p), n = Math.max(1, Math.min(cfg.length / PANEL, Math.round(len / size)));
      const u = len > 1 ? { x: (p.x - start.x) / len, y: (p.y - start.y) / len } : { x: 1, y: 0 };
      return { x: start.x + u.x * n * size, y: start.y + u.y * n * size };
    };
    // The panel under the mouse, lined up with the first one.
    const panelAt = (ev) => {
      const p = raw(ev), o = panels[0];
      if (o) return { x: o.x + Math.floor((p.x - o.x) / size) * size, y: o.y + Math.floor((p.y - o.y) / size) * size };
      const corner = { x: p.x - size / 2, y: p.y - size / 2 };
      return free(ev) ? corner : canvas.grid.getSnappedPoint(corner, { mode: M.VERTEX });
    };
    const same = (p, q) => Math.abs(p.x - q.x) < 1 && Math.abs(p.y - q.y) < 1;
    const beside = (p) => panels.some((q) => Math.abs(Math.abs(p.x - q.x) + Math.abs(p.y - q.y) - size) < 1);
    const look = (ev) => {
      gfx.clear();
      let why = "", msg = "", at, value;
      if (round(cfg)) {
        at = snap(ev, M.CENTER | M.VERTEX);
        // A little under the full radius, so on a grid it runs between squares and not through the middle of them.
        value = { ...base, c: { x: at.x, y: at.y }, r: (cfg.radius - 0.5) * px };
        why = inRange(at) ? "" : "out of range";
        paint(gfx, value, px, !why);
        msg = `${cfg.form === "dome" ? "Dome" : "Globe"}, ${cfg.radius}-ft radius`;
      } else if (cfg.form === "line" && !start) {
        at = snap(ev, M.VERTEX);
        value = { start: { x: at.x, y: at.y } };
        why = inRange(at) ? "" : "out of range";
        gfx.lineStyle(3, why ? 0xe04040 : 0x40d060, 1).drawCircle(at.x, at.y, 6);
        msg = "Start here";
      } else if (cfg.form === "line") {
        at = end(snap(ev, M.VERTEX));
        value = { ...base, a: start, b: at };
        paint(gfx, value, px);
        msg = `${Math.round(dist(start, at) / px)} ft long, ${cfg.height} ft high`;
      } else {
        const p = panelAt(ev), placed = panels.some((q) => same(p, q));
        if (!placed && !panels.length) why = inRange({ x: p.x + size / 2, y: p.y + size / 2 }) ? "" : "out of range";
        else if (!placed) why = beside(p) ? "" : "it must share an edge with another panel";
        if (panels.length) paint(gfx, { ...base, panels }, px);
        if (!placed) paint(gfx, { ...base, panels: [p] }, px, !why);
        value = { panel: p, placed };
        msg = placed ? "Click to finish" : `Panel ${panels.length + 1} of ${PANELS}`;
        at = { x: p.x + size, y: p.y + size };
      }
      text.text = why ? `Can't: ${why}` : msg;
      text.style.fill = why ? 0xff9090 : 0xd8f3ff;
      text.position.set(at.x + 12, at.y + 12);
      return { why, value };
    };
    const finish = (value) => {
      if (done) return;
      done = true;
      view.removeEventListener("pointermove", look, true);
      view.removeEventListener("pointerdown", onDown, true);
      view.removeEventListener("contextmenu", onContext, true);
      document.removeEventListener("keydown", onKey, true);
      for (const o of [ring, gfx, text]) { layer.removeChild(o); o.destroy(); }
      try { if (notice) ui.notifications.remove(notice); } catch (err) { /* older core */ }
      resolve(value);
    };
    const sheet = () => finish({ ...base, panels: panels.map((p) => ({ x: p.x, y: p.y })) });
    const onDown = (ev) => {
      if (ev.button !== 0 && ev.button !== 2) return;
      ev.stopImmediatePropagation();
      ev.preventDefault();
      if (ev.button === 2) {
        if (!panels.length) return finish(null);
        panels.pop();
        look(ev);
        return tell();
      }
      const { why, value } = look(ev);
      if (why) return void ui.notifications.warn(`${title}: ${why}.`);
      if (value.start) start = value.start;
      else if (value.panel) {
        if (value.placed) return sheet();
        panels.push(value.panel);
        if (panels.length === PANELS) return sheet();
      } else return finish(value);
      tell();
      look(ev);
    };
    const onContext = (ev) => { ev.preventDefault(); ev.stopImmediatePropagation(); };
    const onKey = (ev) => {
      if (ev.key !== "Escape" && !(ev.key === "Enter" && panels.length)) return;
      ev.stopImmediatePropagation();
      ev.preventDefault();
      if (ev.key === "Enter") sheet(); else finish(null);
    };
    view.addEventListener("pointermove", look, true);
    view.addEventListener("pointerdown", onDown, true);
    view.addEventListener("contextmenu", onContext, true);
    document.addEventListener("keydown", onKey, true);
    tell();
  });
}

// ================================================================== Creatures in the way
// Which side of the wall a point is on: 1 (inside, for a dome or globe) or -1, and 0 when it's in the wall.
function sideOf(w, p, slack) {
  const d = round(w) ? w.r - dist(p, w.c) : ((w.b.x - w.a.x) * (p.y - w.a.y) - (w.b.y - w.a.y) * (p.x - w.a.x)) / (dist(w.a, w.b) || 1);
  return Math.abs(d) <= slack ? 0 : Math.sign(d);
}
function cutBy(w, scene) {
  const g = scene.grid.size, px = scene.dimensions.distancePixels;
  return scene.tokens.filter((t) => {
    if (!t.actor) return false;
    const low = lowOf(t), high = low + tall(t, scene), cs = cells(t, scene);
    if (w.form === "level") return w.bottom > low + 0.01 && w.bottom < high - 0.01 && cs.some((c) => overFlat(w, c, px));
    if (high <= w.bottom || low >= w.top) return false;
    const sides = new Set(cs.map((c) => sideOf(w, c, g * 0.1)));
    if (sides.size === 1 && !sides.has(0)) return false;
    if (round(w)) return true;
    // In line with an upright wall, but does the wall reach it?
    const s = t._source ?? t, e = g * 0.1, box = { l: s.x + e, t: s.y + e, r: s.x + t.width * g - e, b: s.y + t.height * g - e };
    const inside = (p) => p.x > box.l && p.x < box.r && p.y > box.t && p.y < box.b;
    const corners = [{ x: box.l, y: box.t }, { x: box.r, y: box.t }, { x: box.r, y: box.b }, { x: box.l, y: box.b }];
    return inside(w.a) || inside(w.b) || corners.some((c, i) => foundry.utils.lineSegmentIntersects(w.a, w.b, c, corners[(i + 1) % 4]));
  });
}
const compass = (v) => ["East", "Southeast", "South", "Southwest", "West", "Northwest", "North", "Northeast"][((Math.round(Math.atan2(v.y, v.x) / (Math.PI / 4)) % 8) + 8) % 8];
function sideNames(w, me, scene) {
  if (w.form === "level") return { 1: "Above it", "-1": "Below it" };
  if (round(w)) return { 1: "Inside", "-1": "Outside" };
  const n = { x: -(w.b.y - w.a.y), y: w.b.x - w.a.x }, s = me._source, g = scene.grid.size;
  const mine = sideOf(w, { x: s.x + (me.width * g) / 2, y: s.y + (me.height * g) / 2 }, g * 0.1);
  const name = (k) => `${compass({ x: n.x * k, y: n.y * k })} side${mine === k ? " (yours)" : ""}`;
  return { 1: name(1), "-1": name(-1) };
}
// The closest free space that's wholly on that side.
function pushSpot(w, t, side, scene, taken) {
  const g = scene.grid.size, s = t._source ?? t, W = t.width * g, H = t.height * g;
  const step = scene.grid.type ? g : g / 4, reach = Math.ceil((Math.max(t.width, t.height) + 3) * (g / step));
  const from = { x: s.x + W / 2, y: s.y + H / 2 }, area = scene.dimensions.sceneRect, spots = [];
  for (let i = -reach; i <= reach; i++) for (let j = -reach; j <= reach; j++) {
    let p = { x: s.x + i * step, y: s.y + j * step };
    if (scene.grid.type) p = scene.grid.getTopLeftPoint({ x: p.x + g / 2, y: p.y + g / 2 });
    spots.push({ x: p.x, y: p.y, d: Math.hypot(p.x - s.x, p.y - s.y) });
  }
  spots.sort((a, b) => a.d - b.d);
  return spots.find((p) => {
    if (p.x < area.x || p.y < area.y || p.x + W > area.x + area.width + 1 || p.y + H > area.y + area.height + 1) return false;
    if (!cells(t, scene, p).every((c) => sideOf(w, c, g * 0.1) === side)) return false;
    const clear = (o, at) => p.x + 2 >= at.x + o.width * g || at.x >= p.x + W - 2 || p.y + 2 >= at.y + o.height * g || at.y >= p.y + H - 2;
    if (!scene.tokens.every((o) => o.id === t.id || !o.actor || clear(o, taken.get(o.id) ?? o._source ?? o))) return false;
    try { return !CONFIG.Canvas.polygonBackends.move.testCollision(from, { x: p.x + W / 2, y: p.y + H / 2 }, { type: "move", mode: "any" }); } catch (err) { return true; }
  }) ?? null;
}
async function askSides(w, me, scene, title) {
  const cut = cutBy(w, scene), sides = {};
  if (!cut.length) return sides;
  const names = sideNames(w, me, scene);
  // The side most of it is on already.
  const lean = (t) => (w.form === "level" ? (middle(t, scene) >= w.bottom ? 1 : -1) : Math.sign(cells(t, scene).reduce((n, c) => n + sideOf(w, c, 0), 0)) || -1);
  for (const t of cut) sides[t.id] = lean(t);
  const seen = cut.filter((t) => game.user.isGM || (!t.hidden && t.object?.visible !== false));
  if (!seen.length) return sides;
  const rows = seen.map((t) => `<div class="form-group"><label>${esc(t.name)}</label><div class="form-fields"><select name="${t.id}">
    ${[1, -1].map((k) => `<option value="${k}"${sides[t.id] === k ? " selected" : ""}>${names[k]}</option>`).join("")}</select></div></div>`).join("");
  const res = await foundry.applications.api.DialogV2.wait({ window: { title }, rejectClose: false, position: { width: 420 },
    content: `<p>The wall cuts through ${seen.length === 1 ? "a creature's space" : "these creatures' spaces"}. Which side is each pushed to?</p>${rows}`,
    buttons: [{ action: "ok", label: "Raise the wall", default: true, callback: (event, button) => new foundry.applications.ux.FormDataExtended(button.form).object }, { action: "cancel", label: "Cancel" }]
  }).catch(() => null);
  if (!res || typeof res !== "object") return null;
  for (const t of seen) sides[t.id] = Number(res[t.id]) === 1 ? 1 : -1;
  return sides;
}
async function push(w, sides, scene, caster) {
  const updates = [], stuck = [], taken = new Map();
  for (const t of cutBy(w, scene)) {
    const side = sides[t.id] ?? -1;
    if (w.form === "level") { updates.push({ _id: t.id, elevation: side === 1 ? w.bottom : w.bottom - tall(t, scene) }); continue; }
    const spot = pushSpot(w, t, side, scene, taken);
    if (!spot) { stuck.push(t.name); continue; }
    taken.set(t.id, spot);
    updates.push({ _id: t.id, x: spot.x, y: spot.y });
  }
  if (updates.length) await gmUpdateTokens(scene, updates, { animate: false, teleport: true });
  if (stuck.length) say(caster, `<strong>Wall of Force:</strong> there's no free space to push ${esc(stuck.join(", "))} to. Move them by hand.`);
}

// ================================================================== Putting it up
const poly = (pts) => {
  const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y), x = Math.min(...xs), y = Math.min(...ys);
  return { x, y, shape: { type: "p", width: Math.max(1, Math.ceil(Math.max(...xs) - x)), height: Math.max(1, Math.ceil(Math.max(...ys) - y)), points: pts.flatMap((p) => [p.x - x, p.y - y]) } };
};
function documents(w, info, scene, hidden) {
  const g = scene.grid.size, size = PANEL * scene.dimensions.distancePixels;
  const tag = { [MODULE_ID]: { wallOfForce: { id: w.id, conc: info.conc, bottom: w.bottom, top: w.top } } };
  const main = { [MODULE_ID]: { wallOfForce: { id: w.id, conc: info.conc, wall: { ...w, ...info } } } };
  const thick = Math.max(3, Math.round(g * 0.06));
  const base = { interface: true, locked: true, hidden, fontFamily: "Signika", fontSize: Math.max(12, Math.min(40, Math.round(g * 0.18))), textColor: "#d8f3ff",
    strokeColor: COLOR_CSS, strokeAlpha: 0.9, strokeWidth: thick, fillType: CONST.DRAWING_FILL_TYPES.SOLID, fillColor: COLOR_CSS, fillAlpha: 0.12 };
  const drawings = [], regions = [];
  if (round(w)) drawings.push({ ...base, x: w.c.x - w.r, y: w.c.y - w.r, shape: { type: "e", width: Math.round(2 * w.r), height: Math.round(2 * w.r) }, text: "Wall of Force", flags: main });
  else if (w.form === "line") {
    const len = dist(w.a, w.b) || 1, u = { x: (w.b.x - w.a.x) / len, y: (w.b.y - w.a.y) / len };
    const off = (p, k) => ({ x: p.x - u.y * thick * k, y: p.y + u.x * thick * k });
    drawings.push({ ...base, ...poly([off(w.a, 1), off(w.b, 1), off(w.b, -1), off(w.a, -1)]), strokeWidth: 2, fillAlpha: 0.55, flags: main });
  } else w.panels.forEach((p, i) => drawings.push({ ...base, x: p.x, y: p.y, shape: { type: "r", width: Math.round(size), height: Math.round(size) },
    ...(i ? {} : { text: `Wall of Force\n(${w.bottom} ft up)` }), flags: i ? tag : main }));
  const NONE = CONST.EDGE_SENSE_TYPES.NONE;
  const walls = outline(w).map(([a, b]) => ({ c: [a.x, a.y, b.x, b.y], move: CONST.WALL_MOVEMENT_TYPES.NORMAL,
    sight: NONE, light: NONE, sound: NONE, flags: tag })).filter((d) => d.c[0] !== d.c[2] || d.c[1] !== d.c[3]);
  if (flats(w).length) {
    regions.push({ name: "Wall of Force", color: COLOR_CSS, visibility: CONST.REGION_VISIBILITY.LAYER, locked: true, flags: tag,
      shapes: round(w) ? [{ type: "circle", x: w.c.x, y: w.c.y, radius: w.r }] : w.panels.map((p) => ({ type: "rectangle", x: p.x, y: p.y, width: size, height: size })),
      elevation: { bottom: w.bottom, top: w.form === "level" ? w.bottom + 0.1 : w.top },
      behaviors: [{ type: "defineSurface", name: "Wall of Force", system: { placement: { dome: "top", globe: "both", level: "bottom" }[w.form],
        move: true, light: false, sight: false, sound: false, occlusion: false, exposure: false, culling: false } }] });
  }
  return { drawings, walls, regions };
}
async function takeDown(scene, test) {
  for (const type of ["Wall", "Region", "Drawing"]) {
    const ids = scene.getEmbeddedCollection(type).filter((d) => flagOf(d) && test(flagOf(d))).map((d) => d.id);
    if (ids.length) await scene.deleteEmbeddedDocuments(type, ids).catch(() => {});
  }
}

async function plan(activity, token) {
  const title = activity.item.name, tok = docOf(token)?.object ?? null;
  if (!tok || tok.document.parent !== canvas.scene) return void ui.notifications.warn(`${title}: ${activity.actor.name} needs a token on the scene you're viewing.`);
  if (!game.users.activeGM) return void ui.notifications.warn(`${title}: a GM must be online to raise the wall.`);
  const cfg = await askForm(tok, title, activity.target?.template?.type === "wall");
  const spot = cfg && (await place(tok, cfg, title));
  if (!spot) return null;
  const e = cfg.elevation;
  const wall = { ...spot, id: foundry.utils.randomID(), bottom: cfg.form === "globe" ? e - cfg.radius : e, top: cfg.form === "line" ? e + cfg.height : cfg.form === "level" ? e : e + cfg.radius };
  const sides = await askSides(wall, tok.document, canvas.scene, title);
  return sides ? { wall, sides, cfg, scene: canvas.scene } : null;
}
let placing = false; // one at a time: the picker waits for the player
Hooks.on("midi-qol.preItemRoll", async ({ activity, token, config }) => {
  if (activity?.item?.system?.identifier !== SPELL || !config?.workflow) return;
  if (placing) return false;
  placing = true;
  try {
    const p = await plan(activity, token ?? config.workflow.token);
    if (!p) return false;
    config.workflow.cgaWallOfForce = p;
    // Copies from before this version still have an area to place.
    config.create = { ...(typeof config.create === "object" ? config.create : {}), measuredTemplate: false };
    if (activity.target?.template) activity.target.template.type = "";
    config.workflow.expectedTemplateCount = 0;
  } finally { placing = false; }
});
Hooks.on("midi-qol.RollComplete", async (wf) => {
  const p = wf?.cgaWallOfForce;
  if (!p || wf.aborted) return;
  delete wf.cgaWallOfForce;
  const { wall, sides, cfg, scene } = p, caster = wf.actor;
  try {
    const conc = findConcentration(caster, wf.item);
    const info = { casterUuid: caster.uuid, conc: conc?.uuid ?? null, expires: conc ? null : game.time.worldTime + MINUTES * 60 };
    await push(wall, sides, scene, caster);
    const hidden = !caster.hasPlayerOwner;
    const { drawings, walls, regions } = documents(wall, info, scene, hidden);
    await sceneDocs(scene, "create", "Drawing", drawings);
    if (walls.length) await sceneDocs(scene, "create", "Wall", walls);
    if (regions.length) await sceneDocs(scene, "create", "Region", regions);
    const ft = (n) => `${Math.round(n)} ft`;
    const size = { dome: () => `a dome with a radius of ${ft(cfg.radius)}`, globe: () => `a globe with a radius of ${ft(cfg.radius)}`,
      line: () => `a wall ${ft(dist(wall.a, wall.b) / scene.dimensions.distancePixels)} long and ${ft(cfg.height)} high`,
      level: () => `a level sheet of ${wall.panels.length} 10-ft panel${wall.panels.length === 1 ? "" : "s"}, ${ft(wall.bottom)} up` }[wall.form]();
    const html = `<strong>${esc(wf.item.name)}:</strong> ${size}. It's Invisible, nothing can physically pass through it, and damage and Dispel Magic don't affect it.`;
    if (hidden) ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor: caster }), whisper: ChatMessage.getWhisperRecipients("GM"),
      content: `<p>${html} Only GMs see it on the map until something runs into it (or you unhide its drawing).</p>` });
    else say(caster, html);
  } catch (err) { console.error(`${MODULE_ID} | Wall of Force failed`, err); ui.notifications.error("Wall of Force: the wall couldn't be raised (see the console)."); }
});

// ================================================================== Disintegrate
const aimed = new WeakMap(); // the casting's workflow -> the wall it's aimed at
Hooks.on("midi-qol.preTargeting", async ({ activity, token, config }) => {
  if (!here.length || activity?.item?.system?.identifier !== "disintegrate" || !config?.workflow) return;
  const me = docOf(token) ?? docOf(config.workflow.token), scene = canvas.scene;
  if (me?.parent !== scene) return;
  const px = scene.dimensions.distancePixels, feet = Number(activity.range?.value) || 60, origins = tokenOrigins(me, scene);
  const known = (w) => game.user.isGM || !scene.drawings.some((d) => flagOf(d)?.id === w.id && d.hidden);
  const far = (w) => Math.min(...origins.map((o) => nearestOn(w, o, px)));
  const inReach = here.filter((w) => known(w) && far(w) <= (feet + 2.5) * px).sort((a, b) => far(a) - far(b));
  if (!inReach.length) return;
  const target = Array.from(game.user.targets ?? []).map(docOf).find((t) => t.parent === scene) ?? null;
  const by = target && shieldedBy(origins, target, scene);
  if (target && !by) return; // a clear shot at a creature: no question
  const wall = inReach.find((w) => w.id === by?.id) ?? inReach[0];
  const yes = await foundry.applications.api.DialogV2.confirm({ window: { title: activity.item.name }, rejectClose: false,
    content: `<p>${target ? `A Wall of Force is between you and ${esc(target.name)}.` : "You have no target."} Aim at the Wall of Force? Disintegrate destroys it.</p>` });
  if (!yes) return target ? false : undefined;
  aimed.set(config.workflow, { sceneId: scene.id, id: wall.id });
  canvas.tokens.setTargets?.([]);
  foundry.utils.setProperty(config, "midiOptions.workflowOptions.targetConfirmation", "none");
  foundry.utils.setProperty(config, "midiOptions.proceedChecks", { ...(config.midiOptions?.proceedChecks ?? {}), checkTargets: false });
});
async function destroyWall(sceneId, id) {
  const scene = game.scenes.get(sceneId), w = collect(scene).find((x) => x.id === id);
  if (!w) return;
  await takeDown(scene, (f) => f.id === id);
  if (w.conc) await fromUuidSync(w.conc, { strict: false })?.delete().catch(() => {}); // nothing left to concentrate on
}
Hooks.once("socketlib.ready", () => {
  cgaSocketOf()?.register("cgaForceReveal", reveal);
  cgaSocketOf()?.register("cgaForceDestroy", destroyWall);
});
// The slot is spent by now. There's no creature to save or take damage, so the casting ends here.
Hooks.on("midi-qol.preWaitForAttackRoll", async (wf) => {
  const at = aimed.get(wf);
  if (!at) return;
  aimed.delete(wf);
  if (isGM()) await destroyWall(at.sceneId, at.id); else await cgaSocketOf()?.executeAsGM("cgaForceDestroy", at.sceneId, at.id);
  say(wf.actor, `<strong>${esc(wf.item.name)}:</strong> the green ray destroys the Wall of Force.`);
  return false;
});

// ================================================================== When it ends
Hooks.on("deleteActiveEffect", async (effect) => {
  if (!isGM() || !(effect.parent instanceof Actor) || !effect.statuses?.size) return;
  for (const scene of game.scenes) if (scene.drawings.some((d) => flagOf(d)?.conc === effect.uuid)) await takeDown(scene, (f) => f.conc === effect.uuid);
});
// Concentration that ended while no GM was on, or a wall that had none and whose 10 minutes are up.
async function sweep() {
  if (!isGM()) return;
  for (const scene of game.scenes) for (const w of collect(scene)) {
    const gone = w.conc ? !fromUuidSync(w.conc, { strict: false }) : w.expires !== null && game.time.worldTime >= w.expires;
    if (gone) await takeDown(scene, (f) => f.id === w.id);
  }
}
Hooks.once("ready", sweep);
Hooks.on("updateWorldTime", sweep);
// The GM deleted the drawing by hand: the rest of the wall goes too.
Hooks.on("deleteDrawing", (doc) => { const f = flagOf(doc); if (f?.wall && isGM()) takeDown(doc.parent, (x) => x.id === f.id); });
