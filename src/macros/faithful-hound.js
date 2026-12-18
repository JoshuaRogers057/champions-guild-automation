// Mordenkainen's Faithful Hound (2024): the work is in the module (scripts/spell-rules-placed.js).
//  - Cast [preItemRoll]: click the hound's space (30 ft, unoccupied, in sight) before the slot is spent.
//    Cast [postActiveEffects]: the space is kept on the spell's effect on the caster.
//  - Move Hound [preItemRoll]: a later turn of yours only; click a space within 30 ft of the hound.
//  - Dismiss Hound [preItemRoll]: ends the spell.
// The bite at the start of your turns is run by the module.
const pass = args[0]?.macroPass;
const wf = args[0]?.workflow ?? workflow;
const api = game.modules.get("champions-guild-automation")?.api;
if (!api?.faithfulHoundMacro) return;
return api.faithfulHoundMacro(pass, wf);
