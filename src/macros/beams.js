// Beam spells (Eldritch Blast, Scorching Ray and their scrolls) - one attack roll per beam.
// midi-qol onUse: [postActiveEffects] on the "Cast" activity (midiProperties.identifier "beam-cast").
// Config on the item: flags.world.beams = { kind: "cantrip" } or { kind: "spell", base: 3, level: 2, scales: true }.
// Repelling Blast (Eldritch Blast only): if the caster has the Repelling Blast invocation, or the item was enchanted, a creature hit
// that is Large or smaller is pushed 10 ft straight away.
// Agonizing Blast (Eldritch Blast only): the beam's damage bonus is set to the Charisma modifier when the caster has the invocation and
// cleared when they don't, so one shared item works for every warlock.
if (args[0]?.macroPass !== "postActiveEffects") return;
const used = workflow?.activity;
if (used?.midiProperties?.identifier !== "beam-cast") return;

const realItem = actor.items.get(rolledItem?.id ?? macroItem?.id) ?? rolledItem ?? macroItem;
const title = realItem.name;
const esc = (s) => (foundry.utils.escapeHTML ? foundry.utils.escapeHTML(String(s ?? "")) : String(s ?? ""));
let beam = realItem.system.activities.find((a) => a.midiProperties?.identifier === "beam");
if (!beam) return ui.notifications.warn(`${title}: beam activity is missing.`);

if (realItem.system?.identifier === "eldritch-blast" || /Eldritch Blast/i.test(realItem.name)) {
  const agonizing = actor.items.some((i) => i.type === "feat" && (i.system?.identifier === "agonizing-blast" || /Agonizing Blast/i.test(i.name)));
  const wantBonus = agonizing ? "@abilities.cha.mod" : ""; // 2024: add your Charisma modifier
  const parts = beam.toObject().damage?.parts ?? [];
  if (parts.some((p) => (p.bonus ?? "") !== wantBonus)) {
    await realItem.update({ [`system.activities.${beam.id}.damage.parts`]: parts.map((p) => ({ ...p, bonus: wantBonus })) });
    beam = realItem.system.activities.get(beam.id);
  }
}

const cfg = realItem.flags?.world?.beams ?? (realItem.system?.identifier === "eldritch-blast" ? { kind: "cantrip" } : {});
let count;
if (cfg.kind === "cantrip") {
  const lvl = actor.type === "character" ? Number(actor.system.details?.level ?? 1) : Math.max(1, Math.floor(Number(actor.system.details?.cr ?? 1)));
  count = 1 + (lvl >= 5) + (lvl >= 11) + (lvl >= 17);
} else {
  const baseLevel = Number(cfg.level ?? realItem.system.level ?? 2) || 2;
  const castLevel = Number(workflow.castData?.castLevel ?? workflow.spellLevel ?? baseLevel) || baseLevel;
  count = Number(cfg.base ?? 3) + (cfg.scales === false ? 0 : Math.max(0, castLevel - baseLevel));
}

const DialogV2 = foundry.applications.api.DialogV2;
const tokensOf = (list) => (list?.tokens ?? Array.from(list ?? [])).map((t) => t?.object ?? t).filter((t) => t?.document);
const noun = (n) => `${n} ${n === 1 ? "beam" : "beams"}`;
let targets = tokensOf(workflow.targets);
// No target: let the caster target now (T over a token, or Shift + click), then Fire.
if (!targets.length) {
  const div = document.createElement("div");
  const line = () => (game.user.targets.size ? `Targeted: <strong>${Array.from(game.user.targets).map((t) => esc(t.name)).join(", ")}</strong>` : "<em>Nothing targeted yet.</em>");
  div.innerHTML = `<p>You didn't target anything. Target the creature(s) for your <strong>${noun(count)}</strong> now (hover a token and press T, or Shift + click it), then click <strong>Fire</strong>.</p><p data-cga-targets>${line()}</p>`;
  let hookId = null;
  const res = await DialogV2.wait({ window: { title }, content: div, rejectClose: false,
    buttons: [{ action: "fire", label: "Fire", icon: "fa-solid fa-bolt", default: true }, { action: "cancel", label: "Cancel" }],
    render: (event, dialog) => {
      hookId ??= Hooks.on("targetToken", (user) => { const p = dialog.element?.querySelector("[data-cga-targets]"); if (user === game.user && p) p.innerHTML = line(); });
    } }).catch(() => null);
  if (hookId !== null) Hooks.off("targetToken", hookId);
  if (res === "fire") targets = tokensOf(game.user.targets);
}
if (!targets.length) return ui.notifications.warn(`${title}: no target - no beams were fired.`);

