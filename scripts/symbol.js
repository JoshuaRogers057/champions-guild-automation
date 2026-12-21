// Champions Guild Automation - Symbol (2024).
//
//  - Inscribe Glyph: a dialog asks which effect the glyph bears and what sets it off, then its 10-ft space is clicked,
//    within reach, before the slot is spent. Only the caster and the GM see it on the map.
//  - Setting it off: the GM is asked when a creature steps on it (unless the caster said it's set off some other way), or
//    presses "Set it off" on the GM's chat card; the caster can use "Set Off Glyph" on the spell.
//  - Then a 60-ft sphere, stopped by walls, shows on the map for 10 minutes (no light is added). Every creature in it is targeted at
//    once, and later each one that enters it or ends its turn in it, once per turn. The GM's client runs the saves.
//  - Discord, Fear, Pain, Sleep and Stunning put an effect on whoever fails; Death deals 10d10 Necrotic. Whoever is
//    Frightened by it is reminded at the start of each turn to move at least 30 ft away from the glyph.
import { MODULE_ID, cgaSocketOf, turnKey } from "./main.js";
import { sceneDocs, footprint, nearDist, runActivity, alive } from "./spell-rules-placed.js";
import { pickPointHere } from "./teleport.js";

const SPELL = "symbol", INSCRIBE = "lKMEFyE8pOME8eWD", SET_OFF = "cgaSymbolSetOff0";
const RADIUS = 60, GLYPH = 10, MINUTES = 10;
const EFFECTS = {
  death: { label: "Death", color: "#5a7a3a", hint: "Constitution save: 10d10 Necrotic, half on a success" },
  discord: { label: "Discord", color: "#d98324", hint: "Wisdom save: Disadvantage on attack rolls and ability checks for 1 minute" },
  fear: { label: "Fear", color: "#7a4bc0", hint: "Wisdom save: Frightened for 1 minute" },
  pain: { label: "Pain", color: "#c0392b", hint: "Constitution save: Incapacitated for 1 minute" },
  sleep: { label: "Sleep", color: "#4b7bc0", hint: "Wisdom save: Unconscious for 10 minutes" },
  stunning: { label: "Stunning", color: "#d4c02a", hint: "Wisdom save: Stunned for 1 minute" }
};
const isGM = () => !!game.users.activeGM?.isSelf;
const esc = (s) => foundry.utils.escapeHTML(String(s ?? ""));
const flagOf = (doc) => doc?.flags?.[MODULE_ID]?.symbol ?? null;
const asGM = (fn, name, ...args) => (game.user.isGM ? fn(...args) : cgaSocketOf()?.executeAsGM(name, ...args));
const glyphsOn = (scene) => (scene?.drawings ?? []).filter((d) => flagOf(d)?.effect);
const areasOn = (scene) => (scene?.regions ?? []).filter((r) => flagOf(r)?.effect);
const activityOf = (item, key) => item?.system?.activities?.find((a) => a.type === "save" && String(a.name).toLowerCase() === key);
const spellOf = (f) => fromUuidSync(f.itemUuid, { strict: false }) ?? fromUuidSync(f.casterUuid, { strict: false })?.items?.find((i) => i.system?.identifier === SPELL) ?? null;
const effectSelect = () => `<div class="form-group"><label>Effect</label><div class="form-fields"><select name="effect">${Object.entries(EFFECTS)
  .map(([k, e]) => `<option value="${k}">${e.label} (${e.hint})</option>`).join("")}</select></div></div>`;

async function form(title, content, label) {
  const res = await foundry.applications.api.DialogV2.wait({ window: { title }, content, rejectClose: false,
    buttons: [{ action: "ok", label, default: true, callback: (event, button) => new foundry.applications.ux.FormDataExtended(button.form).object }, { action: "cancel", label: "Cancel" }]
  }).catch(() => null);
  return res && typeof res === "object" ? res : null;
}

