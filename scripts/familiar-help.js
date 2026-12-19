// Champions Guild Automation - familiars come with a Help action (2024: Assist an Attack Roll).
// A familiar distracts an enemy within 5 ft: the next attack roll one of its allies makes against that enemy has
// Advantage. It's used up by that attack, or ends at the start of the familiar's next turn. The item is added by the GM's
// client to every familiar that appears (Find Familiar, Pact of the Chain, Battle Familiar, necklaces ...), and to the
// ones already on a scene when it's opened.
import { MODULE_ID } from "./main.js";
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

// ------------------------------------------------------------------ Find Familiar: one dialog
// dnd5e asks in three places (its cast dialog for Celestial/Fey/Fiend, then a compendium browser for the creature) and
// a Necromancer got a fourth question for the Undead forms. Casting Find Familiar (the spell, or Pact of the Chain)
// now asks once: the form (the normal CR 0 Beasts, plus Pact of the Chain's special forms for its warlock and the
// Necromancy Spellbook's Skeleton and Zombie for a Necromancer), what it is instead of a Beast (Celestial, Fey or Fiend;
// Undead too for a Necromancer) and, for the spell, ritual or spell slot. The cast then runs without dnd5e's dialogs.
const UNDEAD_FORMS = { skeleton: "Compendium.dnd5e.actors24.Actor.mmSkeleton000000", zombie: "Compendium.dnd5e.actors24.Actor.mmZombie00000000" };
const COMMON = ["bat", "cat", "frog", "hawk", "lizard", "octopus", "owl", "rat", "raven", "spider", "weasel"];
const FAMILIAR_ITEMS = new Set(["find-familiar", "pact-of-the-chain"]);
const pendingForm = new Map(); // activity uuid -> { uuid, type: "celestial" | "fey" | "fiend" | "undead" | null (keep its own) }
const isNecromancer = (actor) => !!actor?.items?.some((i) => i.type === "feat" && (i.system?.identifier === "necromancy-spellbook" || /^necromancy spellbook$/i.test(i.name ?? "")));
const hasChain = (actor) => !!actor?.items?.some((i) => i.system?.identifier === "pact-of-the-chain");
const familiarActivity = (a) => a?.type === "summon" && FAMILIAR_ITEMS.has(a.item?.system?.identifier ?? "");
let beastIndex = null;
async function normalForms() {
  if (beastIndex) return beastIndex;
  const pack = game.packs.get("dnd5e.actors24");
  const index = await pack?.getIndex({ fields: ["system.details.cr", "system.details.type.value", "type"] }) ?? [];
  beastIndex = index.filter((e) => e.type === "npc" && e.system?.details?.type?.value === "beast" && Number(e.system?.details?.cr ?? 1) === 0)
    .map((e) => ({ uuid: e.uuid ?? `Compendium.dnd5e.actors24.Actor.${e._id}`, name: e.name }))
    .sort((a, b) => (COMMON.includes(b.name.toLowerCase()) - COMMON.includes(a.name.toLowerCase())) || a.name.localeCompare(b.name));
  return beastIndex;
}
async function specialForms(actor) {
  const chain = actor.items.find((i) => i.system?.identifier === "pact-of-the-chain");
  const profiles = chain?.system.activities?.filter((a) => a.type === "summon").flatMap((a) => a.profiles.filter((p) => p.uuid)) ?? [];
  return Promise.all(profiles.map(async (p) => ({ uuid: p.uuid, name: p.name || (await fromUuid(p.uuid))?.name || p.uuid.split(".").pop() })));
}
async function askFamiliar(activity) {
  const actor = activity.actor, spell = activity.item.type === "spell";
  const groups = [["Normal forms", await normalForms()]];
  if (hasChain(actor)) groups.push(["Pact of the Chain special forms", await specialForms(actor)]);
  if (isNecromancer(actor)) groups.push(["Necromancy Spellbook (Undead)", [{ uuid: UNDEAD_FORMS.skeleton, name: "Skeleton" }, { uuid: UNDEAD_FORMS.zombie, name: "Zombie" }]]);
  const special = new Set(groups.slice(1).flatMap(([, list]) => list.map((f) => f.uuid)));
  const options = groups.map(([label, list]) => `<optgroup label="${esc(label)}">${list.map((f) => `<option value="${esc(f.uuid)}">${esc(f.name)}</option>`).join("")}</optgroup>`).join("");
  const types = ["celestial", "fey", "fiend", ...(isNecromancer(actor) ? ["undead"] : [])];
  const typeOptions = types.map((t) => `<option value="${t}">${esc(CONFIG.DND5E.creatureTypes[t]?.label ?? t)}</option>`).join("");
  const slotOk = spell && Object.entries(actor.system.spells ?? {}).some(([k, s]) => /^spell\d$|^pact$/.test(k) && Number(s.value) > 0);
  const castRow = spell ? `<div class="form-group"><label>Cast</label><div class="form-fields"><select name="cast">
      <option value="ritual">As a ritual (no spell slot, 1 hour 10 minutes)</option>${slotOk ? `<option value="slot">With a spell slot (1 hour)</option>` : ""}</select></div></div>` : "";
  const content = `<p>Your familiar takes the form you choose. A normal form is a ${types.slice(0, 3).map((t) => CONFIG.DND5E.creatureTypes[t]?.label ?? t).join(", ").replace(/, ([^,]*)$/, " or $1")} instead of a Beast; a special form keeps its own creature type.</p>
    <div class="form-group"><label>Form</label><div class="form-fields"><select name="form">${options}</select></div></div>
    <div class="form-group"><label>Creature type</label><div class="form-fields"><select name="type">${typeOptions}</select></div><p class="hint">For a normal form.</p></div>${castRow}`;
  const result = await foundry.applications.api.DialogV2.prompt({
    window: { title: `${activity.item.name}: ${actor.name}` }, position: { width: 460 }, content, rejectClose: false,
    ok: { label: "Summon", icon: "fa-solid fa-paw", callback: (event, button) => ({ form: button.form.elements.form.value, type: button.form.elements.type.value, cast: button.form.elements.cast?.value ?? null }) }
  });
  if (!result?.form) return null;
  return { uuid: result.form, type: special.has(result.form) ? (Object.values(UNDEAD_FORMS).includes(result.form) ? "undead" : null) : result.type, ritual: result.cast !== "slot" };
}
Hooks.once("setup", () => {
  if (!globalThis.libWrapper) return;
  const proto = CONFIG.DND5E.activityTypes.summon.documentClass.prototype;
  libWrapper.register(MODULE_ID, "CONFIG.DND5E.activityTypes.summon.documentClass.prototype.use", async function (wrapped, usage = {}, dialog = {}, message = {}) {
    if (!familiarActivity(this) || usage?.cgaFamiliar || !canvas.scene) return wrapped(usage, dialog, message);
    const pick = await askFamiliar(this).catch((err) => { console.warn(`${MODULE_ID} | familiar dialog failed`, err); return undefined; });
    if (pick === undefined) return wrapped(usage, dialog, message);
    if (!pick) return null; // closed: no cast
    // A form the CR-mode activity can't place (a special form from the other Pact of the Chain activity) is placed by
    // the CR one too: its creature is chosen here, not by the activity's own list.
    const act = this.summon?.mode === "cr" ? this : this.item.system.activities.find((a) => a.type === "summon" && a.summon?.mode === "cr") ?? this;
    pendingForm.set(act.uuid, pick);
    const config = foundry.utils.mergeObject(usage ?? {}, {
      cgaFamiliar: true, create: { summons: true },
      summons: { profile: act.availableProfiles?.[0]?._id ?? act.profiles?.[0]?._id ?? null, creatureType: pick.type && pick.type !== "undead" ? pick.type : act.creatureTypes?.first?.() ?? null }
    }, { inplace: false });
    if (act.item.type === "spell") config.consume = { ...(config.consume ?? {}), spellSlot: !pick.ritual };
    try { return await (act === this ? wrapped(config, { ...dialog, configure: false }, message) : act.use(config, { ...dialog, configure: false }, message)); }
    finally { setTimeout(() => pendingForm.delete(act.uuid), 120000); }
  }, "MIXED"); // MIXED: closing the dialog cancels the cast without calling dnd5e
  libWrapper.register(MODULE_ID, "CONFIG.DND5E.activityTypes.summon.documentClass.prototype.queryActor", async function (wrapped, ...args) {
    const pick = pendingForm.get(this.uuid);
    return pick?.uuid ?? wrapped(...args);
  }, "MIXED"); // MIXED: the form chosen in the familiar dialog replaces dnd5e's compendium browser
});
Hooks.on("dnd5e.preSummonToken", (activity, profile, data) => {
  const pick = activity?.uuid && pendingForm.get(activity.uuid);
  if (!pick || !data?.actorUpdates) return;
  const race = data.actor?.system?.details?.race;
  const own = race instanceof Item ? race.system?.type?.value : data.actor?.system?.details?.type?.value;
  const type = pick.type ?? own; // a special form keeps its own type
  if (!type) return;
  if (race instanceof Item) {
    data.actorUpdates.items = [...(data.actorUpdates.items ?? []).filter((i) => i._id !== race.id), { _id: race.id, "system.type.value": type }];
    delete data.actorUpdates["system.details.type.value"];
  } else data.actorUpdates["system.details.type.value"] = type;
});
Hooks.on("dnd5e.postSummon", (activity) => { if (activity?.uuid) pendingForm.delete(activity.uuid); });
