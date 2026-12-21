// Champions Guild Automation - Pact of the Blade (2024 Warlock invocation).
//
//  - Using it asks what to bond with, before the Bonus Action is spent: a Simple or Martial Melee weapon conjured into
//    your hand, or a magic weapon you carry. Using it again ends the old bond first; a conjured weapon then disappears.
//  - The pact weapon: you're proficient with it, it's a Spellcasting Focus, and its own attack uses Charisma whenever
//    that's better than Strength or Dexterity (whatever your main spellcasting ability is).
//  - Each attack that deals damage asks for the damage type (its own, Necrotic, Psychic or Radiant), or always uses the
//    one picked in the dialog. Only the weapon's own damage changes, not a Flame Tongue's fire or Hex.
//  - The bond ends when you die. Being more than 5 ft from the weapon for a minute stays by hand ("End the bond").
//  - Eldritch Smite and Lifedrinker (class-features-p2.js) look for the pactBlade flag, or the system's own enchantment.
import { MODULE_ID } from "./main.js";

const BLADE = "pact-of-the-blade", STOCK_PROFILE = "QElum2XYhYUYQ5l2"; // the enchantment in dnd5e's own feature
const TYPES = ["necrotic", "psychic", "radiant"];
const esc = (s) => foundry.utils.escapeHTML(String(s ?? ""));
const flat = (s) => String(s ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");
const isBond = (e) => e?.type === "enchantment" && !e.disabled && (!!e.flags?.[MODULE_ID]?.pactBlade || e.flags?.dnd5e?.enchantmentProfile === STOCK_PROFILE);
const bondOn = (item) => (item?.type === "weapon" ? item.effects.find(isBond) ?? null : null);
const bonded = (actor) => actor.items.filter((i) => bondOn(i));
const isConjured = (item) => !!item?.flags?.[MODULE_ID]?.pactConjured;
const isMagic = (i) => !!i._source.system.properties?.includes?.("mgc") || Number(i._source.system.magicalBonus) > 0 || !!i._source.system.rarity;
const typeName = (t) => CONFIG.DND5E.damageTypes[t]?.label ?? t;
const damageOptions = (now) => [["ask", "Ask on each attack"], ["own", "The weapon's own type"], ...TYPES.map((t) => [t, typeName(t)])]
  .map(([v, l]) => `<option value="${v}"${v === now ? " selected" : ""}>${esc(l)}</option>`).join("");

// ================================================================== What to bond with
async function meleeWeapons() {
  const pack = game.packs.get(`${MODULE_ID}.cga-items`);
  const index = await pack.getIndex({ fields: ["system.identifier", "system.type.value", "system.type.baseItem"] });
  // The plain weapons only, not the magic ones built on them.
  return index.filter((i) => i.type === "weapon" && ["simpleM", "martialM"].includes(i.system.type?.value) && flat(i.system.identifier) === flat(i.system.type.baseItem))
    .sort((a, b) => a.name.localeCompare(b.name));
}
async function plan(feature) {
  const actor = feature.actor, now = bonded(actor), last = feature.flags?.[MODULE_ID]?.pactLast ?? {};
  const magic = actor.items.filter((i) => i.type === "weapon" && !isConjured(i) && isMagic(i) && !["natural", "improv"].includes(i.system.type?.value) && i.system.identifier !== "unarmed-strike");
  const opt = (v, l) => `<option value="${esc(v)}"${v === last.weapon ? " selected" : ""}>${esc(l)}</option>`;
  const names = now.map((i) => esc(i._source.name)).join(", ");
  const content = `${now.length ? `<p>Your pact weapon is <strong>${names}</strong>. A new bond ends that one${now.some(isConjured) ? ", and a conjured weapon disappears" : ""}.</p>` : ""}
    <div class="form-group"><label>Weapon</label><div class="form-fields"><select name="weapon">
      ${magic.length ? `<optgroup label="Bond with a magic weapon you carry">${magic.map((i) => opt(`item:${i.id}`, i._source.name)).join("")}</optgroup>` : ""}
      <optgroup label="Conjure a weapon">${(await meleeWeapons()).map((i) => opt(`new:${i._id}`, i.name)).join("")}</optgroup></select></div></div>
    <div class="form-group"><label>Damage type</label><div class="form-fields"><select name="damage">${damageOptions(last.damage ?? "ask")}</select></div></div>
    ${magic.length ? `<p class="hint">You can't bond with a magic weapon someone else is attuned to, or another Warlock is bonded with.</p>` : ""}`;
  const read = (what) => (event, button) => ({ what, ...new foundry.applications.ux.FormDataExtended(button.form).object });
  const res = await foundry.applications.api.DialogV2.wait({ window: { title: feature.name }, content, rejectClose: false, buttons: [
    { action: "bond", label: "Bond (Bonus Action)", default: true, callback: read("bond") },
    ...(now.length ? [{ action: "damage", label: "Only change the damage type", callback: read("damage") }, { action: "end", label: "End the bond", callback: read("end") }] : []),
    { action: "cancel", label: "Cancel" }] }).catch(() => null);
  return res?.what ? res : null;
}

// ================================================================== Making and ending the bond
async function endBonds(actor) {
  const gone = [], kept = [];
  for (const item of bonded(actor)) {
    if (isConjured(item)) { gone.push(item); continue; }
    kept.push(item._source.name);
    await item.deleteEmbeddedDocuments("ActiveEffect", item.effects.filter(isBond).map((e) => e.id));
  }
  // A conjured weapon whose enchantment was taken off by hand goes too.
  const ids = new Set([...gone, ...actor.items.filter(isConjured)].map((i) => i.id));
  if (ids.size) await actor.deleteEmbeddedDocuments("Item", [...ids]);
  return { gone: gone.map((i) => i._source.name), kept };
}
async function bond(feature, pick) {
  const actor = feature.actor, [kind, id] = String(pick.weapon).split(":");
  let data = null;
  if (kind === "new") {
    data = (await game.packs.get(`${MODULE_ID}.cga-items`).getDocument(id))?.toObject();
    if (!data) return void ui.notifications.error(`${feature.name}: that weapon isn't in the compendium any more.`);
  } else if (!actor.items.get(id)) return void ui.notifications.warn(`${feature.name}: that weapon is gone.`);
  await endBonds(actor);
  let weapon = actor.items.get(id);
  if (data) {
    delete data._id;
    foundry.utils.mergeObject(data, { "system.equipped": true, "system.quantity": 1, "system.price.value": 0, [`flags.${MODULE_ID}.pactConjured`]: true });
    [weapon] = await actor.createEmbeddedDocuments("Item", [data]);
  }
  const change = (key, value, type) => ({ key, value, type, priority: 20, phase: "initial" });
  await weapon.createEmbeddedDocuments("ActiveEffect", [{ name: "Pact Weapon", type: "enchantment", img: feature.img, transfer: true, origin: feature.uuid,
    description: `<p>${esc(actor.name)}'s pact weapon: attacks can use Charisma, and it can deal Necrotic, Psychic or Radiant damage.</p>`,
    system: { changes: [change("name", "{} (Pact Weapon)", "override"), change("system.proficient", 1, "override"), change("system.properties", "foc", "add"),
      ...TYPES.map((t) => change("system.damage.base.types", t, "add"))], magical: true },
    flags: { [MODULE_ID]: { pactBlade: { owner: actor.uuid, damage: pick.damage ?? "ask" } } } }]);
  await feature.update({ [`flags.${MODULE_ID}.pactLast`]: { weapon: pick.weapon, damage: pick.damage ?? "ask" } });
  await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor }), content: `<p>${esc(actor.name)} ${data ? "conjures" : "bonds with"} <strong>${esc(weapon._source.name)}</strong> as a pact weapon.</p>` });
}

