// Champions Guild Automation - Battle Familiar (Arcana Unleashed).
//  - Empower an existing familiar: if the caster has a Find Familiar familiar on the scene, casting Battle Familiar
//    asks whether to empower it (Brute, Flyer or Stalker) or to summon a separate battle familiar. Empowering:
//      * no new creature is summoned (dnd5e.preSummon is refused for that cast);
//      * the familiar's game statistics become the Battle Familiar stat block for 1 hour - ability scores, AC, Speed,
//        Charmed/Frightened immunity, Talented, and the Multiattack / Rend / Flyby / Prowl actions (Rend uses the
//        caster's spell attack modifier, 1d8 + 3 + spell level Force) - but it keeps its creature type, alignment,
//        Hit Points, Hit Point Dice and its Find Familiar features;
//      * it gains Temporary Hit Points equal to the battle familiar's Hit Points (30 Brute / 20 Flyer or Stalker,
//        +5 per spell level above 2). The spell ends early when those are gone; any left vanish when it ends, and
//        the familiar goes back to its own statistics.
//  - Summoned battle familiars get Talented (half the spell level, rounded down, to ability checks and saving throws).
// The spell's macro (src/macros/battle-familiar.js) calls battleFamiliarMacro at [preItemRoll] and [postActiveEffects].
import { MODULE_ID, askChoice, cgaSocketOf } from "./main.js";

const FLAG = "cgaBattleFamiliar";
const FORMS = {
  brute: { label: "Brute", uuid: `Compendium.${MODULE_ID}.cga-summons.Actor.cgaSumBatFamBrut`, hp: 30, ac: 2 },
  flyer: { label: "Flyer", uuid: `Compendium.${MODULE_ID}.cga-summons.Actor.cgaSumBatFamFlye`, hp: 20, ac: 0, fly: 30 },
  stalker: { label: "Stalker", uuid: `Compendium.${MODULE_ID}.cga-summons.Actor.cgaSumBatFamStal`, hp: 20, ac: 0 }
};
const esc = (s) => foundry.utils.escapeHTML(String(s ?? ""));
const chg = (key, value, type = "override") => ({ key, value: String(value), type, priority: 20, phase: "initial" });
const say = (actor, html, whisper) => ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor }), content: `<p>${html}</p>`, ...(whisper ? { whisper } : {}) });
const isGM = () => !!game.users.activeGM?.isSelf;
const isBattleFamiliarSpell = (item) => item?.system?.identifier === "battle-familiar" || /^battle familiar$/i.test(item?.name ?? "");
const halfLevel = (level) => Math.floor(Number(level) / 2);

/** The spell item a summoned creature came from, or null. */
function originItem(actor) {
  const uuid = actor?.flags?.dnd5e?.summon?.origin;
  if (!uuid) return null;
  try { return fromUuidSync(uuid, { strict: false }); } catch (err) { return null; }
}
/** The caster's Find Familiar familiars on a scene (Pact of the Chain casts Find Familiar too). */
export function findFamiliarsOf(caster, scene = canvas.scene) {
  return (scene?.tokens ?? []).filter((t) => {
    const item = originItem(t.actor);
    if (!item || isBattleFamiliarSpell(item)) return false;
    const owner = item.actor ?? item.parent;
    return owner === caster && (item.system?.identifier === "find-familiar" || /find familiar/i.test(item.name ?? ""));
  });
}
const empowerEffect = (actor) => actor?.effects?.find((e) => e.flags?.world?.[FLAG]);
// The familiar's own actions and traits (its old stat block) are set aside while empowered; Find Familiar's features
// (Help, and anything else the module or the spell gave it) and what it carries stay.
const KEEP = new Set(["familiar-help"]);
const ownStatBlockItem = (i) => ["feat", "weapon"].includes(i.type) && !KEEP.has(i.system?.identifier) && !i.flags?.world?.[FLAG]
  && !(i.type === "weapon" && i.system?.type?.value && !/natural/i.test(i.system.type.value));

