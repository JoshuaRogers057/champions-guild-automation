// Arcane Vigor (2024): Bonus Action, self. Roll one or two of your unexpended Hit Point Dice (one more per slot level
// above 2) and regain Hit Points equal to the roll's total plus your spellcasting ability modifier (added once, no
// Constitution); those dice are expended.
//  - [preItemRoll]: with no unexpended Hit Point Dice the spell stops here, before its slot is spent.
//  - [postActiveEffects]: asks how many dice (and which sizes, for a multiclass character), rolls them here (not through
//    dnd5e's Hit Die roll, which adds Constitution per die), heals and marks the dice spent.
// Periapt of Wound Closure (attuned): the dice's total is doubled, then the modifier is added.
const pass = args[0]?.macroPass;
const wf = args[0]?.workflow ?? workflow;
const caster = wf?.actor;
const spell = wf?.item;
if (!caster || !spell) return;
const classes = (caster.itemTypes?.class ?? []).filter((c) => Number(c.system.hd?.value ?? 0) > 0);
const unspent = classes.reduce((s, c) => s + Number(c.system.hd.value), 0);
if (pass === "preItemRoll") {
  if (unspent > 0) return;
  ui.notifications.warn(`${spell.name}: ${caster.name} has no unexpended Hit Point Dice, so the spell isn't cast.`);
  return false;
}
if (pass !== "postActiveEffects") return;
if (!unspent) return void ui.notifications.warn(`${spell.name}: ${caster.name} has no unexpended Hit Point Dice.`);

const level = Number(wf.castData?.castLevel ?? wf.spellLevel ?? spell.system.level) || 2;
const limit = Math.min(Math.max(2, level), unspent);
const faces = (d) => Number(String(d).replace(/\D/g, "")) || 0;
// Unspent dice by size, largest first: [{ den: "d10", n: 2 }, ...]
const sizes = [];
for (const c of classes) {
  const den = String(c.system.hd.denomination);
  const s = sizes.find((x) => x.den === den);
  if (s) s.n += Number(c.system.hd.value); else sizes.push({ den, n: Number(c.system.hd.value) });
}
sizes.sort((x, y) => faces(y.den) - faces(x.den));
// Default: as many dice as allowed, largest first.
const pick = {};
let left = limit;
for (const s of sizes) { pick[s.den] = Math.min(s.n, left); left -= pick[s.den]; }

const ability = [...(spell.system.availableAbilities ?? [])][0] ?? caster.system.attributes?.spellcasting ?? "int";
const mod = Number(caster.system.abilities?.[ability]?.mod ?? 0);
const periapt = caster.items.find((i) => i.system?.identifier === "periapt-of-wound-closure"
  && (i.system.attunement !== "required" || i.system.attuned) && i.system.equipped !== false);

const title = `${spell.name}: Hit Point Dice`;
const head = `<p>Roll up to <strong>${limit}</strong> of your unexpended Hit Point Dice. You regain the total + your ${CONFIG.DND5E.abilities[ability]?.label ?? ability} modifier (${mod >= 0 ? "+" : ""}${mod})${periapt ? `; your ${periapt.name} doubles the dice` : ""}.</p>`;
let chosen = null;
for (let attempt = 0; attempt < 3 && !chosen; attempt++) {
  const fields = sizes.length === 1
    ? `<div class="form-group"><label>${sizes[0].den} dice (${sizes[0].n} unspent)</label><div class="form-fields"><select name="${sizes[0].den}">${
      Array.from({ length: limit }, (_, i) => i + 1).map((n) => `<option value="${n}" ${n === pick[sizes[0].den] ? "selected" : ""}>${n}</option>`).join("")}</select></div></div>`
    : sizes.map((s) => `<div class="form-group"><label>${s.den} dice (${s.n} unspent)</label><div class="form-fields"><input type="number" name="${s.den}" min="0" max="${Math.min(s.n, limit)}" step="1" value="${pick[s.den]}"></div></div>`).join("")
      + `<p class="hint">Total: 1 to ${limit} dice.</p>`;
  const res = await foundry.applications.api.DialogV2.wait({
    window: { title }, content: `${head}<fieldset>${fields}</fieldset>`, rejectClose: false,
    buttons: [{ action: "roll", label: "Roll", default: true, callback: (event, button) => new foundry.applications.ux.FormDataExtended(button.form).object }]
  }).catch(() => null);
  if (!res || typeof res !== "object") { chosen = { ...pick }; break; } // closed: the slot is spent, so roll the default
  const want = {};
  let total = 0, bad = false;
  for (const s of sizes) {
    const n = Math.floor(Number(res[s.den] ?? 0)) || 0;
    if (n < 0 || n > s.n) bad = true;
    want[s.den] = Math.max(0, Math.min(n, s.n));
    total += want[s.den];
  }
  if (bad || total < 1 || total > limit) { ui.notifications.warn(`${spell.name}: choose 1 to ${limit} dice you have unspent.`); continue; }
  chosen = want;
}
chosen ??= { ...pick };

const parts = sizes.filter((s) => chosen[s.den] > 0).map((s) => `${chosen[s.den]}${s.den}`);
if (!parts.length) return;
const dice = parts.join(" + ");
const formula = `${periapt ? `2 * (${dice})` : dice} ${mod >= 0 ? "+" : "-"} ${Math.abs(mod)}`;
const roll = await new Roll(formula).evaluate();
const healed = Math.max(0, roll.total);
await roll.toMessage({ speaker: ChatMessage.getSpeaker({ actor: caster }),
  flavor: `${spell.name}: ${caster.name} spends ${dice} Hit Point Dice${periapt ? ` (doubled by ${periapt.name})` : ""} and regains ${healed} Hit Points` });
try { await caster.applyDamage([{ value: healed, type: "healing" }]); }
catch (err) {
  const hp = caster.system.attributes.hp;
  await caster.update({ "system.attributes.hp.value": Math.min(Number(hp.effectiveMax ?? hp.max), Number(hp.value) + healed) });
}
// Expend the dice: each size from the classes that have it.
for (const s of sizes) {
  let n = chosen[s.den] ?? 0;
  for (const c of classes.filter((k) => String(k.system.hd.denomination) === s.den)) {
    if (n <= 0) break;
    const k = Math.min(n, Number(c.system.hd.value));
    await c.update({ "system.hd.spent": Number(c.system.hd.spent ?? 0) + k });
    n -= k;
  }
}
