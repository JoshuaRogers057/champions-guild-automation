// Champions Guild Automation - familiars come with a Help action (2024: Assist an Attack Roll).
// A familiar distracts an enemy within 5 ft: the next attack roll one of its allies makes against that enemy has
// Advantage. It's used up by that attack, or ends at the start of the familiar's next turn. The item is added by the GM's
// client to every familiar that appears (Find Familiar, Pact of the Chain, Battle Familiar, necklaces ...), and to the
// ones already on a scene when it's opened.
import { MODULE_ID, askChoice } from "./main.js";
import { feetBetween } from "./conditions.js";

const IDENT = "familiar-help", ITEM = `Compendium.${MODULE_ID}.cga-features.Item.cgaFamiliarHelp0`, FLAG = "cgaHelp";
// Loaded before the other rules, like conditions.js: some of them look at whether the attack has Advantage.
async function addEffect(actor, effect) {
  if (actor.isOwner) return actor.createEmbeddedDocuments("ActiveEffect", [effect]);
  return MidiQOL.socket().executeAsGM("createEffects", { actorUuid: actor.uuid, effects: [effect] });
}
const tokenDoc = (t) => t?.document ?? t;
const isGM = () => !!game.users.activeGM?.isSelf;
const say = (actor, html) => ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor }), content: `<p>${html}</p>` });
const esc = (s) => foundry.utils.escapeHTML(String(s ?? ""));

/** Was this creature summoned as a familiar? */
export function isFamiliar(actor) {
  const uuid = actor?.flags?.dnd5e?.summon?.origin;
  if (!uuid) return false;
  let item = null;
  try { item = fromUuidSync(uuid, { strict: false }); } catch (err) {}
  return /familiar/i.test(`${item?.name ?? ""} ${item?.system?.identifier ?? ""}`);
}
async function giveHelp(actor) {
  if (!isFamiliar(actor) || actor.items.some((i) => i.system.identifier === IDENT)) return;
  const item = await fromUuid(ITEM);
  if (!item) return;
  const data = item.toObject();
  delete data._id;
  data._stats = { ...(data._stats ?? {}), compendiumSource: ITEM };
  await actor.createEmbeddedDocuments("Item", [data]);
}
const guard = (p) => p.catch((err) => console.warn(`${MODULE_ID} | couldn't give a familiar its Help action`, err));
Hooks.on("createToken", (token) => { if (isGM() && token.actor) guard(giveHelp(token.actor)); });
// Battle Familiar and the like replace an existing familiar's actor data.
Hooks.on("updateToken", (token, changes) => { if (isGM() && ("actorId" in changes || "delta" in changes) && token.actor) guard(giveHelp(token.actor)); });
Hooks.on("canvasReady", async () => {
  if (!isGM()) return;
  for (const t of canvas.scene?.tokens ?? []) if (t.actor) await guard(giveHelp(t.actor));
});

// ------------------------------------------------------------------ using it
Hooks.on("midi-qol.RollComplete", async (workflow) => {
  try {
    if (workflow?.item?.system?.identifier !== IDENT) return;
    const me = tokenDoc(workflow.token), target = tokenDoc(Array.from(workflow.targets ?? [])[0]), actor = workflow.actor;
    if (!me) return;
    if (!target?.actor || target === me) return ui.notifications.warn("Help: target the enemy to distract.");
    if (feetBetween(me, target) > 5) return ui.notifications.warn(`Help: ${target.name} isn't within 5 feet of ${me.name}.`);
    await addEffect(target.actor, { name: "Distracted (Help)", img: "icons/skills/social/diplomacy-handshake-yellow.webp", origin: workflow.item.uuid, transfer: false, showIcon: 2,
      description: `The next attack roll against this creature by an ally of ${esc(me.name)} has Advantage.`,
      flags: { world: { [FLAG]: { helper: me.uuid, disposition: me.disposition } }, dae: { specialDuration: ["turnStartSource"], stackable: "none" } } });
    say(actor, `<strong>Help:</strong> ${esc(me.name)} distracts ${esc(target.name)}. The next attack against it by an ally has Advantage.`);
  } catch (err) { console.warn(`${MODULE_ID} | Help failed`, err); }
});

