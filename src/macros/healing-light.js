// Healing Light (Celestial Patron 3, 2024). midi-qol onUse [preItemRoll] + [postActiveEffects] on the item.
// Pool of d6s = 1 + Warlock level (Long Rest) kept in the item's uses. Bonus Action: heal yourself or one creature you
// can see within 60 ft, expending up to max(1, CHA mod) dice from the pool.
//  - preItemRoll: puts the pool's max back to 1 + Warlock level if it was changed, then asks how many dice to expend
//    (1 .. min(CHA mod, dice left)). Cancelling, or an empty pool, stops the activity (no Bonus Action spent).
//  - postActiveEffects: rolls that many d6, heals the target (yourself when nothing is targeted), spends the dice.
const pass = args[0]?.macroPass;
const feat = actor?.items.get(macroItem?.id) ?? macroItem;
if (!feat || !actor || workflow?.activity?.item?.id !== feat.id) return;
const esc = (s) => (foundry.utils.escapeHTML ? foundry.utils.escapeHTML(String(s ?? "")) : String(s ?? ""));
const POOL = "1 + @classes.warlock.levels";

if (pass === "preItemRoll") {
  if (String(feat._source?.system?.uses?.max ?? "").replace(/\s/g, "") !== POOL.replace(/\s/g, "")) {
    await feat.update({ "system.uses.max": POOL, "system.uses.recovery": [{ period: "lr", type: "recoverAll" }] }).catch(() => {});
  }
  const left = Number(feat.system.uses?.value ?? 0);
  if (left <= 0) { ui.notifications.warn(`${feat.name}: no dice left in the pool (it refills on a Long Rest).`); return false; }
  const most = Math.min(Math.max(1, Number(actor.system.abilities?.cha?.mod ?? 0)), left);
  const buttons = Array.from({ length: most }, (_, i) => ({ action: String(i + 1), label: `${i + 1}d6`, default: i === most - 1 }));
  const pick = await foundry.applications.api.DialogV2.wait({ window: { title: feat.name },
    content: `<p>Expend how many dice from your pool (<strong>${left}</strong> d6 left, up to <strong>${most}</strong> at once)?</p>`,
    buttons: [...buttons, { action: "cancel", label: "Cancel" }], rejectClose: false }).catch(() => null);
  const n = Number(pick);
  if (!n) return false;
  workflow.cgaHealingLight = n;
  return true;
}

if (pass === "postActiveEffects") {
  const n = Number(workflow.cgaHealingLight ?? 0);
  if (!n) return;
  workflow.cgaHealingLight = 0; // once per use
  const targets = (workflow.targets?.tokens ?? Array.from(workflow.targets ?? [])).map((t) => t?.object ?? t).filter((t) => t?.actor);
  const t = targets[0] ?? token ?? MidiQOL.tokenForActor?.(actor);
  if (!t) return ui.notifications.warn(`${feat.name}: no creature to heal.`);
  const r = await new Roll(`${n}d6`).evaluate();
  await r.toMessage({ speaker: ChatMessage.getSpeaker({ actor }), flavor: `${feat.name}: ${esc(t.name)} regains Hit Points (${n}d6)` });
  await MidiQOL.applyTokenDamage([{ value: r.total, type: "healing" }], r.total, new Set([t]), feat, new Set(), {});
  const spent = Number(feat.system.uses?.spent ?? 0) + n;
  await feat.update({ "system.uses.spent": spent }).catch(() => {});
}