// ================================================================== Inscribing it
async function plan(activity, token) {
  const title = activity.item.name, tok = token?.object ?? token;
  if (!tok?.document || tok.document.parent !== canvas.scene) return void ui.notifications.warn(`${title}: ${activity.actor.name} needs a token on the scene you're viewing.`);
  if (!game.users.activeGM) return void ui.notifications.warn(`${title}: a GM must be online to place the glyph.`);
  const cfg = await form(title, `<p>The glyph is up to ${GLYPH} ft across. Pick its effect and what sets it off, then click where it goes.</p>${effectSelect()}
    <div class="form-group stacked"><label>What sets it off, and who doesn't</label><textarea name="trigger" rows="3" placeholder="Any creature that steps on it, unless it says the password"></textarea></div>
    <div class="form-group"><label>Ask the GM when a creature steps on it</label><div class="form-fields"><input type="checkbox" name="step" checked></div></div>
    <p class="hint">Untick it for a glyph inside a closed object, or one set off some other way. The GM can always set it off from chat.</p>`, "Place the glyph");
  if (!cfg) return null;
  const squares = Math.max(1, Math.round(GLYPH / canvas.scene.grid.distance));
  const spot = await pickPointHere({ from: tok.center, feet: 10, squares, label: title, verb: "Inscribe the glyph", unoccupied: false, sightFrom: tok.center });
  if (!spot) return null;
  const half = (squares * canvas.grid.size) / 2;
  return { effect: EFFECTS[cfg.effect] ? cfg.effect : "death", trigger: String(cfg.trigger ?? "").trim() || "Any creature that steps on it.", step: !!cfg.step,
    c: { x: spot.x + half, y: spot.y + half }, elevation: Number(tok.document.elevation) || 0, level: tok.document._source.level ?? null, scene: canvas.scene };
}
let placing = false; // one at a time: the picker waits for the player
Hooks.on("midi-qol.preItemRoll", async ({ activity, token, config }) => {
  if (activity?.item?.system?.identifier !== SPELL || activity.id !== INSCRIBE || !config?.workflow) return;
  if (placing) return false;
  placing = true;
  try {
    const p = await plan(activity, token ?? config.workflow.token);
    if (!p) return false;
    config.workflow.cgaSymbol = p;
    // Copies from before this version still have a 1-ft area to place.
    config.create = { ...(typeof config.create === "object" ? config.create : {}), measuredTemplate: false };
    config.workflow.expectedTemplateCount = 0;
  } finally { placing = false; }
});
Hooks.on("midi-qol.RollComplete", async (wf) => {
  const p = wf?.cgaSymbol;
  if (!p || wf.aborted) return;
  delete wf.cgaSymbol;
  const { scene, c, effect, trigger, step, elevation, level } = p, caster = wf.actor, e = EFFECTS[effect];
  try {
    const id = foundry.utils.randomID(), r = (GLYPH / 2) * scene.dimensions.distancePixels;
    const dc = Number(activityOf(wf.item, effect)?.save?.dc?.value) || Number(caster.system.attributes?.spell?.dc) || null;
    await sceneDocs(scene, "create", "Drawing", [{ author: game.user.id, interface: true, locked: true, ...(scene.levels?.has(level) ? { levels: [level] } : {}), hidden: true, x: c.x - r, y: c.y - r, elevation,
      shape: { type: "e", width: Math.round(2 * r), height: Math.round(2 * r) }, strokeColor: e.color, strokeWidth: 4, strokeAlpha: 0.9,
      fillType: CONST.DRAWING_FILL_TYPES.SOLID, fillColor: e.color, fillAlpha: 0.18, text: `Symbol: ${e.label}`, fontFamily: "Signika", textColor: "#ffffff",
      fontSize: Math.max(12, Math.min(32, Math.round(scene.grid.size * 0.2))),
      flags: { [MODULE_ID]: { symbol: { id, effect, trigger, step, c, elevation, level, casterUuid: caster.uuid, itemUuid: wf.item.uuid, exempt: [] } } } }]);
    const text = `<p><strong>Symbol (${e.label})</strong>, inscribed by ${esc(caster.name)}. Set off by: ${esc(trigger)}</p>
      <p>${dc ? `Noticing it takes a DC ${dc} Wisdom (Perception) check. ` : ""}Only the caster and the GM see it on the map. ${step ? "The GM is asked when a creature steps on it. " : ""}If it's dispelled or broken, delete its drawing.</p>`;
    await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor: caster }), whisper: ChatMessage.getWhisperRecipients("GM").map((u) => u.id),
      content: `${text}<button type="button" data-cga-symbol="${id}" data-cga-scene="${scene.id}">Set it off</button>` });
  } catch (err) { console.error(`${MODULE_ID} | Symbol failed`, err); ui.notifications.error("Symbol: the glyph couldn't be placed (see the console)."); }
});
Hooks.on("dnd5e.renderChatMessage", (message, html) => {
  for (const b of html.querySelectorAll?.("button[data-cga-symbol]") ?? []) b.addEventListener("click", () => asGM(askTrigger, "cgaSymbolTrigger", b.dataset.cgaScene, b.dataset.cgaSymbol));
});

