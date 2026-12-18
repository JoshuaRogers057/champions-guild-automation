// Champions Guild Automation - Polymorph (the spell, and every item or feature that casts it).
//
// When a target fails its save (a willing one may choose to), the caster picks a Beast in dnd5e's Compendium Browser,
// which only offers 2024 Beasts of a Challenge Rating no higher than the target's level (or its own Challenge Rating).
// The GM's client then transforms the target with dnd5e's own Polymorph settings: it keeps its Hit Points and creature
// type and gains Temporary Hit Points equal to the Beast's. It changes back when the caster's concentration ends, when
// those Temporary Hit Points are gone, or when the GM removes the Polymorphed effect.
import { MODULE_ID, askOwner } from "./main.js";

const FLAG = "polymorph"; // on the transformed actor: { concentration, caster }
const MARK = "Polymorphed";
const isPolymorph = (item) => item?.type === "spell" && item.system.identifier === "polymorph";
const esc = (s) => foundry.utils.escapeHTML(String(s));
const say = (content, actor) => ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor }), content: `<p>${content}</p>` });
const isGM = () => !!game.users.activeGM?.isSelf;
const tokenDoc = (t) => t?.document ?? t;
const limitOf = (actor) => (actor.type === "npc" ? actor.system.details.cr : null) ?? actor.system.details.level ?? 0;
const crText = (cr) => ({ 0.125: "1/8", 0.25: "1/4", 0.5: "1/2" })[cr] ?? String(cr);
const formData = (actor) => actor?.flags?.[MODULE_ID]?.[FLAG];
/** A Circle of the Moon Druid (the website names the subclass circle-of-the-moon; dnd5e's book copy is circle-moon). */
export const isMoonDruid = (actor) => Number(actor?.classes?.druid?.system?.levels ?? 0) >= 3
  && !!actor.items?.some((i) => i.system?.identifier === "circle-forms" || (i.type === "subclass" && /moon/.test(i.system?.identifier ?? "")));

let socket = null;
Hooks.once("socketlib.ready", () => {
  socket = socketlib.registerModule(MODULE_ID);
  socket.register("polymorph", transformAsGM);
  socket.register("polymorphWilling", willingAsGM);
});

// ------------------------------------------------------------------ what the pickers offer
// 2014 monsters (D&D Beyond imports bring some), and the stat blocks of spells and magic items, which aren't Beasts a
// character knows. Only while a form is being picked; the GM's own browsing isn't touched.
const NOT_BEASTS = new Set(["Phantom Steed", "Goat of Traveling"]);
let picking = 0;
async function whilePicking(fn) { picking++; try { return await fn(); } finally { picking--; } }
Hooks.once("setup", () => {
  if (!globalThis.libWrapper) return;
  libWrapper.register(MODULE_ID, "dnd5e.applications.CompendiumBrowser.fetch", async function (wrapped, documentClass, options = {}, ...rest) {
    if (!picking || documentClass?.documentName !== "Actor") return wrapped(documentClass, options, ...rest);
    const found = await wrapped(documentClass, options, ...rest);
    const modern = game.settings.get("dnd5e", "rulesVersion") === "modern";
    return found.filter((e) => !(modern && e.system?.source?.rules === "2014") && (e.system?.details?.cr ?? null) !== null && !NOT_BEASTS.has(e.name)
      && !e.uuid.includes(`.${MODULE_ID}.`));
  }, "WRAPPER");
  // Wild Shape and the other transformations use the same picker.
  libWrapper.register(MODULE_ID, "CONFIG.DND5E.activityTypes.transform.documentClass.prototype.queryActor", function (wrapped, profile, ...args) {
    // Circle Forms: a Moon Druid's plain Wild Shape offers forms up to CR (Druid level / 3) too.
    const actor = this.actor;
    if (profile && this.item?.system?.identifier === "wild-shape" && actor && isMoonDruid(actor)) {
      const cr = Math.max(1, Math.floor(Number(actor.classes?.druid?.system?.levels ?? 0) / 3));
      const base = Number(dnd5e.utils.simplifyBonus(profile.cr, this.getRollData({ deterministic: true })) || 0);
      if (cr > base) profile = { ...profile, cr: String(cr) };
    }
    return whilePicking(() => wrapped(profile, ...args));
  }, "WRAPPER");
});