// ------------------------------------------------------------------ GM-side writes (a player may not own the familiar)
async function writeHere(actorUuid, op, data) {
  const actor = await fromUuid(actorUuid);
  if (!actor) return null;
  if (op === "createEffect") return (await actor.createEmbeddedDocuments("ActiveEffect", [data]))[0]?.id ?? null;
  if (op === "createItems") return (await actor.createEmbeddedDocuments("Item", data)).map((i) => i.id);
  if (op === "restoreItems") return (await actor.createEmbeddedDocuments("Item", data.filter((d) => !actor.items.has(d._id)), { keepId: true })).map((i) => i.id);
  if (op === "deleteItems") return actor.deleteEmbeddedDocuments("Item", data.filter((id) => actor.items.has(id)));
  if (op === "deleteEffect") return actor.effects.has(data.id) ? actor.deleteEmbeddedDocuments("ActiveEffect", [data.id], { cgaReason: data.reason }).catch(() => null) : null;
  if (op === "update") return actor.update(data);
  return null;
}
const write = (actor, op, data) => (actor.isOwner ? writeHere(actor.uuid, op, data) : cgaSocketOf()?.executeAsGM("cgaBattleFamiliar", actor.uuid, op, data));
Hooks.once("socketlib.ready", () => { cgaSocketOf()?.register("cgaBattleFamiliar", writeHere); });

// ------------------------------------------------------------------ the cast
const pending = new Map(); // caster actor uuid -> { tokenUuid, form }

/** Spell macro entry point. Returns false at preItemRoll to cancel the cast. */
export async function battleFamiliarMacro(pass, workflow) {
  const caster = workflow?.actor, item = workflow?.item;
  if (!caster || !isBattleFamiliarSpell(item)) return;
  if (pass === "preItemRoll") {
    pending.delete(caster.uuid);
    const fams = findFamiliarsOf(caster);
    if (!fams.length) return; // no familiar here: the spell summons one as usual
    const fam = fams[0];
    const buttons = Object.entries(FORMS).map(([key, f], i) => ({ action: key, label: `Empower ${esc(fam.name)}: ${f.label}`, default: i === 0 }));
    buttons.push({ action: "summon", label: "Summon a separate battle familiar" }, { action: "cancel", label: "Cancel" });
    const pick = await askChoice(caster, "Battle Familiar",
      `<p>You have a familiar from Find Familiar here (<strong>${esc(fam.name)}</strong>). Casting Battle Familiar empowers it: it takes the Battle Familiar stat block for 1 hour and keeps its creature type, Hit Points and Find Familiar features, gaining Temporary Hit Points instead.</p><p>Which form?</p>`,
      buttons, 120);
    if (!pick || pick === "cancel") return false;
    if (pick === "summon") return;
    pending.set(caster.uuid, { tokenUuid: fam.uuid, form: pick });
    return;
  }
  if (pass === "postActiveEffects") {
    const p = pending.get(caster.uuid);
    if (!p) return;
    pending.delete(caster.uuid);
    const level = Number(workflow.castData?.castLevel ?? item.system?.level ?? 2) || 2;
    const tok = await fromUuid(p.tokenUuid);
    if (!tok?.actor) return ui.notifications.warn("Battle Familiar: the familiar is gone.");
    await empower(caster, tok, p.form, level, item);
  }
}
// The cast that empowers doesn't also summon a creature.
Hooks.on("dnd5e.preSummon", (activity) => {
  if (!isBattleFamiliarSpell(activity?.item) || !pending.has(activity.actor?.uuid)) return;
  return false;
});

/** The caster's spell attack modifier (what a summon's "match attacks" uses). */
function spellAttack(caster, spellItem) {
  const data = caster.getRollData();
  const ability = spellItem?.system?.availableAbilities?.first?.() ?? spellItem?.abilityMod ?? caster.system.attributes?.spellcasting ?? "int";
  const mod = Number(data.abilities?.[ability]?.mod ?? 0);
  const prof = Number(data.attributes?.prof ?? 0);
  let extra = 0;
  try { extra = Number(dnd5e.utils.simplifyBonus(caster.system.bonuses?.msak?.attack ?? "", data)) || 0; } catch (err) {}
  return mod + prof + extra;
}

