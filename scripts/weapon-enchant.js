// Champions Guild Automation - features and spells that enchant a weapon (Sacred Weapon, Shillelagh, Magic Weapon,
// Elemental Weapon, a Helm of Brilliance's Fire Opal ...).
//
// dnd5e posts a chat card with a box to drag the weapon onto. Instead the weapon is picked when it's used, before
// anything is spent: a window with the equipped weapons it works on, or no window at all when there's only one. The
// enchantment is then applied straight away. With a range of Touch, one targeted ally's weapons can be picked too.
// Using it again takes the earlier enchantment off. Pact of the Blade has its own window (pact-blade.js).
import { MODULE_ID, cgaSocketOf } from "./main.js";

const esc = (s) => foundry.utils.escapeHTML(String(s ?? ""));
const ident = (activity) => activity?.item?.system?.identifier ?? "";
const STAFFS = ["club", "quarterstaff"];
const picksWeapon = (activity) => activity?.type === "enchant" && activity.restrictions?.type === "weapon" && !activity.enchant?.self && ident(activity) !== "pact-of-the-blade";
// The same enchantment from the same feature or spell, on any item.
const madeBy = (item) => (e) => e.type === "enchantment" && !!e.system?.origin?.activity && e.flags?.[MODULE_ID]?.weaponPick === item.uuid;

function fits(activity, weapon) {
  if (weapon.type !== "weapon" || ["natural", "improv"].includes(weapon.system.type?.value) || weapon.system.identifier === "unarmed-strike") return false;
  if (ident(activity) === "shillelagh" && !STAFFS.includes(weapon.system.type?.baseItem) && !STAFFS.includes(weapon.system.identifier)) return false;
  const errors = activity.canEnchant(weapon);
  if (errors === true) return true;
  // Magic Weapon again on the weapon it already made magic: the old casting ends first.
  return errors.length === 1 && !activity.restrictions.allowMagical && !weapon._source.system.properties?.includes?.("mgc") && !weapon.effects.some((e) => e.type === "enchantment" && !madeBy(activity.item)(e))
    && weapon.effects.some(madeBy(activity.item));
}
async function choose(activity) {
  const actor = activity.actor, title = activity.item.name;
  const touch = ["touch", "ft"].includes(activity.range?.units);
  const allies = touch ? [...game.user.targets].map((t) => t.actor).filter((a) => a && a !== actor) : [];
  const from = allies.length ? allies : [actor];
  const all = from.flatMap((a) => a.items.filter((i) => fits(activity, i)).map((weapon) => ({ a, weapon })));
  const equipped = all.filter(({ weapon }) => weapon.system.equipped), list = equipped.length || from.some((a) => a.type === "character") ? equipped : all;
  if (!list.length) {
    const what = ident(activity) === "shillelagh" ? "Club or Quarterstaff" : activity.restrictions.allowMagical ? "weapon it works on" : "nonmagical weapon";
    ui.notifications.warn(`${title}: ${from.map((a) => a.name).join(", ")} has no equipped ${what}.`);
    return null;
  }
  if (list.length === 1) return list[0].weapon;
  const res = await foundry.applications.api.DialogV2.wait({ window: { title }, position: { width: 360 }, rejectClose: false, content: "<p>Which weapon?</p>",
    buttons: list.map(({ a, weapon }, i) => ({ action: `w${i}`, label: allies.length ? `${weapon._source.name} (${a.name})` : weapon._source.name, default: i === 0 })),
    render: (event, dialog) => {
      const root = dialog.element ?? dialog, footer = root.querySelector(".form-footer");
      if (footer) Object.assign(footer.style, { display: "flex", flexDirection: "column", gap: "4px", maxHeight: "60vh", overflowY: "auto" });
      list.forEach(({ weapon }, i) => {
        const button = root.querySelector(`button[data-action="w${i}"]`), img = document.createElement("img");
        if (!button) return;
        Object.assign(button.style, { justifyContent: "flex-start", height: "40px", flex: "0 0 40px", width: "100%", gap: "8px" });
        Object.assign(img.style, { width: "30px", height: "30px", flex: "0 0 30px", border: "0" });
        img.src = weapon.img; img.alt = "";
        button.prepend(img);
      });
      dialog.setPosition?.({ height: "auto" });
    } }).catch(() => null);
  return /^w\d+$/.test(res ?? "") ? list[Number(res.slice(1))]?.weapon ?? null : null;
}

