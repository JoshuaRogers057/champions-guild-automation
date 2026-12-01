// Champions Guild Automation - numbers on the character itself that no single item's effect can set.
//
//  - Hit Points and Constitution: a website character comes with its Hit Point maximum as a plain number, worked out from
//    its own Constitution, and dnd5e leaves such a number alone. Each point of Constitution modifier that an item (Amulet
//    of Health, Belt of Dwarvenkind, an Ioun Stone ...) adds or takes away is worth 1 HP per level, as on the website. It
//    follows the item being put on, taken off or attuned. A maximum typed in by hand is kept exactly as typed.
//  - Power of Shadow: Darkvision 120 ft and Blindsight 10 ft, whether or not Mass Apply has been run.
import { MODULE_ID } from "./main.js";

const CON_FLAG = "hpCon"; // the Constitution modifier already counted in the typed maximum
const BONUS_FLAG = "hpBonus"; // what items added when the current HP were last put right
const modOf = (value) => Math.floor((Number(value ?? 10) - 10) / 2);
const fromSite = (actor) => actor?.type === "character" && !!actor.flags?.[MODULE_ID]?.export && !actor.flags?.dnd5e?.isPolymorphed;
const typedMax = (actor) => actor._source.system?.attributes?.hp?.max ?? null;
const counted = (actor) => actor.flags[MODULE_ID][CON_FLAG] ?? modOf(actor._source.system.abilities?.con?.value);
const named = (item, ident) => item.type === "feat" && (item.system.identifier === ident || item.name.slugify({ strict: true }) === ident);

/** What items' changes to Constitution are worth in Hit Points right now. `system` is the actor's prepared data. */
export function conHitPoints(actor, system = actor.system) {
  if (!fromSite(actor) || typedMax(actor) === null) return 0;
  return (modOf(system.abilities?.con?.value) - counted(actor)) * (system.details?.level ?? 0);
}

Hooks.once("setup", () => {
  if (!globalThis.libWrapper) return console.warn(`${MODULE_ID} | libWrapper missing: Hit Points won't follow Constitution items`);
  libWrapper.register(MODULE_ID, "CONFIG.Actor.dataModels.character.prototype.prepareDerivedData", function (wrapped, ...args) {
    try {
      const actor = this.parent, { hp, senses } = this.attributes;
      const bonus = conHitPoints(actor, this);
      if (bonus && hp.max !== null) hp.max = Math.max(1, hp.max + bonus);
      if (!actor.flags?.dnd5e?.isPolymorphed && actor.items.some((i) => named(i, "power-of-shadow"))) {
        senses.ranges.darkvision = Math.max(senses.ranges.darkvision ?? 0, 120);
        senses.ranges.blindsight = Math.max(senses.ranges.blindsight ?? 0, 10);
      }
    } catch (err) { console.warn(`${MODULE_ID} | character numbers failed`, err); }
    return wrapped(...args);
  }, "WRAPPER");
});

// A maximum typed on the sheet is what the DM sees there, items included.
Hooks.on("preUpdateActor", (actor, changes) => {
  const max = foundry.utils.getProperty(changes, "system.attributes.hp.max");
  if (max === undefined || !fromSite(actor) || foundry.utils.hasProperty(changes, `flags.${MODULE_ID}.export`)) return;
  const typed = Number(max) === typedMax(actor) ? undefined : modOf(actor.system.abilities.con.value);
  if (max === null || typed === undefined) return;
  foundry.utils.setProperty(changes, `flags.${MODULE_ID}.${CON_FLAG}`, typed);
  foundry.utils.setProperty(changes, `flags.${MODULE_ID}.${BONUS_FLAG}`, 0);
});