async function pickBeast(name, limit) {
  const open = () => whilePicking(() => dnd5e.applications.CompendiumBrowser.selectOne({
    window: { title: `Polymorph: a Beast for ${name} (CR ${crText(limit)} or lower)` },
    filters: { locked: { documentClass: "Actor", types: new Set(["npc"]), additional: { cr: { max: limit }, type: { beast: 1 } } } }
  }));
  for (;;) {
    const uuid = await open();
    if (uuid) return uuid;
    const again = await foundry.applications.api.DialogV2.confirm({ window: { title: "Polymorph" }, rejectClose: false,
      content: `<p>No Beast was picked for ${esc(name)}. Pick one now?</p>` }).catch(() => false);
    if (!again) return null;
  }
}

// ------------------------------------------------------------------ casting
// A willing creature chooses to fail. The caster always is when it's the target; an ally's player is asked.
const WILLING = "cgaPolymorphWilling";
async function willingAsGM(actorUuid, on) {
  const actor = await fromUuid(actorUuid);
  if (!actor) return false;
  const old = actor.effects.filter((e) => e.flags?.world?.[WILLING]).map((e) => e.id);
  if (old.length) await actor.deleteEmbeddedDocuments("ActiveEffect", old);
  if (on) await actor.createEmbeddedDocuments("ActiveEffect", [{ name: "Willing (Polymorph)", img: "icons/svg/upgrade.svg", showIcon: 0,
    system: { changes: [{ key: "flags.midi-qol.fail.ability.save.wis", type: "override", value: "1", priority: 20, phase: "initial" }] },
    flags: { world: { [WILLING]: true }, dae: { specialDuration: [] } } }]);
  return true;
}
const willing = new WeakMap(); // workflow -> [actor uuids]
Hooks.on("midi-qol.preCheckSaves", async (workflow) => {
  try {
    if (!isPolymorph(workflow?.item) || workflow.activity?.type !== "save" || !socket) return;
    const caster = tokenDoc(workflow.token), yes = [];
    for (const t of workflow.hitTargets?.size ? workflow.hitTargets : workflow.targets ?? []) {
      const target = tokenDoc(t);
      if (!target?.actor || !caster) continue;
      const self = target.actor === workflow.actor;
      if (!self && target.disposition !== caster.disposition) continue;
      if (!self && !(await askOwner(target.actor, `Polymorph: ${target.name}`, `<p>${esc(workflow.actor.name)} casts Polymorph on ${esc(target.name)}. Let it happen (fail the save on purpose)?</p>`))) continue;
      await socket.executeAsGM("polymorphWilling", target.actor.uuid, true);
      yes.push(target.actor.uuid);
    }
    willing.set(workflow, yes);
  } catch (err) { console.warn(`${MODULE_ID} | Polymorph: asking a willing target failed`, err); }
});

Hooks.on("midi-qol.RollComplete", async (workflow) => {
  try {
    if (!isPolymorph(workflow?.item) || workflow.activity?.type !== "save") return;
    for (const uuid of willing.get(workflow) ?? []) await socket?.executeAsGM("polymorphWilling", uuid, false);
    const caster = workflow.actor;
    const concentration = caster.concentration?.effects?.find?.((e) => e.flags?.dnd5e?.item?.id === workflow.item.id || e.system?.origin?.item?.includes?.(workflow.item.id))
      ?? caster.concentration?.effects?.first?.() ?? null;
    for (const t of workflow.failedSaves ?? []) {
      const target = tokenDoc(t);
      if (!target?.actor) continue;
      if (!socket || !game.users.activeGM) { ui.notifications.warn("Polymorph: a GM must be online to transform the target."); return; }
      const name = target.name, uuid = await pickBeast(name, limitOf(target.actor));
      if (!uuid) { say(`<strong>Polymorph:</strong> no Beast was picked for ${esc(name)}. The GM can drag one onto its sheet.`, caster); continue; }
      const keepSelf = target.actor === caster && caster.items.some((i) => i.system.identifier === "shape-shifter" && /transmuter/i.test(i.system.requirements ?? ""));
      const r = await socket.executeAsGM("polymorph", target.uuid, uuid, { concentration: concentration?.uuid ?? null, caster: caster.uuid, keepSelf });
      if (r) say(`<strong>Polymorph:</strong> ${esc(name)} turns into a <strong>${esc(r.form)}</strong> with ${r.temp} Temporary Hit Points. It changes back when they're gone or the spell ends.`, caster);
    }
  } catch (err) { console.warn(`${MODULE_ID} | Polymorph failed`, err); }
});

