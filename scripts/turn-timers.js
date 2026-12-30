// Champions Guild Automation - effects that last "until the start / end of a turn" end on that turn.
//
// DAE turns its "turn start" / "turn end" special durations into the game system's own turn timers when an effect is made.
// Two things go wrong then:
//  - A length left on the effect counts first, and only then does the timer look for the turn. Evasive Footwork (12 seconds,
//    then the start of your turn) kept its AC a whole round too long, and Shield could last past the start of your next turn.
//    "Until your next turn" needs no length, so a length of up to one round (two for this module's own effects) is dropped.
//  - "Until the end of this turn" (Steady Aim, Shadow Step, Feinting Attack) became "until the end of your next turn",
//    because the system's timer skips the turn the effect was made on. This module writes those as 6 seconds + turn end;
//    they get the plain "turn end" timer, which ends with the turn being played.
const SPECIAL = { turnStart: "targetStart", turnEnd: "targetEnd", turnStartSource: "sourceStart", turnEndSource: "sourceEnd" };
const TURN_TIMERS = new Set(Object.values(SPECIAL));
const SECONDS = { seconds: 1, rounds: 6 };

function ours(effect) {
  if (Object.keys(effect.flags?.world ?? {}).some((k) => k.startsWith("cga"))) return true;
  let doc = null;
  try { doc = fromUuidSync(effect.origin ?? "", { strict: false }); } catch (err) { return false; }
  while (doc && doc.documentName !== "Item") doc = doc.item ?? doc.parent ?? null;
  return /^Champions Guild/.test(doc?.flags?.cat?.automation?.notes ?? "");
}
// What an effect's duration should be, or null to leave it as it is.
export function turnTimer(effect) {
  const { value, units, expiry } = effect._source.duration ?? {}, special = effect._source.flags?.dae?.specialDuration ?? [];
  const seconds = Number.isFinite(value) ? value * (SECONDS[units] ?? NaN) : NaN;
  if (!(seconds > 0 && seconds <= 12)) return null;
  const from = Array.isArray(special) ? special.find((s) => s in SPECIAL) : null;
  const timer = TURN_TIMERS.has(expiry) ? expiry : from ? SPECIAL[from] : null;
  if (!timer) return null;
  const mine = ours(effect);
  if (seconds > 6 && !mine) return null;
  const thisTurn = mine && timer === "targetEnd" && units === "seconds" && seconds === 6;
  return { "duration.value": null, "duration.expiry": thisTurn ? "turnEnd" : timer, ...(from ? { "flags.dae.specialDuration": special.filter((s) => SPECIAL[s] !== timer) } : {}) };
}
Hooks.on("preCreateActiveEffect", (effect) => {
  try {
    if (!(effect.parent instanceof Actor)) return;
    const change = turnTimer(effect);
    if (change) effect.updateSource(change);
  } catch (err) { console.warn("champions-guild-automation | turn timer failed", err); }
});