// One target: every beam at it. Several: +/- per target; Fire only once every beam is assigned (even split by default).
let plan = targets.map((_, i) => Math.floor(count / targets.length) + (i < count % targets.length ? 1 : 0));
if (targets.length > 1) {
  const pick = [...plan];
  const sum = () => pick.reduce((a, b) => a + b, 0);
  const div = document.createElement("div");
  div.innerHTML = `<p>Split <strong>${noun(count)}</strong> between your targets.</p>` + targets.map((t, i) => `<div class="form-group" style="display:flex;align-items:center;gap:6px">
    <label style="flex:1">${esc(t.name)}</label>
    <button type="button" data-cga-beam="${i}" data-step="-1" style="flex:0 0 2em" aria-label="One beam fewer">&minus;</button>
    <span data-cga-count="${i}" style="min-width:2em;text-align:center;font-weight:bold">${pick[i]}</span>
    <button type="button" data-cga-beam="${i}" data-step="1" style="flex:0 0 2em" aria-label="One beam more">+</button></div>`).join("") + `<p data-cga-left></p>`;
  const res = await DialogV2.wait({ window: { title }, content: div, rejectClose: false,
    buttons: [{ action: "fire", label: "Fire", icon: "fa-solid fa-bolt", default: true, callback: () => (sum() === count ? [...pick] : null) }],
    render: (event, dialog) => {
      const root = dialog.element;
      const fire = root?.querySelector('button[data-action="fire"]');
      const refresh = () => {
        const left = count - sum();
        targets.forEach((_, i) => { const s = root.querySelector(`[data-cga-count="${i}"]`); if (s) s.textContent = String(pick[i]); });
        root.querySelectorAll("button[data-cga-beam]").forEach((b) => { b.disabled = Number(b.dataset.step) < 0 ? pick[Number(b.dataset.cgaBeam)] <= 0 : left <= 0; });
        const p = root.querySelector("[data-cga-left]");
        if (p) p.innerHTML = left > 0 ? `<em>${noun(left)} still to assign.</em>` : left < 0 ? `<em>${noun(-left)} too many.</em>` : "All beams assigned.";
        if (fire) fire.disabled = left !== 0;
      };
      root?.querySelectorAll("button[data-cga-beam]").forEach((b) => b.addEventListener("click", (ev) => {
        ev.preventDefault();
        const i = Number(b.dataset.cgaBeam), step = Number(b.dataset.step);
        if (pick[i] + step < 0 || (step > 0 && sum() >= count)) return;
        pick[i] += step; refresh();
      }));
      refresh();
    } }).catch((err) => { console.warn(`${title} | beam dialog failed`, err); return null; });
  if (Array.isArray(res) && res.reduce((a, b) => a + b, 0) === count) plan = res;
  else ui.notifications.info(`${title}: beams split evenly (${targets.map((t, i) => `${t.name} ${plan[i]}`).join(", ")}).`);
}

// Repelling Blast: on when the caster has the invocation (or the item was enchanted "…, Repelling"), unless the
// invocation's on/off toggle effect (flags.world.repellingToggle) is disabled. Eldritch Blast only - Scorching Ray
// shares this macro.
const isEldritchBlast = realItem.system?.identifier === "eldritch-blast" || /Eldritch Blast/i.test(realItem.name);
const invocation = actor.items.find((i) => i.type === "feat" && (i.system?.identifier === "repelling-blast" || /Repelling Blast/i.test(i.name)));
const pushToggle = invocation?.effects?.find((e) => e.flags?.world?.repellingToggle);
const repelling = isEldritchBlast && (!!invocation || /Repelling/i.test(realItem.name)) && !pushToggle?.disabled;
// midi's hit check turned off ("Auto check hits: none") leaves hitTargets empty; the push then compares the roll to AC.
let checkHits = "all";
try { checkHits = game.settings.get("midi-qol", "ConfigSettings")?.autoCheckHit ?? "all"; } catch (err) { /* keep default */ }
const casterToken = token ?? MidiQOL.tokenForActor?.(actor);
for (let i = 0; i < targets.length; i++) {
  const t = targets[i];
  for (let k = 0; k < plan[i]; k++) {
    if ((t.actor?.system?.attributes?.hp?.value ?? 1) <= 0 && k > 0) break; // stop wasting beams on a downed target
    const wf = await MidiQOL.completeActivityUse(beam, {
      midiOptions: { targetUuids: [t.document.uuid], ignoreUserTargets: true, workflowOptions: { targetConfirmation: "none" } }
    }, { configure: false }, {});
    if (!repelling || !wf || !casterToken || !MidiQOL.moveTokenAwayFromPoint) continue;
    let hit = (wf.hitTargets?.tokens ?? Array.from(wf.hitTargets ?? [])).some((h) => (h?.document ?? h)?.uuid === t.document.uuid);
    if (!hit && checkHits === "none" && wf.attackRoll && !wf.isFumble) {
      hit = wf.isCritical || Number(wf.attackRoll.total ?? 0) >= Number(t.actor?.system?.attributes?.ac?.value ?? 10);
    }
    const size = t.actor?.system?.traits?.size;
    if (hit && ["tiny", "sm", "med", "lg"].includes(size)) {
      try { await MidiQOL.moveTokenAwayFromPoint(t, 10, casterToken.center, { animate: false, autoRotate: false }); }
      catch (err) { console.warn(`${title} | Repelling Blast push failed`, err); }
    }
  }
}
