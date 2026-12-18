// Wall of Fire (2024): the work is in the module (scripts/spell-rules-placed.js).
//  - [preItemRoll]: dialog (line or ring, size, height), click the wall into place within 120 ft and click the side that
//    burns - before the slot is spent; cancelling stops the cast.
//  - [preDamageRoll] / [preSave] (whichever comes first): draw the wall and its burning side, put up the opaque walls and
//    target the creatures in the wall for the DEX save.
// The hidden "Wall of Fire: Burn" activity is run by the module (enter / end of turn) and is ignored here.
const pass = args[0]?.macroPass;
const wf = args[0]?.workflow ?? workflow;
const api = game.modules.get("champions-guild-automation")?.api;
if (!api?.wallOfFireMacro) return;
return api.wallOfFireMacro(pass, wf);