// The website's Hit Points for a Constitution modifier (its BuilderRules.HitPoints), to notice a maximum a DM had already
// raised by hand for an item before this existed.
function bookHitPoints(actor, con) {
  const classes = Object.values(actor.classes ?? {}), first = actor.items.get(actor._source.system.details?.originalClass) ?? classes[0];
  let total = 0, level = 0, sorcerer = 0;
  for (const c of classes) {
    const die = Number(String(c.system.hd?.denomination ?? "d8").replace("d", "")) || 8, n = c.system.levels ?? 0;
    for (let i = 0; i < n; i++) total += Math.max(1, (c === first && i === 0 ? die : die / 2 + 1) + con);
    level += n;
    if (c.system.identifier === "sorcerer") sorcerer = n;
  }
  const has = (ident) => actor.items.some((i) => i.system.identifier === ident);
  if (has("tough")) total += 2 * level;
  if (has("boon-of-fortitude")) total += 40;
  if (has("dwarf")) total += level;
  if (has("draconic-resilience") && sorcerer >= 3) total += sorcerer;
  return total;
}

const keeper = (actor) => {
  const gm = game.users.activeGM;
  return gm ? gm.isSelf : game.users.find((u) => u.active && actor.testUserPermission(u, "OWNER"))?.isSelf ?? false;
};

/**
 * Put the current Hit Points right after items changed the maximum: a character at full HP stays at full HP.
 * @returns {Promise<{from: number, to: number}|null>}  The old and new maximum when it changed.
 */
export async function syncHitPoints(actor) {
  if (!fromSite(actor) || typedMax(actor) === null) return null;
  const typed = typedMax(actor), before = actor.flags[MODULE_ID][BONUS_FLAG];
  let bonus = conHitPoints(actor);
  if (before === undefined && bonus && actor.flags[MODULE_ID][CON_FLAG] === undefined) {
    const now = modOf(actor.system.abilities.con.value);
    if (typed === bookHitPoints(actor, now) && typed !== bookHitPoints(actor, counted(actor))) {
      await actor.update({ [`flags.${MODULE_ID}.${CON_FLAG}`]: now, [`flags.${MODULE_ID}.${BONUS_FLAG}`]: 0 });
      return null;
    }
  }
  bonus = conHitPoints(actor);
  if (bonus === (before ?? 0)) return null;
  const from = Math.max(1, typed + (before ?? 0)), to = Math.max(1, typed + bonus);
  const update = { [`flags.${MODULE_ID}.${BONUS_FLAG}`]: bonus };
  if (to > from && Number(actor._source.system.attributes.hp.value ?? 0) >= from) update["system.attributes.hp.value"] = to;
  await actor.update(update, { dnd5e: { concentrationCheck: false } });
  return { from, to };
}

const waiting = new Map(); // actor uuid -> timeout
function queue(doc) {
  let actor = doc;
  while (actor && !(actor instanceof Actor)) actor = actor.parent;
  if (!fromSite(actor) || !keeper(actor)) return;
  clearTimeout(waiting.get(actor.uuid));
  waiting.set(actor.uuid, setTimeout(() => {
    waiting.delete(actor.uuid);
    syncHitPoints(actor).catch((err) => console.warn(`${MODULE_ID} | couldn't put ${actor.name}'s Hit Points right`, err));
  }, 400));
}
for (const hook of ["createActor", "createItem", "updateItem", "deleteItem", "createActiveEffect", "updateActiveEffect", "deleteActiveEffect", "updateActor"]) Hooks.on(hook, queue);
// Import Data runs without hooks: catch up when the sheet is opened.
Hooks.on("renderActorSheetV2", (app) => queue(app.document));

Hooks.once("ready", async () => {
  if (!game.users.activeGM?.isSelf) return;
  const lines = [];
  for (const actor of game.actors) {
    try {
      const done = fromSite(actor) ? await syncHitPoints(actor) : null;
      if (done) lines.push(`<li><strong>${foundry.utils.escapeHTML(actor.name)}</strong>: ${done.from} is now ${done.to}</li>`);
    } catch (err) { console.warn(`${MODULE_ID} | couldn't put ${actor.name}'s Hit Points right`, err); }
  }
  if (lines.length) ChatMessage.create({ whisper: ChatMessage.getWhisperRecipients("GM").map((u) => u.id), speaker: { alias: game.modules.get(MODULE_ID).title },
    content: `<p>Hit Point maximums now count Constitution from items (Amulet of Health and the like):</p><ul>${lines.join("")}</ul><p>If you had already raised one by hand, type the right maximum on that sheet again and it stays.</p>` });
});