// ================================================================== Setting it off
// A copy from before this version: its effects wait for a template and do little. The caster's own copy gets the new ones.
async function refresh(item) {
  if (!item || item.system.activities?.get(SET_OFF) || !item.system.activities?.get(INSCRIBE)) return;
  try {
    const pack = game.packs.get(`${MODULE_ID}.cga-spells`), entry = (await pack.getIndex({ fields: ["system.identifier"] })).find((i) => i.system?.identifier === SPELL);
    const src = (await pack.getDocument(entry._id)).toObject();
    await item.deleteEmbeddedDocuments("ActiveEffect", item.effects.map((e) => e.id));
    await item.createEmbeddedDocuments("ActiveEffect", src.effects, { keepId: true });
    await item.update({ "system.activities": src.system.activities, "flags.cat.automation": src.flags.cat.automation });
  } catch (err) { console.warn(`${MODULE_ID} | Symbol's old copy couldn't be brought up to date`, err); }
}
// On the GM's client. `glyph`: { effect, c, elevation, casterUuid, itemUuid }.
async function glow(sceneId, glyph) {
  const scene = game.scenes.get(sceneId), e = EFFECTS[glyph?.effect];
  if (!scene || !e) return;
  const item = spellOf(glyph);
  await refresh(item);
  const activity = activityOf(item, glyph.effect);
  if (!activity) return void ui.notifications.warn("Symbol: the caster no longer has the spell, so its saves have to be rolled by hand.");
  const px = scene.dimensions.distancePixels, el = Number(glyph.elevation) || 0, id = glyph.id ?? foundry.utils.randomID();
  const flags = { [MODULE_ID]: { symbol: { ...glyph, id, expires: game.time.worldTime + MINUTES * 60 } } };
  // Foundry only lets walls stop a region that is on a single level.
  const level = scene.levels?.has(glyph.level) ? glyph.level : (scene.levels?.contents[0]?.id ?? null), levels = level ? { levels: [level] } : {};
  const [region] = await scene.createEmbeddedDocuments("Region", [{ name: `Symbol: ${e.label}`, color: e.color, locked: true, ...levels, visibility: CONST.REGION_VISIBILITY.ALWAYS, flags,
    shapes: [{ type: "circle", x: glyph.c.x, y: glyph.c.y, radius: RADIUS * px }], elevation: { bottom: el - RADIUS, top: el + RADIUS }, restriction: { enabled: true, type: "move", priority: 0 } }]);
  const old = glyphsOn(scene).filter((d) => flagOf(d).id === id).map((d) => d.id);
  if (old.length) await scene.deleteEmbeddedDocuments("Drawing", old);
  await ChatMessage.create({ speaker: { alias: "Symbol" }, content: `<p><strong>Symbol: ${e.label}.</strong> A glyph flares. Each creature within ${RADIUS} ft of it makes the save now; for ${MINUTES} minutes, whoever enters that area or ends a turn there does too.</p>` });
  await strike(region, scene.tokens.filter((t) => alive(t) && t.testInsideRegion(region)), turnKey());
}
async function askTrigger(sceneId, id) {
  const scene = game.scenes.get(sceneId), glyph = glyphsOn(scene).find((d) => flagOf(d).id === id);
  if (!glyph) return void ui.notifications.info("Symbol: that glyph is gone, or has already been set off.");
  await glow(sceneId, flagOf(glyph));
}
Hooks.once("socketlib.ready", () => { cgaSocketOf()?.register("cgaSymbolTrigger", askTrigger); cgaSocketOf()?.register("cgaSymbolGlow", glow); });

