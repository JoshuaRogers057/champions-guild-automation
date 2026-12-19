// Champions Guild Automation - "add a die to a failed ability check" features, as a button on the check's chat card.
//  - Tactical Mind (Fighter 2): after any ability check (skill, tool or plain ability; not Initiative), "Add Tactical
//    Mind (+1d10)". The Second Wind use is spent only if the check then succeeds.
//  - Psi-Bolstered Knack (Soulknife 3): after a check with a skill or tool you're proficient in, add one of the
//    Soulknife's Psionic Energy Dice. The die is spent only if the check then succeeds.
// midi-qol's "optional bonus on a failed check" (what these used before) only shows up when the roll has a DC, and it
// spends the resource whether or not the check then succeeds. Most checks are rolled from the sheet without a DC, so:
//  - the button shows on the check's card for the actor's owners and the GM, for 30 minutes after the roll, once each;
//  - clicking rolls the die and posts the new total. When the roll had a DC (a requested check), the module knows
//    whether it now succeeds and spends the use only then. Otherwise the GM gets a short whispered card: "Did Tactical
//    Mind change it from a failure into a success?", then "Was: 9 (d20 + 2)" and "Now: 15 (+6 from Tactical Mind)".
//    The card is made on the GM's client, so only GMs see it (the author of a whisper always does).
//    Yes spends the use, No spends nothing (gmConfirmSpend,
//    reusable for any "spent only if it worked" feature).
import { MODULE_ID, automated, cgaSocketOf } from "./main.js";
import { classLevel, featItem, psionicItem, psionicDie } from "./class-rules.js";

const WINDOW_MS = 30 * 60 * 1000;
const esc = (s) => foundry.utils.escapeHTML(String(s ?? ""));
const usesLeft = (item) => Number(item?.system?.uses?.value ?? 0);

async function spendUse(item, n = 1) {
  if (!item) return;
  const max = Number(item.system.uses?.max);
  const spent = Number(item.system.uses?.spent ?? 0) + n;
  const value = Number.isFinite(max) && max > 0 ? Math.min(max, spent) : spent;
  try { await item.update({ "system.uses.spent": value }); }
  catch (err) { await MidiQOL.socket().executeAsGM("updateItems", { actorUuid: item.actor.uuid, updates: [{ _id: item.id, "system.uses.spent": value }] }).catch(() => {}); }
}

// Proficient (not just Jack of All Trades) in the check's skill or tool.
function proficientIn(actor, sys) {
  const entries = [sys.skill && actor.system.skills?.[sys.skill], sys.tool && actor.system.tools?.[sys.tool]].filter(Boolean);
  return entries.some((e) => Number(e.prof?.multiplier ?? e.value ?? 0) >= 1);
}

const BOOSTS = {
  tactical: {
    label: "Tactical Mind", cost: "a Second Wind use",
    pool: (actor) => (classLevel(actor, "fighter") >= 2 && featItem(actor, "tactical-mind") ? featItem(actor, "second-wind") : null),
    formula: () => "1d10",
    fits: () => true
  },
  knack: {
    label: "Psi-Bolstered Knack", cost: "a Psionic Energy Die",
    pool: (actor) => psionicItem(actor, "soulknife"),
    formula: (actor) => `1d${psionicDie(actor, "rogue")}`,
    fits: (actor, sys) => proficientIn(actor, sys)
  }
};

// An ability check's chat card (dnd5e: type "check"; Initiative is a check too, but not an ability check for these).
function checkOf(message) {
  if (message?.type !== "check" || message.system?.type === "initiative") return null;
  const roll = message.rolls?.[0];
  if (!roll || !Number.isFinite(Number(roll.total))) return null;
  const actor = ChatMessage.getSpeakerActor(message.speaker);
  if (!actor || !automated(actor)) return null;
  const sys = { ability: message.system?.ability, skill: message.system?.skill, tool: message.system?.tool };
  const t = roll.options?.target;
  const dc = t === undefined || t === null || t === "" ? null : Number(t);
  return { actor, roll, sys, dc: Number.isFinite(dc) ? dc : null };
}

