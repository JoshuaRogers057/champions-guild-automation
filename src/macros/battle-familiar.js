// Battle Familiar: the work is in the module (scripts/battle-familiar.js).
//  - [preItemRoll]: with a Find Familiar familiar on the scene, ask whether to empower it (Brute, Flyer or Stalker) or
//    summon a separate battle familiar; Cancel stops the cast before the slot is spent.
//  - [postActiveEffects]: empower the familiar (the summon is skipped for that cast).
const pass = args[0]?.macroPass;
const wf = args[0]?.workflow ?? workflow;
const api = game.modules.get("champions-guild-automation")?.api;
if (!api?.battleFamiliarMacro) return;
return api.battleFamiliarMacro(pass, wf);