// ------------------------------------------------------------------ transforming (GM)
const busy = new Set(); // form uuids being changed, so the effects that come and go meanwhile don't end the spell
async function transformAsGM(tokenUuid, sourceUuid, { concentration, caster, keepSelf }) {
  const token = await fromUuid(tokenUuid), source = await fromUuid(sourceUuid);
  if (!token?.actor || !source) return null;
  if (formData(token.actor)) await endForm(token.actor, { spell: false });
  const doc = await fromUuid(tokenUuid) ?? token.parent.tokens.find((t) => t.actorId === token.actorId && t.x === token.x && t.y === token.y); // changing back replaces an unlinked token
  const actor = doc.actor, linked = !actor.isToken;
  if (linked && canvas.scene !== doc.parent) ui.notifications.warn(`Polymorph: open the scene "${doc.parent.name}" so ${doc.name}'s token changes too.`);
  const preset = CONFIG.DND5E.transformation.presets.polymorph.settings;
  const keep = new Set(preset.keep);
  if (keepSelf) for (const k of ["mental", "class", "feats", "saves", "skills", "gearProf", "languages", "spells"]) keep.add(k);
  const settings = new dnd5e.dataModels.settings.TransformationSetting({ ...foundry.utils.deepClone(preset), keep, preset: "polymorph" });
  const key = actor.uuid;
  busy.add(key);
  try {
    await actor.transformInto(source, settings, { renderSheet: false });
    const form = linked ? game.actors.find((a) => a.flags?.dnd5e?.isPolymorphed && a.flags.dnd5e.originalActor === (actor.flags?.dnd5e?.originalActor ?? actor.id) && a.flags.dnd5e.previousActorIds?.includes(actor.id)) : doc.actor;
    if (!form) return null;
    const temp = Number(source.system.attributes.hp.max ?? 0);
    const update = { [`flags.${MODULE_ID}.${FLAG}`]: { concentration, caster, original: actor.uuid } };
    if (Number(form.system.attributes.hp.temp ?? 0) !== temp) update["system.attributes.hp.temp"] = temp;
    await form.update(update);
    return { form: source.name, temp };
  } finally { setTimeout(() => busy.delete(key), 500); }
}

/** Change a polymorphed creature back and end the spell. */
export async function endForm(form, { spell = true } = {}) {
  const data = formData(form);
  if (!data || busy.has(form.uuid)) return;
  busy.add(form.uuid);
  try {
    const original = form.isToken ? null : game.actors.get(form.flags.dnd5e?.originalActor), name = form.isToken ? form.token.name : original?.name ?? form.name;
    const caster = data.caster ? await fromUuid(data.caster) : null;
    const scene = form.token?.parent, at = form.isToken ? { x: form.token.x, y: form.token.y, base: form.token.actorId } : null;
    await form.revertOriginalForm({ renderSheet: false });
    if (!spell) return;
    const back = original ?? scene?.tokens.find((t) => t.actorId === at?.base && t.x === at.x && t.y === at.y)?.actor;
    const marks = back?.effects.filter((e) => e.name === MARK).map((e) => e.id) ?? [];
    if (marks.length) await back.deleteEmbeddedDocuments("ActiveEffect", marks).catch(() => {});
    const conc = data.concentration ? await fromUuid(data.concentration) : null;
    if (conc) await conc.delete().catch(() => {});
    say(`<strong>Polymorph</strong> ends: ${esc(name.replace(/\s*\([^()]*\)$/, "") || name)} is back to normal.`, caster ?? back);
  } catch (err) { console.warn(`${MODULE_ID} | ending Polymorph failed`, err); }
  finally { setTimeout(() => busy.delete(form.uuid), 500); }
}
function* forms() {
  for (const a of game.actors) if (formData(a) && a.flags?.dnd5e?.isPolymorphed) yield a;
  for (const s of game.scenes) for (const t of s.tokens) if (!t.actorLink && t.actor && formData(t.actor) && t.actor.flags?.dnd5e?.isPolymorphed) yield t.actor;
}
Hooks.on("deleteActiveEffect", (effect, options) => {
  if (!isGM() || options?.undo || !(effect.parent instanceof Actor)) return;
  for (const form of [...forms()]) {
    const data = formData(form), concId = data.concentration?.split(".").pop();
    const concEnded = data.concentration && (effect.uuid === data.concentration || (effect.parent === form && effect.id === concId));
    const unmarked = effect.name === MARK && (effect.parent === form || effect.parent.uuid === data.original);
    if (concEnded || unmarked) setTimeout(() => endForm(form), 50);
  }
});
Hooks.on("updateActor", (actor, changes) => {
  if (!isGM() || !formData(actor) || !actor.flags?.dnd5e?.isPolymorphed) return;
  if (foundry.utils.hasProperty(changes, "system.attributes.hp") && !(Number(actor.system.attributes.hp.temp) > 0)) setTimeout(() => endForm(actor), 300); // after midi has finished with the damage
});
