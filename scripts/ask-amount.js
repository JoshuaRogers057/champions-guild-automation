// Champions Guild Automation - "how many?" for features and items that let you choose how much to spend.
// midi-qol skips dnd5e's usage dialog when it consumes resources on its own, so those always spent the least: 1 point of
// Lay On Hands, 1 die of Warrior of the Gods, 1 charge of a Wand of Fireballs, the lowest spell slot. This asks first:
//  - uses, points, dice or charges: how many;
//  - a spell slot: which one;
//  - anything else you can scale (a wand that casts a spell, a summon): dnd5e's own dialog.
// It works for any item, so nothing needs Mass Apply. A use that already names an amount (config.scaling) isn't asked.
import { MODULE_ID, askChoiceHere } from "./main.js";

const DialogV2 = foundry.applications.api.DialogV2;
const esc = (s) => foundry.utils.escapeHTML(String(s ?? ""));
const number = (formula, data) => { const n = Number(dnd5e.utils.simplifyBonus(String(formula ?? ""), data)); return Number.isFinite(n) ? n : 0; };
const list = (targets) => Array.from(targets ?? []);
const missingHP = (actor) => { const hp = actor?.system?.attributes?.hp; return hp ? Math.max(0, Number(hp.effectiveMax ?? hp.max ?? 0) - Number(hp.value ?? 0)) : 0; };

/** The most this activity can be scaled to, by its own limit and what the item has left. */
function mostOf(activity, target) {
  const limit = activity.consumption.scaling.max;
  const most = limit ? number(limit, activity.getRollData({ deterministic: true })) : Infinity;
  if (target?.type !== "itemUses" || target.target) return most;
  const each = Math.max(1, number(target.value, activity.getRollData({ deterministic: true })));
  return Math.min(most, Math.floor(Number(activity.item.system.uses?.value ?? 0) / each));
}

const WORDS = {
  "lay-on-hands": { title: "Lay On Hands", ask: "How many points do you spend?", unit: "points" },
  "warrior-of-the-gods": { title: "Warrior of the Gods", ask: "How many d12s do you roll?", unit: "dice" }
};
// Resolves the number picked, or null.
async function askNumber(activity, most) {
  const item = activity.item, words = WORDS[item.system.identifier] ?? { title: item.name, ask: "How many do you spend?", unit: "left" };
  let start = 1, top = most, about = "";
  if (activity.type === "heal") {
    const picked = activity.target?.affects?.type === "self" ? activity.actor : (Array.from(game.user.targets)[0]?.actor ?? null);
    if (picked) {
      const missing = missingHP(picked);
      about = `<p>${esc(picked.name)} is missing ${missing} Hit Points.</p>`;
      // Points past the Hit Points it's missing would be wasted.
      if (item.system.identifier === "lay-on-hands" && missing > 0) start = top = Math.min(missing, most);
    }
  }
  const n = await DialogV2.prompt({
    window: { title: `${words.title}: ${activity.actor.name}` }, rejectClose: false,
    content: `<p>${words.ask} You have ${Number.isFinite(most) ? most : "enough"} ${words.unit === "left" ? "available" : words.unit}.</p>${about}
      <div class="form-group"><label>Amount</label><div class="form-fields"><input type="number" name="amount" value="${start}" min="1" ${Number.isFinite(top) ? `max="${top}"` : ""} step="1" autofocus></div></div>`,
    ok: { label: "Use", callback: (event, button) => Number(button.form.elements.amount.value) }
  });
  return Number.isFinite(n) && n >= 1 ? Math.min(Math.floor(n), top) : null;
}

// The slots of at least `base` level that aren't spent. Resolves the slot's level, or null.
async function askSlot(activity, base, most) {
  const slots = Object.entries(activity.actor.system.spells ?? {}).filter(([key, s]) => /^spell\d$/.test(key) && Number(s.value) > 0)
    .map(([key, s]) => ({ level: Number(key.slice(5)), left: Number(s.value) })).filter((s) => s.level >= base && s.level < base + most).sort((a, b) => a.level - b.level);
  if (!slots.length) { ui.notifications.warn(`${activity.actor.name} has no spell slot to spend on ${activity.item.name}.`); return null; }
  const pick = await askChoiceHere(`${activity.item.name}: ${activity.actor.name}`, `<p>${esc(activity.name)}: which spell slot do you expend?</p>`,
    [...slots.map((s, i) => ({ action: String(s.level), default: i === 0, label: `Level ${s.level} (${s.left} left)` })), { action: "none", label: "Cancel" }], 60);
  return Number(pick) || null;
}

// Runs in place of dnd5e's usage dialog, so the use carries on with the amount (closing it cancels the use).
const asker = (ask) => ({ create: async (activity, config) => {
  const scaling = await ask(activity);
  if (scaling === null) throw new Error("cancelled");
  config.scaling = scaling;
} });

Hooks.on("dnd5e.preUseActivity", (activity, config, dialog) => {
  try {
    if (!activity?.actor || !dialog || config.scaling === false || Number(config.scaling) > 0) return;
    // An item casting a spell for a choice of charges (Wand of Magic Missiles, Staff of Healing).
    const linked = config.cause?.activity ? activity.getLinkedActivity(config.cause.activity) : null;
    if (linked) {
      if (linked.consumption?.scaling?.allowed && mostOf(linked, list(linked.consumption.targets)[0]) > 1) dialog.configure = true;
      return;
    }
    if (activity.item.type === "spell" || !activity.consumption?.scaling?.allowed) return;
    const targets = list(activity.consumption.targets), rollData = activity.getRollData({ deterministic: true });
    const slot = targets.find((t) => t.type === "spellSlots" && t.scaling?.mode === "level" && number(t.value, rollData) > 0);
    const uses = targets.find((t) => t.type === "itemUses" && t.scaling?.mode === "amount" && number(t.value, rollData) > 0);
    const most = mostOf(activity, uses);
    if (!slot && most <= 1) return;
    dialog.configure = true;
    if (["summon", "enchant"].includes(activity.type)) return;
    if (slot) {
      const base = Math.max(1, Number(slot.target) || 1);
      dialog.applicationClass = asker(async (a) => { const level = await askSlot(a, base, most); return level === null ? null : level - base; });
    } else if (uses) dialog.applicationClass = asker(async (a) => { const n = await askNumber(a, most); return n === null ? null : n - 1; });
  } catch (err) { console.warn(`${MODULE_ID} | amount question failed`, err); }
});