const used = new WeakMap(); // workflow -> {actor, ids}
Hooks.on("midi-qol.preAttackRollConfig", (workflow) => {
  try {
    const tr = workflow?.attackRollModifierTracker, me = tokenDoc(workflow?.token), target = tokenDoc(Array.from(workflow?.targets ?? [])[0]);
    const helps = target?.actor?.effects.filter((e) => e.flags?.world?.[FLAG] && !e.disabled) ?? [];
    if (!tr || !me || !helps.length) return;
    const mine = helps.filter((e) => e.flags.world[FLAG].disposition === me.disposition && e.flags.world[FLAG].helper !== me.uuid);
    if (!mine.length) return;
    tr.advantage?.add?.("cga-help", "Help");
    used.set(workflow, { actor: target.actor, ids: mine.map((e) => e.id) });
  } catch (err) { console.warn(`${MODULE_ID} | Help failed`, err); }
});
Hooks.on("midi-qol.AttackRollComplete", async (workflow) => {
  const u = used.get(workflow);
  if (!u) return;
  used.delete(workflow);
  const ids = u.ids.filter((id) => u.actor.effects.has(id));
  if (!ids.length) return;
  if (u.actor.isOwner) await u.actor.deleteEmbeddedDocuments("ActiveEffect", ids).catch(() => {});
  else await MidiQOL.socket().executeAsGM("removeEffects", { actorUuid: u.actor.uuid, effects: ids }).catch(() => {});
});

// ------------------------------------------------------------------ Undead Familiar (Necromancer: Necromancy Spellbook)
// A Necromancer's Find Familiar can take one of the normal forms (optionally as an Undead) or the special Skeleton or
// Zombie form. Asked when the spell picks its creature; the familiar's creature type is set as it's placed.
const UNDEAD_FORMS = { skeleton: "Compendium.dnd5e.actors24.Actor.mmSkeleton000000", zombie: "Compendium.dnd5e.actors24.Actor.mmZombie00000000" };
const undeadPick = new Map(); // activity uuid -> "skeleton" | "zombie" | "undead" | "normal"
const isNecromancer = (actor) => !!actor?.items?.some((i) => i.type === "feat" && (i.system?.identifier === "necromancy-spellbook" || /^necromancy spellbook$/i.test(i.name ?? "")));
const undeadFamiliarSpell = (activity) => activity?.item?.system?.identifier === "find-familiar" && isNecromancer(activity.actor);
Hooks.once("setup", () => {
  if (!globalThis.libWrapper) return;
  libWrapper.register(MODULE_ID, "CONFIG.DND5E.activityTypes.summon.documentClass.prototype.queryActor", async function (wrapped, ...args) {
    if (!undeadFamiliarSpell(this)) return wrapped(...args);
    let pick = null;
    try {
      pick = await askChoice(this.actor, "Undead Familiar", `<p>${esc(this.actor.name)}'s Necromancy Spellbook: which form does the familiar take?</p>`, [
        { action: "normal", label: "A normal form", default: true }, { action: "undead", label: "A normal form, as an Undead" },
        { action: "skeleton", label: "Skeleton" }, { action: "zombie", label: "Zombie" }], 60);
    } catch (err) { console.warn(`${MODULE_ID} | Undead Familiar choice failed`, err); }
    undeadPick.set(this.uuid, pick ?? "normal");
    return UNDEAD_FORMS[pick] ?? wrapped(...args);
  }, "MIXED"); // MIXED: Skeleton or Zombie replaces the creature without calling dnd5e's own query
});
Hooks.on("dnd5e.preSummonToken", (activity, profile, data) => {
  const pick = activity?.uuid && undeadPick.get(activity.uuid);
  if (!pick || pick === "normal" || !data?.actorUpdates) return;
  const race = data.actor?.system?.details?.race;
  if (race instanceof Item) data.actorUpdates.items = [...(data.actorUpdates.items ?? []).filter((i) => i._id !== race.id), { _id: race.id, "system.type.value": "undead" }];
  else data.actorUpdates["system.details.type.value"] = "undead";
});
Hooks.on("dnd5e.postSummon", (activity) => { if (activity?.uuid) undeadPick.delete(activity.uuid); });