async function empower(caster, tokenDoc, formKey, level, spellItem) {
  const form = FORMS[formKey] ?? FORMS.brute, fam = tokenDoc.actor;
  // One at a time: a new casting replaces the earlier empowerment (cleaned up here, before the new one starts).
  const old = empowerEffect(fam);
  replacing.add(fam.uuid);
  try {
    if (old) {
      const info = old.flags.world[FLAG];
      await write(fam, "deleteEffect", { id: old.id, reason: "replaced" });
      await cleanUp(fam, info, "replaced");
    }
    await applyEmpower(caster, tokenDoc, formKey, level, spellItem);
  } finally { replacing.delete(fam.uuid); }
}
const replacing = new Set(); // familiars being re-empowered: the "no Temporary Hit Points left" rule waits

async function applyEmpower(caster, tokenDoc, formKey, level, spellItem) {
  const form = FORMS[formKey] ?? FORMS.brute, fam = tokenDoc.actor;
  const src = await fromUuid(form.uuid);
  if (!src) return ui.notifications.error("Battle Familiar: the stat block wasn't found in the module's compendium.");
  const ac = 11 + level + form.ac, temp = form.hp + 5 * Math.max(0, level - 2), atk = spellAttack(caster, spellItem), half = halfLevel(level);
  const abilities = src.system.abilities;
  const changes = [
    ...["str", "dex", "con", "int", "wis", "cha"].map((k) => chg(`system.abilities.${k}.value`, abilities[k].value)),
    chg("system.attributes.ac.calc", "flat"), chg("system.attributes.ac.flat", ac),
    chg("system.attributes.movement.walk", 40), chg("system.attributes.movement.swim", 30),
    chg("system.attributes.movement.fly", form.fly ?? 0), chg("system.attributes.movement.hover", form.fly ? "true" : "false"),
    chg("system.attributes.movement.climb", 0), chg("system.attributes.movement.burrow", 0),
    chg("system.traits.ci.value", "charmed", "add"), chg("system.traits.ci.value", "frightened", "add"),
    chg("system.bonuses.abilities.check", `+${half}`, "add"), chg("system.bonuses.abilities.save", `+${half}`, "add")
  ];
  // The stat block's actions, scaled to the spell level.
  const items = src.items.map((i) => {
    const d = i.toObject();
    delete d._id;
    foundry.utils.setProperty(d, `flags.world.${FLAG}`, true);
    for (const a of Object.values(d.system.activities ?? {})) {
      if (a.type === "attack") {
        a.attack = { ...(a.attack ?? {}), flat: true, bonus: String(atk) };
        for (const part of a.damage?.parts ?? []) part.bonus = String(3 + level);
      }
    }
    if (d.system.identifier === "multiattack") d.system.description.value = `<p>The familiar makes ${half} Rend attack${half === 1 ? "" : "s"} (half the spell's level, rounded down).${formKey === "stalker" ? " It can replace one of them with Prowl." : ""}</p>`;
    return d;
  });
  const stashed = fam.items.filter(ownStatBlockItem).map((i) => i.toObject());
  if (stashed.length) await write(fam, "deleteItems", stashed.map((d) => d._id));
  const itemIds = (await write(fam, "createItems", items)) ?? [];
  await write(fam, "createEffect", {
    name: `Battle Familiar (${form.label})`, img: spellItem?.img ?? src.img, origin: spellItem?.uuid, transfer: false,
    duration: { seconds: 3600, startTime: game.time.worldTime },
    description: `<p>Empowered by ${esc(caster.name)}'s Battle Familiar (level ${level}): Battle Familiar stat block (${form.label}), keeping its creature type, alignment, Hit Points and Find Familiar features. Ends when its ${temp} Temporary Hit Points are gone.</p>`,
    system: { changes },
    flags: { world: { [FLAG]: { caster: caster.uuid, form: formKey, level, temp, items: itemIds, stashed, spell: spellItem?.uuid ?? null } } }
  });
  const curTemp = Number(fam.system.attributes.hp.temp ?? 0);
  await write(fam, "update", { "system.attributes.hp.temp": Math.max(curTemp, temp) });
  await say(caster, `<strong>Battle Familiar:</strong> ${esc(tokenDoc.name)} is empowered as a ${form.label} for 1 hour: AC ${ac}, ${temp} Temporary Hit Points, ${half} Rend attack${half === 1 ? "" : "s"} (+${atk} to hit, 1d8 + ${3 + level} Force), +${half} to ability checks and saving throws. It ends early when the Temporary Hit Points are gone.`);
}