const isFeature = (activity) => activity?.type === "enchant" && activity.item?.system?.identifier === BLADE;
let asking = false;
Hooks.on("midi-qol.preItemRoll", async ({ activity, config }) => {
  if (!isFeature(activity) || !config?.workflow) return;
  if (asking) return false;
  asking = true;
  try {
    const feature = activity.actor.items.get(activity.item.id) ?? activity.item, pick = await plan(feature);
    if (!pick) return false;
    if (pick.what === "bond") { config.workflow.cgaPactBlade = pick; return; }
    if (pick.what === "end") {
      const { gone, kept } = await endBonds(feature.actor);
      await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor: feature.actor }), content: `<p>${esc(feature.actor.name)}'s bond with ${esc([...gone, ...kept].join(", "))} ends${gone.length ? ", and the conjured weapon disappears" : ""}.</p>` });
    } else {
      for (const i of bonded(feature.actor)) await bondOn(i).update({ [`flags.${MODULE_ID}.pactBlade`]: { owner: feature.actor.uuid, damage: pick.damage } });
      await feature.update({ [`flags.${MODULE_ID}.pactLast.damage`]: pick.damage });
    }
    return false;
  } catch (err) { console.error(`${MODULE_ID} | Pact of the Blade failed`, err); return false; }
  finally { asking = false; }
});
Hooks.on("midi-qol.RollComplete", async (wf) => {
  const pick = wf?.cgaPactBlade;
  if (!pick || wf.aborted) return;
  delete wf.cgaPactBlade;
  try { await bond(wf.actor.items.get(wf.item.id) ?? wf.item, pick); }
  catch (err) { console.error(`${MODULE_ID} | Pact of the Blade failed`, err); ui.notifications.error("Pact of the Blade: the bond couldn't be made (see the console)."); }
});
// The weapon is already picked, so the card needs no box to drop one on.
Hooks.on("dnd5e.preCreateUsageMessage", (activity, message) => {
  if (!isFeature(activity)) return;
  delete message.data?.flags?.dnd5e?.use?.enchantmentProfile;
  delete message.data?.["flags.dnd5e.use.enchantmentProfile"];
});