// "Set Off Glyph" on the spell. With no glyph on this scene (it was inscribed before the session), it's placed now.
async function setOff(item) {
  const scene = canvas.scene, title = "Set Off Glyph";
  if (!scene) return;
  if (!game.users.activeGM) return void ui.notifications.warn(`${title}: a GM must be online.`);
  const mine = glyphsOn(scene).map(flagOf).filter((f) => f.casterUuid === item.actor.uuid);
  if (mine.length) {
    const res = await form(title, `<div class="form-group"><label>Glyph</label><div class="form-fields"><select name="id">${mine.map((f) => `<option value="${f.id}">${EFFECTS[f.effect].label}: ${esc(f.trigger)}</option>`).join("")}</select></div></div>`, "Set it off");
    if (res) await asGM(askTrigger, "cgaSymbolTrigger", scene.id, res.id);
    return;
  }
  const res = await form(title, `<p>There's no glyph of ${esc(item.actor.name)}'s on this scene. Pick the effect, then click where the glyph is.</p>${effectSelect()}`, "Click the glyph's place");
  if (!res) return;
  const from = canvas.dimensions.sceneRect.center, squares = Math.max(1, Math.round(GLYPH / scene.grid.distance)), half = (squares * scene.grid.size) / 2;
  const spot = await pickPointHere({ from, feet: 1e6, squares, label: title, verb: "Set it off", unoccupied: false });
  if (spot) await asGM(glow, "cgaSymbolGlow", scene.id, { effect: res.effect, c: { x: spot.x + half, y: spot.y + half }, elevation: 0, level: canvas.level?.id ?? null, casterUuid: item.actor.uuid, itemUuid: item.uuid, trigger: "" });
}
Hooks.on("dnd5e.preUseActivity", (activity) => {
  if (activity?.id !== SET_OFF || activity.item?.system?.identifier !== SPELL) return;
  const item = activity.actor?.items.get(activity.item.id);
  if (item) setOff(item).catch((err) => console.error(`${MODULE_ID} | Symbol couldn't be set off`, err));
  return false;
});