// ================================================================== Putting it on (on the GM's client for someone else's weapon)
async function enchant({ activityUuid, weaponUuid, profile, concentrationUuid }) {
  const activity = fromUuidSync(activityUuid, { strict: false }), weapon = fromUuidSync(weaponUuid, { strict: false });
  if (!activity || !weapon) return false;
  const mine = madeBy(activity.item), holders = new Set([...game.actors, ...(canvas.scene?.tokens?.map((t) => t.actor).filter(Boolean) ?? [])]);
  for (const a of holders) for (const i of a.items) {
    const old = i.type === "weapon" && a.isOwner ? i.effects.filter(mine).map((e) => e.id) : [];
    if (old.length) await i.deleteEmbeddedDocuments("ActiveEffect", old);
  }
  // Without the chat card: dnd5e would look on it for the enchantment and miss what comes with it (Sacred Weapon's light).
  const made = await activity.applyEnchantment(profile, weapon, { strict: false, concentration: fromUuidSync(concentrationUuid ?? "", { strict: false }) ?? undefined });
  if (!made) return false;
  await made.update({ [`flags.${MODULE_ID}.weaponPick`]: activity.item.uuid });
  return true;
}
Hooks.once("socketlib.ready", () => cgaSocketOf()?.register("cgaWeaponEnchant", enchant));

let asking = false; // one window at a time
const profiles = new Map(); // activity uuid -> the enchantment picked in the casting window
Hooks.on("midi-qol.preItemRoll", async ({ activity, config }) => {
  if (!picksWeapon(activity) || !config?.workflow) return;
  if (asking) return false;
  asking = true;
  try {
    const weapon = await choose(activity);
    if (!weapon) return false;
    if (!weapon.isOwner && !game.users.activeGM) { ui.notifications.warn(`${activity.item.name}: a GM must be online to enchant someone else's weapon.`); return false; }
    config.workflow.cgaWeapon = weapon.uuid;
  } catch (err) { console.error(`${MODULE_ID} | picking a weapon failed`, err); return false; }
  finally { asking = false; }
});
// The weapon is already picked, so the card needs no box to drop one on.
Hooks.on("dnd5e.preCreateUsageMessage", (activity, message) => {
  if (!picksWeapon(activity)) return;
  const use = message.data?.flags?.dnd5e?.use, picked = use?.enchantmentProfile ?? message.data?.["flags.dnd5e.use.enchantmentProfile"];
  if (picked) profiles.set(activity.uuid, picked);
  delete use?.enchantmentProfile;
  delete message.data?.["flags.dnd5e.use.enchantmentProfile"];
});
Hooks.on("midi-qol.RollComplete", async (wf) => {
  const weaponUuid = wf?.cgaWeapon;
  if (!weaponUuid || wf.aborted) return;
  delete wf.cgaWeapon;
  const activity = wf.activity, weapon = fromUuidSync(weaponUuid, { strict: false });
  const profile = profiles.get(activity.uuid) ?? activity.availableEnchantments[0]?._id;
  profiles.delete(activity.uuid);
  try {
    const concentration = activity.duration?.concentration || activity.item.requiresConcentration ? [...(wf.actor.concentration?.effects ?? [])].find((e) => e.origin === activity.item.uuid || e.flags?.dnd5e?.item?.id === activity.item.id || e.name.includes(activity.item.name)) : null;
    const data = { activityUuid: activity.uuid, weaponUuid, profile, concentrationUuid: concentration?.uuid ?? null };
    const name = weapon?._source.name, ok = weapon?.isOwner ? await enchant(data) : await cgaSocketOf()?.executeAsGM("cgaWeaponEnchant", data);
    if (!ok) return void ui.notifications.warn(`${activity.item.name}: the weapon couldn't be enchanted.`);
    await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor: wf.actor }), content: `<p><strong>${esc(activity.item.name)}:</strong> ${esc(name)} is enchanted.</p>` });
  } catch (err) { console.error(`${MODULE_ID} | enchanting the weapon failed`, err); ui.notifications.error(`${activity.item.name}: the weapon couldn't be enchanted (see the console).`); }
});