/** End an empowerment: remove the stat block effect and actions, and any Temporary Hit Points it left. */
export async function endEmpower(fam) {
  const eff = empowerEffect(fam);
  if (eff) await write(fam, "deleteEffect", { id: eff.id, reason: "ended" });
}
async function cleanUp(fam, info, reason) {
  const ids = (info?.items ?? []).concat(fam.items.filter((i) => i.flags?.world?.[FLAG]).map((i) => i.id));
  if (ids.length) await write(fam, "deleteItems", [...new Set(ids)]);
  if (info?.stashed?.length) await write(fam, "restoreItems", info.stashed);
  if (Number(fam.system.attributes.hp.temp ?? 0) > 0 && reason !== "temp") await write(fam, "update", { "system.attributes.hp.temp": 0 }); // a replaced casting's are gone too
  const caster = info?.caster ? fromUuidSync(info.caster, { strict: false }) : null;
  if (reason && reason !== "replaced") await say(caster ?? fam, `<strong>Battle Familiar</strong> ends for ${esc(fam.name)}${reason === "temp" ? ": its Temporary Hit Points are gone" : ""}. It reverts to its own statistics.`);
}

// The effect went (expired, removed, replaced): take the actions and leftover Temporary Hit Points away. Active GM only.
Hooks.on("deleteActiveEffect", async (effect, options) => {
  try {
    const info = effect.flags?.world?.[FLAG];
    const fam = effect.parent;
    if (!info || !(fam instanceof Actor) || !isGM()) return;
    if (options?.cgaReason === "replaced") return;
    await cleanUp(fam, info, options?.cgaReason ?? "ended");
  } catch (err) { console.warn(`${MODULE_ID} | Battle Familiar cleanup failed`, err); }
});
// No Temporary Hit Points left: the spell ends early.
Hooks.on("updateActor", async (actor, changes) => {
  try {
    if (!isGM() || replacing.has(actor.uuid)) return;
    const temp = foundry.utils.getProperty(changes, "system.attributes.hp.temp");
    if (temp === undefined || Number(temp) > 0) return;
    const eff = empowerEffect(actor);
    if (eff) await actor.deleteEmbeddedDocuments("ActiveEffect", [eff.id], { cgaReason: "temp" });
  } catch (err) { console.warn(`${MODULE_ID} | Battle Familiar end failed`, err); }
});

// ------------------------------------------------------------------ summoned battle familiars: Talented
Hooks.on("dnd5e.postSummon", async (activity, profile, tokens) => {
  try {
    if (!isBattleFamiliarSpell(activity?.item)) return;
    for (const t of tokens ?? []) {
      const actor = t.actor, level = Number(actor?.flags?.dnd5e?.summon?.level ?? activity.item.system?.level ?? 2);
      if (!actor || actor.effects.some((e) => e.flags?.world?.cgaTalented)) continue;
      const half = halfLevel(level);
      if (!half) continue;
      await write(actor, "createEffect", { name: `Talented (+${half})`, img: "icons/magic/control/buff-flight-wings-runes-blue.webp", transfer: false,
        system: { changes: [chg("system.bonuses.abilities.check", `+${half}`, "add"), chg("system.bonuses.abilities.save", `+${half}`, "add")] },
        flags: { world: { cgaTalented: true } } });
      const multi = actor.items.find((i) => i.system.identifier === "multiattack");
      if (multi) await multi.update({ "system.description.value": `<p>The familiar makes ${half} Rend attack${half === 1 ? "" : "s"} (half the spell's level, rounded down).${actor.items.some((i) => i.system.identifier === "prowl") ? " It can replace one of them with Prowl." : ""}</p>` }).catch(() => {});
    }
  } catch (err) { console.warn(`${MODULE_ID} | Battle Familiar Talented failed`, err); }
});

Hooks.once("ready", () => {
  const mod = game.modules.get(MODULE_ID);
  if (mod) mod.api = Object.assign(mod.api ?? {}, { battleFamiliarMacro, endBattleFamiliar: endEmpower, findFamiliarsOf });
});
