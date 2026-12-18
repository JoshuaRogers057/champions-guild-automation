// Jump (2024): each creature that got the spell's effect gets a "Jump (30 ft)" feature for as long as the spell lasts
// (module: scripts/spell-rules-placed.js). Once on each of its turns it clicks where it lands (up to 30 ft; walls that
// block movement block the jump) and chat notes the 10 ft of movement spent. The feature goes when the effect ends.
if (args[0]?.macroPass !== "postActiveEffects") return;
const wf = args[0]?.workflow ?? workflow;
await game.modules.get("champions-guild-automation")?.api?.jumpGrant?.(wf);
