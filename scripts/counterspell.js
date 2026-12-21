// Champions Guild Automation - Counterspell (2024): asked when an enemy casts a spell.
//
//  - When a creature casts a spell with a Verbal, Somatic or Material component, every enemy of it that sees it within
//    60 ft, has its Reaction and can cast Counterspell (a prepared spell with a slot, or a feature that casts it, such as
//    a Mage's Protective Magic) is asked, one after another, on its player's (or the GM's) screen. It's asked once the
//    caster has settled on the slot, before anything is spent or happens.
//  - Yes casts it at the caster: a Constitution save against the spell save DC. On a failure the spell has no effect: the
//    action, Bonus Action or Reaction and any charges or uses are gone, the spell slot isn't.
//  - Counterspell is a spell too, so it can be countered the same way. A creature that is spending a slot on the first
//    spell can't answer with one of its own: only one slot a turn.
//  - Nobody is asked about a spell without components (Subtle Spell, a magic item's spell), about the later activities of
//    a spell that's already running, or about being hit or attacked (reaction-prompts.js keeps it out of midi's prompts).
import { MODULE_ID, askChoiceHere, cgaSocketOf, edgeDistance, isIncapacitated, responsibleUser } from "./main.js";

const RANGE = 60, SECONDS = 30;
const esc = (s) => foundry.utils.escapeHTML(String(s ?? ""));
const docOf = (t) => t?.document ?? t;
const slug = (s) => String(s ?? "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
export const isCounterspell = (item) => item?.system?.identifier === "counterspell" || slug(item?.name) === "counterspell";
const sideOf = (t) => Math.sign(t?.disposition ?? 0);

// ================================================================== Is this a creature casting a spell?
const COMPONENTS = ["vocal", "somatic", "material"];
// A magic item casts its spell without components, a Spell Scroll without the Material ones (Dungeon Master's Guide).
const GEAR = new Set(["weapon", "equipment", "consumable", "tool", "loot", "container"]);
function componentsOf(item) {
  const props = new Set(COMPONENTS.filter((c) => item.system.properties?.has?.(c)));
  const from = item.getFlag?.("dnd5e", "cachedFor");
  const source = from ? fromUuidSync(from, { relative: item.actor, strict: false })?.item : null;
  if (source && GEAR.has(source.type)) {
    if (source.system.type?.value !== "scroll") return new Set();
    props.delete("material");
  }
  // Psychic Spells (Great Old One): a Warlock's Enchantment or Illusion needs no Verbal or Somatic components.
  if (["enc", "ill"].includes(item.system.school) && item.actor?.items.some((i) => i.system?.identifier === "psychic-spells")
    && String(item.system.sourceItem ?? item.system.sourceClass ?? "").includes("warlock")) { props.delete("vocal"); props.delete("somatic"); }
  return props;
}
function isCasting(activity, usage) {
  const item = activity?.item;
  if (item?.type !== "spell" || !item.actor || !componentsOf(item).size) return false;
  if (activity.midiProperties?.automationOnly) return false;
  // Later uses of a running spell: they never spend a slot, or they have a casting time of their own.
  if (activity.consumption?.spellSlot === false) return false;
  if (activity.activation?.override && activity.activation.type !== item.system.activation?.type) return false;
  // The same activity again without its slot while concentrating on it (Vampiric Touch's later attacks).
  if (item.system.level > 0 && usage?.consume !== undefined && (usage.consume === false || usage.consume?.spellSlot === false) && !item.getFlag?.("dnd5e", "cachedFor")) {
    try { if (MidiQOL.getConcentrationEffect?.(item.actor, item)) return false; } catch (err) { /* older midi */ }
  }
  return true;
}

// ================================================================== Who can answer?
function slotFor(actor, level) {
  return Object.entries(actor.system.spells ?? {}).map(([key, s]) => ({ key, level: Number(s.level) || Number(/^spell(\d)$/.exec(key)?.[1]) || 0, value: Number(s.value) || 0 }))
    .filter((s) => s.value > 0 && s.level >= level).sort((a, b) => a.level - b.level || (a.key === "pact" ? -1 : 1))[0] ?? null;
}
// The ways this creature can cast it now: [{ uuid, label, slot }].
async function waysOf(actor, noSlots) {
  const out = [];
  const affordable = async (activity) => {
    try {
      const config = activity._prepareUsageConfig({ create: false });
      if (activity.isSpell) foundry.utils.setProperty(config, "consume.spellSlot", false);
      return !Array.isArray(await activity._prepareUsageUpdates(config, { returnErrors: true }));
    } catch (err) { return true; }
  };
  for (const item of actor.items) {
    if (item.type === "spell") {
      if (!isCounterspell(item) || item.getFlag("dnd5e", "cachedFor")) continue;
      const free = ["atwill", "innate"].includes(item.system.method);
      if (!free && actor.type === "character" && item.system.method === "spell" && !Number(item.system.prepared)) continue;
      const slot = free ? null : slotFor(actor, item.system.level || 3);
      if (!free && (!slot || noSlots)) continue;
      const activity = item.system.activities?.find((a) => a.type === "save") ?? item.system.activities?.contents[0];
      if (!activity?.canUse || !(await affordable(activity))) continue;
      out.push({ uuid: activity.uuid, slot: slot?.key ?? null, label: slot ? `Counterspell (level ${slot.level} slot)` : "Counterspell" });
    } else for (const activity of item.system.activities ?? []) {
      if (activity.type !== "cast" || !isCounterspell(activity.cachedSpell) || !activity.canUse) continue;
      if (item.system.attunement === "required" && !item.system.attuned) continue;
      if (!(await affordable(activity))) continue;
      out.push({ uuid: activity.uuid, slot: null, label: item.name });
    }
  }
  return out;
}
const feetApart = (a, b) => Math.max(edgeDistance(a, b, a.parent), Math.abs(Number(a.elevation ?? 0) - Number(b.elevation ?? 0)));
function seesCaster(token, caster) {
  const actor = token.actor, me = token.object, them = caster.object;
  const senses = actor.system.attributes?.senses ?? {}, range = (s) => Number(senses.ranges?.[s] ?? senses[s] ?? 0);
  const feet = feetApart(token, caster), without = Math.max(range("truesight"), range("blindsight")) >= feet;
  if (actor.statuses.has("blinded") && range("blindsight") < feet) return false;
  if (!me || !them) return true;
  if (me.hasSight) { try { return MidiQOL.canSee(me, them) !== false; } catch (err) { /* the plain test below */ } }
  // Most monsters' tokens have their vision switched off, and midi-qol lets those see everything, even through walls.
  if (caster.actor?.statuses.has("invisible") && !without) return false;
  try { return !CONFIG.Canvas.polygonBackends.sight.testCollision(token.getCenterPoint?.() ?? me.center, caster.getCenterPoint?.() ?? them.center, { type: "sight", mode: "any" }); } catch (err) { return true; }
}
function witnesses(caster) {
  const seen = new Set();
  return caster.parent.tokens.filter((t) => {
    const actor = t.actor;
    if (!actor || t === caster || seen.has(actor.uuid) || !sideOf(t) || sideOf(t) !== -sideOf(caster)) return false;
    if (t.hidden || Number(actor.system.attributes?.hp?.value ?? 1) <= 0) return false;
    if (isIncapacitated(actor) || MidiQOL.hasUsedReaction?.(actor)) return false;
    if (!actor.items.some((i) => isCounterspell(i))) return false; // a feature's Counterspell is on the sheet too
    if (feetApart(t, caster) > RANGE || !seesCaster(t, caster)) return false;
    seen.add(actor.uuid);
    return true;
  });
}

// ================================================================== Asking, on the screen of whoever plays it
async function offerHere({ tokenUuid, casterUuid, spell, ways, noSlots }) {
  const token = await fromUuid(tokenUuid), caster = await fromUuid(casterUuid);
  if (!token?.actor || !caster) return null;
  const known = game.user.isGM ? `<strong>${esc(spell)}</strong>` : "a spell";
  const pick = await askChoiceHere(`Counterspell: ${token.name}`,
    `<p><strong>${esc(caster.name)}</strong> is casting ${known}, and ${esc(token.name)} sees it within ${RANGE} ft. Use your Reaction to cast Counterspell? On a failed Constitution save the spell has no effect.</p>`,
    [...ways.map((w, i) => ({ action: `w${i}`, label: w.label })), { action: "no", label: "No", default: true }], SECONDS);
  const way = ways[Number(/^w(\d+)$/.exec(pick ?? "")?.[1] ?? -1)];
  const activity = way ? await fromUuid(way.uuid) : null;
  if (!activity) return null;
  const usage = { midiOptions: { targetUuids: [casterUuid], ignoreUserTargets: true, workflowOptions: { targetConfirmation: "none", cgaCounters: noSlots } } };
  if (way.slot) usage.spell = { slot: way.slot };
  const wf = await MidiQOL.completeActivityUse(activity, usage, { configure: false }, {});
  // A feature hands over to the spell it casts: that use's result is kept below, by its target.
  const failed = results.get(casterUuid) ?? (wf?.failedSaves ? Array.from(wf.failedSaves).some((t) => docOf(t)?.uuid === casterUuid) : false);
  results.delete(casterUuid);
  return { failed };
}
const results = new Map();
Hooks.on("midi-qol.RollComplete", (wf) => {
  if (!isCounterspell(wf?.item) || wf.aborted) return;
  for (const t of wf.targets ?? []) results.set(docOf(t).uuid, Array.from(wf.failedSaves ?? []).includes(t));
});
Hooks.once("socketlib.ready", () => cgaSocketOf()?.register("cgaCounterspell", offerHere));

/** Ask everyone who could counter this casting. Resolves { token, caster } when someone's Counterspell worked, or null. */
async function countered(activity, usage) {
  const item = activity.item, actor = item.actor;
  const own = docOf(usage?.workflow?.token);
  const caster = own?.parent ? own : actor.getActiveTokens?.(false, true).find((t) => t.parent === canvas.scene);
  if (!caster?.parent || caster.hidden) return null;
  const asked = witnesses(caster);
  if (!asked.length) return null;
  const spendsSlot = !!activity.requiresSpellSlot && usage?.consume !== false && usage?.consume?.spellSlot !== false;
  // The one whose spell this casting is countering is spending a slot of its own this turn.
  const counters = usage?.midiOptions?.workflowOptions?.cgaCounters ?? null;
  for (const token of asked) {
    const ways = await waysOf(token.actor, counters === token.actor.uuid);
    const user = ways.length ? responsibleUser(token.actor) : null;
    if (!user) continue;
    const payload = { tokenUuid: token.uuid, casterUuid: caster.uuid, spell: item.name, ways, noSlots: spendsSlot ? actor.uuid : null };
    let res = null;
    try { res = user.isSelf ? await offerHere(payload) : await cgaSocketOf()?.executeAsUser("cgaCounterspell", user.id, payload); }
    catch (err) { console.warn(`${MODULE_ID} | Counterspell on ${user.name}'s client failed`, err); }
    if (res?.failed) return { token, caster };
  }
  return null;
}

// ================================================================== The casting waits for the answer
// dnd5e's consume() is the moment between "the caster has decided" and "it's spent and happens". Returning false there
// ends the use quietly, as a cancelled cast dialog does.
const checked = new WeakSet();
async function consumeOrCountered(activity, wrapped, usage, message) {
  if (checked.has(usage) || !isCasting(activity, usage)) return wrapped(usage, message);
  checked.add(usage);
  let by = null;
  try {
    // A casting that can't be paid for isn't one.
    if (Array.isArray(await activity._prepareUsageUpdates({ ...usage }, { returnErrors: true }))) return wrapped(usage, message);
    by = await countered(activity, usage);
  } catch (err) { console.warn(`${MODULE_ID} | Counterspell check failed`, err); }
  if (!by) return wrapped(usage, message);
  const actor = activity.actor, slot = !!activity.requiresSpellSlot && usage.consume !== false && usage.consume?.spellSlot !== false;
  // Its slot is kept. Charges, uses and points are spent, and a Material component isn't used up by a spell that never was.
  if (usage.consume !== false) {
    usage.consume = { ...(typeof usage.consume === "object" ? usage.consume : { resources: true, action: true }), spellSlot: false };
    const targets = activity.consumption?.targets ?? [];
    if (usage.consume.resources === true) usage.consume.resources = targets.map((t, i) => (t.type === "material" ? -1 : i)).filter((i) => i >= 0);
    await wrapped(usage, message);
  }
  const wf = usage.workflow, opts = usage.midiOptions?.workflowOptions ?? {};
  if (wf?.itemUsesReaction || opts.castUsesReaction) await MidiQOL.setReactionUsed?.(actor);
  if (wf?.itemUsesBonusAction || opts.castUsesBonusAction) await MidiQOL.setBonusActionUsed?.(actor);
  ChatMessage.create({ speaker: ChatMessage.getSpeaker({ token: by.token }),
    content: `<p><strong>Counterspell:</strong> ${esc(by.caster.name)}'s spell dissipates with no effect. What it took to cast is wasted${slot ? ", but the spell slot isn't spent" : ""}.</p>` });
  return false;
}
Hooks.once("ready", () => {
  if (!globalThis.libWrapper) return console.warn(`${MODULE_ID} | libWrapper missing: Counterspell isn't offered`);
  for (const [type, config] of Object.entries(CONFIG.DND5E.activityTypes)) {
    if (!config.documentClass?.prototype?.consume) continue;
    try {
      libWrapper.register(MODULE_ID, `CONFIG.DND5E.activityTypes.${type}.documentClass.prototype.consume`, function (wrapped, usage, message) {
        return consumeOrCountered(this, wrapped, usage, message);
      }, "MIXED");
    } catch (err) { console.warn(`${MODULE_ID} | Counterspell can't watch ${type} activities`, err); }
  }
});