function checkName(message, sys) {
  if (sys.skill && CONFIG.DND5E.skills[sys.skill]) return `${CONFIG.DND5E.skills[sys.skill].label} check`;
  const flavor = String(message.flavor ?? "").replace(/<[^>]*>/g, "").trim();
  if (sys.tool && flavor) return flavor;
  return `${CONFIG.DND5E.abilities[sys.ability]?.label ?? "ability"} check`;
}

const boostUsed = (message, key) => game.messages.some((m) => m.flags?.[MODULE_ID]?.boost?.of === message.id && m.flags[MODULE_ID].boost.key === key);

async function useBoost(message, key) {
  const check = checkOf(message);
  const b = BOOSTS[key];
  if (!check || !b || boostUsed(message, key)) return;
  const { actor, roll, dc, sys } = check;
  const pool = b.pool(actor);
  if (usesLeft(pool) <= 0) return ui.notifications.warn(`${b.label}: ${actor.name} has no ${b.cost.replace(/^an? /, "")} left.`);
  const formula = b.formula(actor);
  const r = await new Roll(formula).evaluate();
  game.dice3d?.showForRoll?.(r, game.user, true, message.whisper?.length ? message.whisper : null, message.blind);
  const total = Number(roll.total) + r.total;
  const name = checkName(message, sys);
  let outcome;
  if (dc !== null && total >= dc) {
    await spendUse(pool);
    outcome = `The check now <strong>succeeds</strong>: ${b.cost} is spent (${usesLeft(pool)} left).`;
  } else if (dc !== null) outcome = "The check still fails: nothing is spent.";
  else outcome = `${b.cost[0].toUpperCase()}${b.cost.slice(1)} is spent only if this turned a failure into a success: the GM has been asked.`;
  await ChatMessage.create({ speaker: message.speaker, whisper: message.whisper ?? [], blind: !!message.blind,
    content: `<p><strong>${b.label}:</strong> ${esc(actor.name)} adds ${formula} (<strong>${r.total}</strong>) to the ${esc(name)}: new total <strong>${total}</strong>.</p><p>${outcome}</p>`,
    flags: { [MODULE_ID]: { boost: { of: message.id, key } } } });
  if (dc === null) {
    const was = String(roll.formula ?? "").replace(/\b1d20\b/g, "d20").replace(/\s*\+\s*-\s*/g, " - ").trim();
    await gmConfirmSpend(pool, { title: b.label, cost: b.cost, short: true,
      question: `Did ${b.label} change it from a failure into a success?`,
      lines: [`Was: ${Number(roll.total)}${was ? ` (${esc(was)})` : ""}`, `Now: ${total} (+${r.total} from ${b.label})`] });
  }
}

/**
 * Ask the GM (whispered chat card with Yes/No buttons) whether a "spent only if it worked" feature worked.
 * Yes spends `n` uses of `item`, No spends nothing. The card shows the answer afterwards.
 * @param {Item} item                     The item whose uses are spent.
 * @param {object} opts
 * @param {string} opts.title             Feature name, shown in bold.
 * @param {string} opts.question          The question (HTML; escape names yourself).
 * @param {string} [opts.cost]            What a Yes spends, e.g. "a Second Wind use".
 * @param {number} [opts.n=1]             Uses spent on Yes.
 * @param {boolean} [opts.short]          The question alone in bold (no "Title:" in front).
 * @param {string[]} [opts.lines]         Lines under the question (HTML), e.g. "Was: 9 (d20 + 2)".
 */
export async function gmConfirmSpend(item, opts = {}) {
  if (!item) return null;
  if (game.user.isGM) return gmConfirmHere(item.uuid, opts);
  const socket = cgaSocketOf();
  if (!socket || !game.users.activeGM) { ui.notifications.warn("Champions Guild Automation: no GM is online to confirm this."); return null; }
  return socket.executeAsGM("cgaGmConfirm", item.uuid, opts);
}
Hooks.once("socketlib.ready", () => cgaSocketOf()?.register("cgaGmConfirm", gmConfirmHere));
async function gmConfirmHere(itemUuid, { title, question, cost = "a use", n = 1, short = false, lines = [] } = {}) {
  const item = await fromUuid(itemUuid);
  const gms = game.users.filter((u) => u.isGM).map((u) => u.id);
  if (!item || !gms.length) return null;
  const head = (short ? `<p><strong>${question}</strong></p>` : `<p><strong>${esc(title)}:</strong> ${question}</p>`)
    + (lines.length ? `<p>${lines.join("<br>")}</p>` : "");
  return ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor: item.actor }), whisper: gms,
    content: `${head}<div class="cga-gm-confirm" style="display:flex;gap:4px"><button type="button" data-cga-confirm="yes"><i class="fa-solid fa-check"></i> Yes (spend ${esc(cost)})</button><button type="button" data-cga-confirm="no"><i class="fa-solid fa-xmark"></i> No</button></div>`,
    flags: { [MODULE_ID]: { gmConfirm: { itemUuid: item.uuid, n, cost, head, state: "open" } } } }).then((m) => m?.id ?? null);
}

