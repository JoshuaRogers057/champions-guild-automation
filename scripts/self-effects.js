// Champions Guild Automation - using something on yourself just works.
//
//  - Rage, Bladesong and anything else that only affects its user puts its effect on straight away, even when midi-qol's
//    "Auto apply item effects" is off. Then midi-qol only puts a button in chat, and the Rage doesn't start until
//    someone finds it. The card doesn't show that button for these, whatever the setting is.
//  - Rage doesn't ask "Expend Rage" or "Extend Rage": it starts one, or extends the one that's going. Shillelagh doesn't
//    ask which of its activities to use either.
import { MODULE_ID } from "./main.js";

const selfOnly = (activity) => activity?.target?.affects?.type === "self" && !activity.target.template?.type && !activity.attack && !activity.save && !activity.check
  && activity.type !== "enchant" && !!activity.effects?.length;
const settingOff = () => game.settings.get("midi-qol", "ConfigSettings")?.autoItemEffects === "off";

Hooks.once("ready", () => {
  if (!globalThis.MidiQOL?.workflowClass?.prototype?.effectsMayApply) return void console.warn(`${MODULE_ID} | midi-qol has changed: effects on yourself follow its own setting`);
  libWrapper.register(MODULE_ID, "MidiQOL.workflowClass.prototype.effectsMayApply", async function (wrapped, ...args) {
    const may = await wrapped(...args);
    return may || (settingOff() && selfOnly(this.activity)); // with the setting on, false means a macro stopped them
  }, "WRAPPER");
});
Hooks.on("dnd5e.renderChatMessage", (message, html) => {
  if (!html?.querySelector?.("effect-application, button[data-action='midiApplyEffects']")) return;
  if (!selfOnly(message.getAssociatedActivity?.())) return;
  for (const el of html.querySelectorAll("effect-application, button[data-action='midiApplyEffects']")) el.remove();
});

// ================================================================== One obvious choice
const RAGING = (actor) => actor?.effects?.some((e) => !e.disabled && (e.flags?.world?.cgaRage || /^rage$/i.test(e.name)));
Hooks.on("midi-qol.itemUseActivitySelect", ({ activities, item }) => {
  const keep = (test) => { const left = activities.filter(test); if (left.length) activities.splice(0, activities.length, ...left); };
  const id = item?.system?.identifier;
  if (id === "rage") { const extend = RAGING(item.actor); keep((a) => /extend/i.test(a.name) === extend); }
  if (id === "shillelagh") keep((a) => item.system.activities.get(a.id)?.type === "enchant");
});
