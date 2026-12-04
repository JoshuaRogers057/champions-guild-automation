// True Strike (2024): you make one attack with the weapon used in the casting. It uses your spellcasting ability for
// the attack and damage rolls, its damage can be Radiant or the weapon's own type, and from character level 5 / 11 / 17
// it deals 1d6 / 2d6 / 3d6 extra Radiant damage. Runs after the Cast activity ([postActiveEffects]): asks which equipped
// weapon (and which damage type), puts a short-lived "True Strike" enchantment on that weapon, makes its attack at your
// targets, and takes the enchantment off again when that attack is done. Nothing stays on the weapon, so a second True
// Strike is just another cast.
if (args[0]?.macroPass !== "postActiveEffects") return;
const wf = args[0]?.workflow ?? workflow;
const caster = wf?.actor;
const spell = wf?.item;
if (!caster || !spell) return;
const esc = (s) => (foundry.utils.escapeHTML ? foundry.utils.escapeHTML(String(s ?? "")) : String(s ?? ""));
const FLAG = "champions-guild-automation";
const isUnarmed = (i) => i.system?.identifier === "unarmed-strike" || /unarmed strike/i.test(i.name ?? "");
const weapons = caster.items.filter((i) => i.type === "weapon" && i.system.equipped && !isUnarmed(i)
  && i.system.activities?.some((a) => a.type === "attack"));
if (!weapons.length) return ui.notifications.warn("True Strike: equip a weapon first (Unarmed Strikes can't be used).");

// Character level (an NPC's CR otherwise) sets the extra Radiant dice.
const level = Number(caster.system.details?.level ?? caster.system.details?.cr ?? 0);
const dice = level >= 17 ? 3 : level >= 11 ? 2 : level >= 5 ? 1 : 0;
const typeLabel = (w) => [...(w.system.damage?.base?.types ?? [])].map((t) => CONFIG.DND5E.damageTypes[t]?.label ?? t).join("/") || "normal";
const content = `<p>Attack with which weapon? It uses your spellcasting ability for the attack and damage rolls${dice ? `, plus ${dice}d6 Radiant` : ""}.</p>
  <div class="form-group"><label>Weapon</label><div class="form-fields"><select name="weapon">
  ${weapons.map((w, i) => `<option value="${w.id}"${i === 0 ? " selected" : ""}>${esc(w.name)} (${esc(typeLabel(w))})</option>`).join("")}
  </select></div></div>
  <div class="form-group"><label>Damage</label><div class="form-fields"><select name="type">
  <option value="radiant" selected>Radiant</option><option value="weapon">The weapon's own type</option>
  </select></div></div>`;
const pick = await foundry.applications.api.DialogV2.wait({
  window: { title: "True Strike" }, content, rejectClose: false,
  buttons: [{ action: "ok", label: "Attack", default: true, callback: (e, b) => new foundry.applications.ux.FormDataExtended(b.form).object },
    { action: "cancel", label: "Cancel" }]
}).catch(() => null);
if (!pick || typeof pick !== "object") return;
const weapon = caster.items.get(pick.weapon);
const attack = weapon?.system.activities.find((a) => a.type === "attack");
if (!attack) return;

const changes = [
  { key: "name", value: "{} (True Strike)", type: "override", priority: 50, phase: "initial" },
  { key: "activities[attack].attack.ability", value: "spellcasting", type: "override", priority: 50, phase: "initial" }
];
if (pick.type === "radiant") {
  changes.push({ key: "system.damage.base.types", value: "radiant", type: "override", priority: 50, phase: "initial" });
  changes.push({ key: "system.damage.versatile.types", value: "radiant", type: "override", priority: 50, phase: "initial" });
}
if (dice) changes.push({ key: "system.damage.base.bonus", value: `${dice}d6[radiant]`, type: "add", priority: 50, phase: "initial" });

// Only one True Strike at a time: clear any left over from an attack that never finished.
for (const w of caster.items.filter((i) => i.type === "weapon")) {
  const old = w.effects.filter((e) => e.flags?.[FLAG]?.trueStrike).map((e) => e.id);
  if (old.length) await w.deleteEmbeddedDocuments("ActiveEffect", old).catch(() => {});
}
// dnd5e applies an enchantment to its own item only when it is a transfer effect with an origin.
const [ench] = await weapon.createEmbeddedDocuments("ActiveEffect", [{
  name: "True Strike", type: "enchantment", img: spell.img, transfer: true, origin: spell.uuid,
  duration: { value: 1, units: "turns" }, system: { changes },
  flags: { [FLAG]: { trueStrike: true } }
}]);
const cleanUp = async () => { if (ench && weapon.effects.get(ench.id)) await ench.delete().catch(() => {}); };

const targets = Array.from(wf.targets ?? []).map((t) => t.document ?? t).filter((t) => t?.uuid && t.actor !== caster);
const userTargets = Array.from(game.user.targets).map((t) => t.document);
const aim = targets.length ? targets : userTargets;
setTimeout(async () => {
  try {
    const live = caster.items.get(weapon.id)?.system.activities.get(attack.id) ?? attack;
    await MidiQOL.completeActivityUse(live, {
      midiOptions: { targetUuids: aim.slice(0, 1).map((t) => t.uuid), workflowOptions: aim.length ? { targetConfirmation: "none" } : {} },
      consume: { spellSlot: false }, create: { measuredTemplate: false }
    }, {}, {});
  } catch (err) {
    console.warn("True Strike | attack failed", err);
  } finally {
    await cleanUp();
  }
}, 300);