function wireConfirm(message, html) {
  const cfg = message.flags[MODULE_ID].gmConfirm;
  const box = html.querySelector(".cga-gm-confirm");
  if (!box) return;
  if (cfg.state !== "open") return box.remove();
  if (!game.user.isGM) { box.innerHTML = "<p><em>Waiting for the GM.</em></p>"; return; }
  for (const btn of box.querySelectorAll("button[data-cga-confirm]")) {
    btn.addEventListener("click", async (ev) => {
      ev.preventDefault(); ev.stopPropagation();
      if (message.flags[MODULE_ID].gmConfirm.state !== "open") return;
      box.querySelectorAll("button").forEach((b) => { b.disabled = true; });
      const yes = btn.dataset.cgaConfirm === "yes";
      const item = yes ? await fromUuid(cfg.itemUuid) : null;
      if (item) await spendUse(item, cfg.n);
      const answer = yes ? `GM: <strong>Yes</strong>, ${esc(cfg.cost)} is spent${item ? ` (${usesLeft(item)} left)` : " (the item is gone)"}.` : "GM: <strong>No</strong>, nothing is spent.";
      await message.update({ content: `${cfg.head}<p>${answer}</p>`, [`flags.${MODULE_ID}.gmConfirm.state`]: yes ? "yes" : "no" });
    });
  }
}

// dnd5e.renderChatMessage: after dnd5e rebuilds a check card's content (renderChatMessageHTML fires before that, and
// anything added there is lost).
Hooks.on("dnd5e.renderChatMessage", (message, html) => {
  try {
    if (message.flags?.[MODULE_ID]?.gmConfirm) return wireConfirm(message, html);
    const check = checkOf(message);
    if (!check?.actor.isOwner) return;
    if (message.timestamp && Date.now() - message.timestamp > WINDOW_MS) return;
    if (check.dc !== null && check.roll.total >= check.dc) return; // it already succeeded
    const offers = Object.entries(BOOSTS).filter(([key, b]) => {
      const pool = b.pool(check.actor);
      return usesLeft(pool) > 0 && b.fits(check.actor, check.sys) && !boostUsed(message, key);
    });
    if (!offers.length) return;
    const bar = document.createElement("div");
    bar.className = "cga-check-boosts";
    bar.style.cssText = "display:flex;flex-wrap:wrap;gap:4px;margin-top:4px";
    for (const [key, b] of offers) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.dataset.cgaBoost = key;
      btn.innerHTML = `<i class="fa-solid fa-dice-d20"></i> Add ${b.label} (+${b.formula(check.actor)})`;
      btn.title = `If the check failed: roll and add it. ${b.cost[0].toUpperCase()}${b.cost.slice(1)} is spent only if the check then succeeds.`;
      btn.addEventListener("click", async (ev) => {
        ev.preventDefault(); ev.stopPropagation();
        btn.disabled = true;
        try { await useBoost(message, key); }
        catch (err) { btn.disabled = false; console.warn(`${MODULE_ID} | ${b.label} failed`, err); }
      });
      bar.append(btn);
    }
    (html.querySelector(".message-content") ?? html).append(bar);
  } catch (err) { console.warn(`${MODULE_ID} | check boost buttons failed`, err); }
});

// A boost was used: redraw the check's card everywhere so its button goes away.
Hooks.on("createChatMessage", (m) => {
  const of = m.flags?.[MODULE_ID]?.boost?.of;
  const orig = of && game.messages.get(of);
  if (orig) ui.chat?.updateMessage?.(orig);
});

Hooks.once("ready", () => {
  const mod = game.modules.get(MODULE_ID);
  if (mod) mod.api = Object.assign(mod.api ?? {}, { gmConfirmSpend });
});