// ================================================================== Using the pact weapon
// dnd5e uses the best of a weapon's available abilities, so Charisma joins them.
Hooks.once("setup", () => {
  libWrapper.register(MODULE_ID, "CONFIG.Item.dataModels.weapon.prototype.availableAbilities", function (wrapped, ...args) {
    const abilities = wrapped(...args);
    return bondOn(this.parent) ? new Set([...(abilities ?? []), "cha"]) : abilities;
  }, "WRAPPER");
});
const ownTypes = (item) => {
  const added = new Set(TYPES.filter((t) => !item._source.system.damage?.base?.types?.includes(t)));
  return [...(item.system.damage?.base?.types ?? [])].filter((t) => !added.has(t));
};
Hooks.on("midi-qol.preDamageRoll", async (wf, activity, config, dialog) => {
  const item = activity?.item, e = activity?.type === "attack" ? bondOn(item) : null;
  if (!e || !activity.damage?.includeBase || wf.cgaPactType) return;
  // Something else has settled the type (True Strike's Radiant).
  if (!TYPES.every((t) => item.system.damage?.base?.types?.has(t))) return;
  let type = e.flags?.[MODULE_ID]?.pactBlade?.damage ?? "ask";
  // Damage rolls that aren't fast-forwarded open a window that offers the types already.
  const windowed = dialog?.configure ?? !(config?.midiOptions?.fastForwardDamage ?? wf.workflowOptions?.fastForwardDamage ?? false);
  if (type === "ask" && windowed) return;
  if (type === "ask") {
    const own = ownTypes(item).map(typeName).join("/") || "Its own type";
    type = await foundry.applications.api.DialogV2.wait({ window: { title: item.name }, rejectClose: false, content: "<p>Which damage does your pact weapon deal?</p>",
      buttons: [{ action: "own", label: own, default: true }, ...TYPES.filter((t) => !ownTypes(item).includes(t)).map((t) => ({ action: t, label: typeName(t) }))] }).catch(() => null);
  }
  wf.cgaPactFast = !windowed;
  wf.cgaPactType = type && type !== "ask" ? type : "own";
});
Hooks.on("dnd5e.preRollDamageV2", (config, dialog) => {
  const type = config?.workflow?.cgaPactType, item = config?.subject?.item;
  if (!type || !bondOn(item)) return;
  const types = TYPES.includes(type) ? [type] : ownTypes(item);
  for (const roll of config.rolls ?? []) if (roll.base && types.length) roll.options = { ...(roll.options ?? {}), types, type: types[0] };
  // midi-qol opens the window for any weapon with several damage types, but the choice is made.
  if (config.workflow.cgaPactFast && dialog) dialog.configure = false;
});

// ================================================================== When it ends
Hooks.on("createActiveEffect", (effect) => {
  const actor = effect.parent;
  if (!game.users.activeGM?.isSelf || !(actor instanceof Actor) || !effect.statuses?.has("dead") || !actor.items.some((i) => bondOn(i) || isConjured(i))) return;
  endBonds(actor).catch((err) => console.warn(`${MODULE_ID} | Pact of the Blade's bond couldn't be ended`, err));
});
// Handed to someone else: the bond is the Warlock's, not theirs.
Hooks.on("createItem", (item, options, userId) => {
  const mine = userId === game.user.id && item.parent instanceof Actor ? item.effects?.filter((e) => e.flags?.[MODULE_ID]?.pactBlade && e.flags[MODULE_ID].pactBlade.owner !== item.parent.uuid) : [];
  if (mine?.length) item.deleteEmbeddedDocuments("ActiveEffect", mine.map((e) => e.id)).catch(() => {});
});