// ================================================================== Who it strikes
const struck = new Map(); // "glyph|token" -> the turn it was last targeted on
async function strike(region, tokens, key) {
  const f = flagOf(region), activity = activityOf(spellOf(f), f?.effect);
  const fresh = tokens.filter((t) => struck.get(`${f.id}|${t.id}`) !== key);
  if (!activity || !fresh.length) return;
  for (const t of fresh) struck.set(`${f.id}|${t.id}`, key);
  try {
    await runActivity(activity, fresh, null);
    if (f.effect !== "fear") return;
    const point = { sceneId: region.parent.id, x: f.c.x, y: f.c.y, elevation: f.elevation ?? 0, glyph: f.id };
    for (const t of fresh) for (const e of t.actor?.effects ?? []) {
      if (e.statuses.has("frightened") && activity.item.effects.some((x) => x.name === e.name) && !e.flags?.[MODULE_ID]?.fearPoint) await e.update({ [`flags.${MODULE_ID}.fearPoint`]: point });
    }
  } catch (err) { console.warn(`${MODULE_ID} | Symbol's save failed`, err); }
}
const asking = new Set();
async function steppedOn(drawing, token) {
  const f = flagOf(drawing);
  if (asking.has(f.id) || f.exempt?.includes(token.actor?.uuid)) return;
  asking.add(f.id);
  try {
    const pick = await foundry.applications.api.DialogV2.wait({ window: { title: `Symbol: ${EFFECTS[f.effect].label}` }, rejectClose: false,
      content: `<p><strong>${esc(token.name)}</strong> is on the glyph. It's set off by: <em>${esc(f.trigger)}</em></p>`,
      buttons: [{ action: "yes", label: "Set it off" }, { action: "no", label: "Not now", default: true }, { action: "never", label: `Never for ${token.name}` }] }).catch(() => null);
    if (pick === "yes") await glow(drawing.parent.id, f);
    if (pick === "never" && drawing.parent.drawings.has(drawing.id)) await drawing.update({ [`flags.${MODULE_ID}.symbol.exempt`]: [...(f.exempt ?? []), token.actor.uuid] });
  } finally { asking.delete(f.id); }
}
Hooks.on("moveToken", async (token, movement) => {
  if (!isGM() || !movement?.origin || !alive(token)) return;
  const scene = token.parent, glyphs = glyphsOn(scene).filter((d) => flagOf(d).step), areas = areasOn(scene);
  if (!glyphs.length && !areas.length) return;
  const pts = [movement.origin, ...(movement.passed?.waypoints ?? [])].filter((p) => p && Number.isFinite(p.x));
  const jump = (p) => CONFIG.Token.movement.actions[p.action]?.teleport;
  const g = scene.grid.size, r = (GLYPH / 2) * scene.dimensions.distancePixels;
  for (const d of glyphs) {
    const f = flagOf(d);
    if (f.casterUuid === token.actor.uuid) continue;
    const on = (p) => nearDist(f.c, footprint(scene, token, { width: token.width, height: token.height, ...p })) < r && Math.abs((Number(p.elevation ?? token.elevation) || 0) - (f.elevation || 0)) < scene.grid.distance;
    if (on(pts[0])) continue;
    const crossed = pts.slice(1).some((q, i) => {
      if (jump(q)) return on(q);
      const p = pts[i], n = Math.max(1, Math.ceil(Math.hypot(q.x - p.x, q.y - p.y) / (g / 4)));
      for (let k = 1; k <= n; k++) if (on({ ...q, x: p.x + ((q.x - p.x) * k) / n, y: p.y + ((q.y - p.y) * k) / n })) return true;
      return false;
    });
    if (crossed) steppedOn(d, token);
  }
  for (const region of areas) {
    const full = (p) => ({ x: p.x, y: p.y, elevation: p.elevation ?? token.elevation, width: p.width ?? token.width, height: p.height ?? token.height, shape: p.shape ?? token.shape, level: p.level ?? token._source.level });
    if (token.testInsideRegion(region, full(pts[0]))) continue;
    const entered = pts.slice(1).some((q, i) => {
      if (jump(q)) return token.testInsideRegion(region, full(q));
      const p = pts[i], n = Math.max(1, Math.ceil(Math.hypot(q.x - p.x, q.y - p.y) / (g / 2)));
      for (let k = 1; k <= n; k++) if (token.testInsideRegion(region, full({ ...q, x: Math.round(p.x + ((q.x - p.x) * k) / n), y: Math.round(p.y + ((q.y - p.y) * k) / n) }))) return true;
      return false;
    });
    if (entered) await strike(region, [token], turnKey());
  }
});
Hooks.on("updateCombat", async (combat, changed) => {
  if (!isGM() || !("turn" in changed || "round" in changed)) return;
  const scene = combat.scene ?? canvas.scene;
  if (areasOn(scene).length) {
    const prev = combat.previous?.tokenId ? scene.tokens.get(combat.previous.tokenId) : null;
    // The turn that just ended: whoever was already targeted during it isn't again.
    if (prev && alive(prev)) for (const region of areasOn(scene)) {
      if (prev.testInsideRegion(region)) await strike(region, [prev], `${combat.id}:${combat.previous.round}:${combat.previous.turn}`);
    }
  }
  const now = combat.combatant?.token, afraid = now?.actor?.effects.find((e) => !e.disabled && e.statuses.has("frightened") && e.flags?.[MODULE_ID]?.fearPoint?.sceneId === scene?.id);
  if (afraid && alive(now)) ChatMessage.create({ speaker: ChatMessage.getSpeaker({ token: now }),
    content: `<p><strong>Symbol: Fear.</strong> ${esc(now.name)} must move at least 30 ft away from the glyph on this turn, if able.</p>` });
});

// Sleep: any damage wakes them, whether it came from an attack, the GM's damage tools or the HP box.
Hooks.on("dnd5e.damageActor", async (actor, changes) => {
  if (!isGM() || !(changes?.total < 0)) return;
  const asleep = actor.effects.filter((e) => e.flags?.[MODULE_ID]?.symbolSleep).map((e) => e.id);
  if (!asleep.length) return;
  try {
    await actor.deleteEmbeddedDocuments("ActiveEffect", asleep);
    ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor }), content: `<p>${esc(actor.name)} takes damage and wakes up.</p>` });
  } catch (err) { console.warn(`${MODULE_ID} | Symbol's sleeper couldn't be woken`, err); }
});

// ================================================================== When it ends
async function sweep() {
  if (!isGM()) return;
  for (const scene of game.scenes) for (const region of areasOn(scene)) if (game.time.worldTime >= flagOf(region).expires) await region.delete().catch(() => {});
}
Hooks.once("ready", () => sweep());
Hooks.on("updateWorldTime", () => sweep());
