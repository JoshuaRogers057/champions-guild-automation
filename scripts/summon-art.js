// Champions Guild Automation - Summon Art: players' own pictures for their summons and the forms they turn into.
//
// The paintbrush on a character sheet (or on any item that summons something) opens a window listing every creature
// that character can summon. A picture link saved there is used whenever the creature is summoned. With several
// pictures saved, the caster is asked which to use. Works for every dnd5e Summon activity, ours or not.
//
// Saved on the character (flags.champions-guild-automation.summonArt), not on the item: Mass Apply replaces items.
//   [{ k: item key, c: creature key or "*", looks: [{ id, name, src, scale }] }]
// It is one array so that a change replaces it whole. Item key: the item's identifier, with every way to get a
// familiar sharing "familiar". Creature key: the last part of the creature's compendium uuid.
// The player's own user keeps a backup, put back when an import wipes the character's flags.
//
// Pictures set on the website arrive in flags.champions-guild-automation.siteArt (same shape) and are merged in once per
// export, marked site: true. A picture removed on the website goes away with the next import; ones added here stay.
//
// Wild Shape and other transformations share one list (item key "~forms") kept on the character's true self. A form's
// picture is used however the character becomes that creature; "Any form" only when they transform themself.
import { MODULE_ID } from "./main.js";
import { DEFAULT_ART } from "./summon-defaults.js";
import { ART_ALIASES, ART_ITEMS } from "./summon-aliases.js";

const SITE_FLAG = "siteArt", SITE_DONE = "siteArtMerged";
const FLAG = "summonArt", BACKUP = "summonArtBackup", ANY = "*", FORMS = "~forms", FORM_FLAG = "artForm";
const MYSTERY = "icons/svg/mystery-man.svg";
const MAX_LOOKS = 12, MAX_MB = 10;
const FAMILIARS = new Set(["find-familiar", "wild-companion", "pact-of-the-chain", "investment-of-the-chain-master"]);
const esc = (s) => foundry.utils.escapeHTML(String(s ?? ""));
const lastPart = (uuid) => String(uuid ?? "").split(".").pop() || null;
const enabled = () => game.settings.get(MODULE_ID, FLAG);

Hooks.once("init", () => {
  game.settings.register(MODULE_ID, FLAG, {
    name: "Summon Art",
    hint: "Players can give their summons and familiars their own pictures (the paintbrush on a character sheet). Turn off to use the default pictures only; what players saved is kept. Covers Wild Shape forms too.",
    scope: "world", config: true, type: Boolean, default: true
  });
});

// ------------------------------------------------------------------ what is saved
// A transformed character is a temporary actor; its art belongs to the actor it turns back into.
const home = (actor) => (actor?.getFlag?.("dnd5e", "isPolymorphed") ? game.actors.get(actor.getFlag("dnd5e", "originalActor")) ?? actor : actor);
const transformsOf = (item) => [...(item?.system?.activities ?? [])].filter((a) => a.type === "transform" && a.transform?.mode !== "form" && a.profiles?.length);
// One key per item whatever name it came in under: "bigbys-hand" is "arcane-hand", "carpet-of-flying-3x5" is "carpet-of-flying".
const KNOWN_ITEMS = new Set(ART_ITEMS);
export function canonKey(id) {
  if (!id || id === FORMS || id === "familiar") return id;
  let key = ART_ALIASES[id] ?? id;
  for (let parts = key.split("-"); !KNOWN_ITEMS.has(key) && parts.length > 2;) { parts = parts.slice(0, -1); if (KNOWN_ITEMS.has(parts.join("-"))) key = parts.join("-"); }
  return FAMILIARS.has(key) ? "familiar" : key;
}
const itemKey = (item) => {
  if (transformsOf(item).length) return FORMS;
  const id = item?.system?.identifier || String(item?.name ?? "").slugify({ strict: true });
  return canonKey(id);
};
const sourceKey = (actor) => lastPart(actor?._stats?.compendiumSource ?? actor?._stats?.duplicateSource ?? actor?.uuid);
const byRating = (activity) => activity?.summon?.mode === "cr";
const creatureKey = (activity, profile, actor) => (!byRating(activity) && profile?.uuid ? lastPart(profile.uuid) : sourceKey(actor));

// Create Undead's creatures as they were until 0.53 (2014 ones): pictures saved for them belong to the 2024 ones now.
const CREATURE_2024 = { OBujQLLPSmlJiZnL: "mmGhoul000000000", IyIybE5t2adMEVUM: "mmGhast000000000", rbyp54px2D0ql4QK: "mmWight000000000", t8WYD7ak07X7xpx8: "mmMummy000000000" };
export function getArt(actor) {
  const art = home(actor)?.getFlag?.(MODULE_ID, FLAG);
  return Array.isArray(art) ? art.filter((e) => e?.k && e.c && Array.isArray(e.looks)).map((e) => ({ ...e, k: canonKey(e.k), c: CREATURE_2024[e.c] ?? e.c })) : [];
}
const looksFor = (actor, k, c) => getArt(actor).find((e) => e.k === k && e.c === c)?.looks ?? [];
const nameOf = (c) => game.packs.get("dnd5e.actors24")?.index.get(c)?.name ?? game.packs.get("dnd5e.monsters")?.index.get(c)?.name ?? game.actors.get(c)?.name ?? null;
// The same creature from another compendium (Brown Bear from the older SRD) counts as the same one.
function looksForCreature(actor, k, c, name) {
  const own = looksFor(actor, k, c);
  if (own.length || !name) return own;
  return getArt(actor).find((e) => e.k === k && e.c !== ANY && e.looks.length && nameOf(e.c)?.toLowerCase() === name.toLowerCase())?.looks ?? [];
}
const looksToUse = (actor, k, c, name) => { const own = looksForCreature(actor, k, c, name); return own.length ? own : looksFor(actor, k, ANY); };

// Website characters keep their backup under the site's character, so it also survives a re-import as a new actor.
const backupKey = (actor) => {
  const site = actor.getFlag(MODULE_ID, "export")?.character;
  return site ? `${game.world.id}:site:${site}` : `${game.world.id}:${actor.id}`;
};
const backups = (user = game.user) => { const b = user.getFlag(MODULE_ID, BACKUP); return Array.isArray(b) ? b : []; };
const keepBackup = (actor, art) => { const key = backupKey(actor); return game.user.setFlag(MODULE_ID, BACKUP, [...backups().filter((b) => b.key !== key), { key, art, at: Date.now() }].slice(-40)); };
async function saveLooks(actor, k, c, looks) {
  actor = home(actor);
  const art = foundry.utils.deepClone(getArt(actor)).filter((e) => !(e.k === k && e.c === c));
  if (looks.length) art.push({ k, c, looks });
  await actor.setFlag(MODULE_ID, FLAG, art);
  await keepBackup(actor, art);
  if (looks.length === 1) await updatePlaced(actor, k, c, looks[0]);
}
// After an import: put back the pictures it wiped (whoever saved them last, so a DM's removal counts), then merge the
// website's. Runs on any owner's client, when a sheet opens and before a picture is used.
const syncing = new Map();
function syncArt(actor) {
  actor = home(actor);
  if (!actor?.isOwner || actor.pack || !actor.id) return null;
  if (!syncing.has(actor.uuid)) syncing.set(actor.uuid, doSync(actor).catch((err) => console.warn(`${MODULE_ID} | Summon Art sync`, err)).finally(() => syncing.delete(actor.uuid)));
  return syncing.get(actor.uuid);
}
async function doSync(actor) {
  const site = actor.getFlag(MODULE_ID, SITE_FLAG), stamp = actor.getFlag(MODULE_ID, "export")?.exportedAtUtc ?? "1";
  const wiped = actor.getFlag(MODULE_ID, FLAG) === undefined, merge = Array.isArray(site) && actor.getFlag(MODULE_ID, SITE_DONE) !== stamp;
  if (!wiped && !merge) return;
  const key = backupKey(actor);
  const last = wiped ? game.users.map((u) => backups(u).find((b) => b.key === key)).filter(Boolean).sort((x, y) => (y.at ?? 0) - (x.at ?? 0))[0] : null;
  let art = foundry.utils.deepClone(wiped ? last?.art ?? [] : getArt(actor));
  const restored = wiped && art.length > 0;
  if (merge) art = mergeSite(art, site);
  if (!merge && !restored) return;
  await actor.update({ [`flags.${MODULE_ID}.${FLAG}`]: art, ...(merge ? { [`flags.${MODULE_ID}.${SITE_DONE}`]: stamp } : {}) });
  await keepBackup(actor, art);
  const n = merge ? site.reduce((t, e) => t + (e?.looks?.length ?? 0), 0) : 0;
  if (n) ui.notifications.info(`Summon Art: ${n} picture${n === 1 ? "" : "s"} for ${actor.name} came from the website.`);
  else if (restored) ui.notifications.info(`Summon Art: ${actor.name}'s saved pictures were put back.`);
}
// The website's looks come first and replace the ones from the last export; looks added in Foundry are kept.
export function mergeSite(art, site) {
  const out = art.map((e) => ({ ...e, k: canonKey(e.k), looks: e.looks.filter((l) => !l.site) }));
  for (const e of Array.isArray(site) ? site : []) {
    if (typeof e?.k !== "string" || typeof e.c !== "string" || !Array.isArray(e.looks)) continue;
    const k = canonKey(e.k), looks = [];
    for (const l of e.looks.slice(0, MAX_LOOKS)) {
      const { src } = cleanLink(l?.src);
      if (src) looks.push({ id: String(l.id || foundry.utils.randomID(8)).slice(0, 16), name: String(l.name || "Look").slice(0, 40), src, scale: Math.clamp(Number(l.scale) || 1, 0.5, 3), site: true });
    }
    let row = out.find((x) => x.k === k && x.c === e.c);
    if (!row) out.push(row = { k, c: e.c, looks: [] });
    row.looks = [...looks, ...row.looks.filter((l) => !looks.some((x) => x.src === l.src))].slice(0, MAX_LOOKS);
  }
  return out.filter((e) => e.looks.length);
}

// ------------------------------------------------------------------ links
// Turns what people paste into a direct picture address, or says what is wrong with it.
export function cleanLink(text) {
  let src = String(text ?? "").trim().replace(/^[<"'(]+|[>"')]+$/g, "").trim();
  if (!src) return { problem: "Paste a link to a picture first." };
  if (/^(data|blob|javascript|file):/i.test(src)) return { problem: "That isn't a link to a picture on the internet." };
  if (/^www\.|^(i\.)?imgur\.com\//i.test(src)) src = `https://${src}`;
  if (location.protocol === "https:" && /^http:\/\//i.test(src)) src = src.replace(/^http:/i, "https:"); // an https table can't show http pictures
  if (!/^https?:\/\//i.test(src)) return hasMediaExtension(src) ? { src } : { problem: "Paste the whole link, starting with https://." };
  let url;
  try { url = new URL(src); } catch { return { problem: "That doesn't look like a link." }; }
  const host = url.hostname.toLowerCase();
  if (/(^|\.)imgur\.com$/.test(host)) {
    if (/^\/(a|gallery|t|r|user)\//.test(url.pathname)) return { problem: "That's an Imgur album page. Open it, right-click the picture, choose Copy image address, and paste that." };
    const id = url.pathname.match(/^\/([a-z0-9]{5,})(\.[a-z0-9]+)?$/i);
    if (id) src = `https://i.imgur.com/${id[1]}${id[2] === ".gifv" ? ".mp4" : id[2] ?? ".png"}`;
  }
  if (/(^|\.)(drive|docs)\.google\.com$|(^|\.)photos\.(app\.goo\.gl|google\.com)$/.test(host)) return { problem: "Google doesn't let other sites show its pictures. Upload it to The Forge or Imgur instead." };
  if (/^(cdn|media)\.discordapp\.(com|net)$/.test(host) && url.pathname.startsWith("/attachments/")) return { problem: "Discord links stop working after about a day. Upload the picture to The Forge or Imgur instead." };
  if (!hasMediaExtension(src)) return { problem: "That's a web page, not a picture. Right-click the picture, choose Copy image address, and paste that. It should end in .png, .jpg, .webp or similar." };
  return { src };
}
const media = () => foundry.helpers.media;
const isVideo = (src) => !!media().VideoHelper.hasVideoExtension(src);
const hasMediaExtension = (src) => !!media().ImageHelper.hasImageExtension(src) || isVideo(src);

// Foundry draws map pictures only from sites that allow it (CORS), so load it the way Foundry does.
export async function testLink(src, { ms = 12000 } = {}) {
  let res;
  try { res = await fetch(src, { mode: "cors", credentials: "same-origin", signal: AbortSignal.timeout(ms) }); }
  catch (err) {
    if (err?.name === "TimeoutError") return { problem: "The site took too long to answer. Try again, or use another site." };
    const shows = !isVideo(src) && await new Promise((resolve) => { const i = new Image(); i.onload = () => resolve(true); i.onerror = () => resolve(false); i.src = src; setTimeout(() => resolve(false), ms); });
    return { problem: shows ? "That site doesn't let Foundry draw its pictures on the map. Upload the picture to The Forge or Imgur instead." : "Couldn't find a picture at that link." };
  }
  if (!res.ok) return { problem: res.status === 404 ? "There's no picture at that link (it may have been deleted)." : `The site refused the link (error ${res.status}).` };
  if (/\/\/i\.imgur\.com\/removed\.png/i.test(res.url)) return { problem: "Imgur says that picture has been deleted." };
  const blob = await res.blob().catch(() => null);
  if (!blob?.size) return { problem: "The picture couldn't be read." };
  if (blob.size > MAX_MB * 1048576) return { problem: `That picture is ${(blob.size / 1048576).toFixed(1)} MB. Please use one under ${MAX_MB} MB so it doesn't slow everyone down.` };
  if (isVideo(src)) return /^video\//.test(blob.type) ? { ok: true } : { problem: "That link isn't a video." };
  const drawn = await new Promise((resolve) => {
    const i = new Image(), u = URL.createObjectURL(blob), end = (v) => { URL.revokeObjectURL(u); resolve(v); };
    i.onload = () => end({ w: i.naturalWidth, h: i.naturalHeight }); i.onerror = () => end(null); i.src = u;
  });
  return drawn ? { ok: true, ...drawn } : { problem: "That link isn't a picture Foundry can show." };
}

// ------------------------------------------------------------------ summoning
// Pictures that can't be shown: none, the gray mystery figure, a paid module's file without that module, or one of
// our own creatures copied into the world before its file name was fixed.
const WRONG_FILES = ["bear-standing-growl-brown", "rhino-charging-gray", "dinosaur-trex-roaring-green", "mushroom-glowing-purple"];
function unusable(src) {
  if (!src || src === MYSTERY) return true;
  const paid = String(src).match(/^modules\/(dnd-[a-z0-9-]+)\//);
  return paid ? !game.modules.get(paid[1])?.active : WRONG_FILES.some((f) => src.endsWith(`/${f}.webp`));
}
const defaultFor = (c) => DEFAULT_ART[c] ?? null;
const defaultTexture = (src) => ({ texture: { src, scaleX: 1, scaleY: 1 }, randomImg: false });
// Some SRD creatures (Wolf, Owl, Cat, Skeleton...) are still marked "random picture" for the paid Monster Manual's set.
// Without it Foundry finds no pictures and shows the gray figure, though the creature has a picture of its own.
function fixedSrc(creature) {
  const { randomImg, texture } = creature.prototypeToken;
  if (!randomImg) return null;
  if (!unusable(texture.src)) return texture.src.includes("*") ? null : texture.src;
  return unusable(creature.img) ? null : creature.img;
}
const textureOf = (look) => {
  const scale = Math.clamp(Number(look.scale) || 1, 0.3, 3);
  return { texture: { src: look.src, scaleX: scale, scaleY: scale, anchorX: 0.5, anchorY: 0.5, fit: "contain", rotation: 0, tint: "#ffffff" }, ring: { enabled: false }, randomImg: false };
};

// The caster's pick for one use of the spell, kept by its options object between placing and creating the tokens.
const picks = new WeakMap();
async function pickLook(activity, profile, creature, options) {
  if (picks.has(options)) return picks.get(options);
  const pick = (async () => {
    if (!enabled() || !activity.actor) return null;
    await syncArt(activity.actor);
    return choose(creature, looksToUse(activity.actor, itemKey(activity.item), creatureKey(activity, profile, creature), creature.name));
  })().catch((err) => { console.warn(`${MODULE_ID} | Summon Art pick failed`, err); return null; });
  picks.set(options, pick);
  return pick;
}
async function choose(creature, looks) {
  if (!looks.length) return null;
  const chosen = looks.length > 1 ? await askLook(creature, looks) : [looks[0]];
  // A dead link would leave an empty token, so check before using it.
  const good = (await Promise.all(chosen.map(async (l) => ((await testLink(l.src, { ms: 6000 })).ok ? l : null)))).filter(Boolean);
  if (!good.length) ui.notifications.warn(`Summon Art: the picture saved for ${creature.name} couldn't be loaded, so the default is used.`);
  return good.length ? good : null;
}
async function askLook(creature, looks) {
  const cards = looks.map((l, i) => `<button type="button" class="cga-sa-pick" data-look="${i}" aria-label="${esc(l.name)}">${thumb(l.src)}<span>${esc(l.name)}</span></button>`).join("");
  let picked = null;
  await foundry.applications.api.DialogV2.wait({
    window: { title: `Which look? ${creature.name}`, icon: "fa-solid fa-paintbrush" }, classes: ["cga-summon-art"], position: { width: 460 }, rejectClose: false,
    content: `<div class="cga-sa-picks">${cards}</div>`,
    buttons: [{ action: "random", label: "Random", icon: "fa-solid fa-shuffle", callback: () => { picked ??= looks; } }, { action: "default", label: "First one", icon: "fa-solid fa-check", default: true }],
    render: (event, dialog) => dialog.element.querySelectorAll("[data-look]").forEach((b) => b.addEventListener("click", () => { picked = [looks[Number(b.dataset.look)]]; dialog.close(); }))
  }).catch(() => null);
  return picked ?? [looks[0]];
}

Hooks.once("ready", () => {
  if (!globalThis.libWrapper) return console.warn(`${MODULE_ID} | libWrapper missing: Summon Art is off`);
  const cls = "CONFIG.DND5E.activityTypes.summon.documentClass.prototype";
  // Ask before the creature is placed, and show the chosen picture while placing it.
  libWrapper.register(MODULE_ID, `${cls}.getPlacement`, async function (wrapped, token, profile, options = {}) {
    try {
      const creature = token.actor ?? token.parent;
      const looks = await pickLook(this, profile, creature, options);
      const c = creatureKey(this, profile, creature);
      if (looks) token = token.clone(textureOf(looks[0]));
      else {
        const src = originalOf(creature)?.src ?? token.texture.src;
        if (unusable(src) && defaultFor(c)) token = token.clone(defaultTexture(defaultFor(c)));
        else if (src !== token.texture.src) token = token.clone({ texture: { src } });
        else if (fixedSrc(creature)) token = token.clone({ texture: { src: fixedSrc(creature) }, randomImg: false });
      }
    } catch (err) { console.warn(`${MODULE_ID} | Summon Art preview failed`, err); }
    return wrapped(token, profile, options);
  }, "WRAPPER");
  libWrapper.register(MODULE_ID, `${cls}.getChanges`, async function (wrapped, creature, profile, options = {}, ...rest) {
    const changes = await wrapped(creature, profile, options, ...rest);
    try { dress(changes, creature, creatureKey(this, profile, creature), await pickLook(this, profile, creature, options)); }
    catch (err) { console.warn(`${MODULE_ID} | Summon Art failed`, err); }
    return changes;
  }, "WRAPPER");
});
// Steeds and the Secret Chest are linked: one actor is kept between castings, and Foundry changes its token picture along
// with its portrait. Remember what they looked like so removing the art brings that back.
const originalOf = (creature) => (creature.prototypeToken.actorLink ? creature.getFlag(MODULE_ID, "summonArtOriginal") ?? null : null);
function dress({ actorUpdates, tokenUpdates }, creature, c, looks) {
  const look = looks?.length ? looks[Math.floor(Math.random() * looks.length)] : null;
  const original = originalOf(creature), protoSrc = creature.prototypeToken.texture.src;
  if (look) {
    foundry.utils.mergeObject(tokenUpdates, textureOf(look));
    if (isVideo(look.src)) return;
    if (creature.prototypeToken.actorLink && !original) actorUpdates[`flags.${MODULE_ID}.summonArtOriginal`] = { img: creature.img ?? MYSTERY, src: protoSrc ?? MYSTERY };
    actorUpdates.img = look.src;
    return;
  }
  const fallback = defaultFor(c), src = original?.src ?? protoSrc, img = original?.img ?? creature.img;
  const useSrc = unusable(src) && fallback ? fallback : src, useImg = unusable(img) && fallback ? fallback : img;
  if (useSrc !== protoSrc) foundry.utils.mergeObject(tokenUpdates, useSrc === fallback ? defaultTexture(useSrc) : { texture: { src: useSrc } });
  else if (fixedSrc(creature)) foundry.utils.mergeObject(tokenUpdates, { texture: { src: fixedSrc(creature) }, randomImg: false });
  if (useImg !== creature.img) actorUpdates.img = useImg;
  if (original) Object.assign(actorUpdates, { "prototypeToken.texture.src": useSrc, [`flags.${MODULE_ID}.summonArtOriginal`]: null });
}

// ------------------------------------------------------------------ transformations (Wild Shape, Circle Forms, Polymorph...)
// dnd5e builds the transformed actor in one go, so the picture is picked before it starts and put on in its hook.
const formPicks = new WeakMap(); // the transformInto options -> { look, c }
let transforming = null; // the Transform activity being used
Hooks.once("ready", () => {
  if (!globalThis.libWrapper) return;
  const activityClass = CONFIG.DND5E.activityTypes.transform?.documentClass;
  if (activityClass?.prototype.transformActor) libWrapper.register(MODULE_ID, "CONFIG.DND5E.activityTypes.transform.documentClass.prototype.transformActor", async function (wrapped, ...args) {
    const before = transforming;
    transforming = this;
    try { return await wrapped(...args); } finally { transforming = before; }
  }, "WRAPPER");
  libWrapper.register(MODULE_ID, "CONFIG.Actor.documentClass.prototype.transformInto", async function (wrapped, source, settings, options = {}, ...rest) {
    // An actor that can't be transformed anyway is left to dnd5e to refuse, without asking anything first.
    if (!source || (!game.user.isGM && !game.settings.get("dnd5e", "allowPolymorphing"))) return wrapped(source, settings, options, ...rest);
    const pick = { c: sourceKey(source), look: null };
    try { pick.look = await pickForm(this, source, settings, transforming?.actor ?? null); } catch (err) { console.warn(`${MODULE_ID} | Form Art pick failed`, err); }
    formPicks.set(options, pick);
    const result = await wrapped(source, settings, options, ...rest);
    // dnd5e has no hook for an unlinked token (an NPC), so dress it afterwards. Going back restores what it looked like.
    try { if (this.isToken && result) await dressToken(result instanceof TokenDocument ? result : this.token, pick, source); } catch (err) { console.warn(`${MODULE_ID} | Form Art failed`, err); }
    return result;
  }, "WRAPPER");
});
async function pickForm(actor, source, settings, caster) {
  if (!enabled()) return null;
  await syncArt(actor);
  if (caster) await syncArt(caster);
  const c = sourceKey(source), self = caster ? home(caster) === home(actor) : settings?.preset === "wildshape";
  let looks = self ? looksToUse(actor, FORMS, c, source.name) : looksForCreature(actor, FORMS, c, source.name);
  if (!looks.length && caster && !self) looks = looksForCreature(caster, FORMS, c, source.name); // Animal Shapes on the party
  const chosen = await choose(source, looks);
  return chosen ? chosen[Math.floor(Math.random() * chosen.length)] : null;
}
// Only what dnd5e itself remembers and puts back when the creature changes back.
const formTexture = (look) => { const scale = Math.clamp(Number(look.scale) || 1, 0.3, 3); return { src: look.src, scaleX: scale, scaleY: scale, offsetX: 0, offsetY: 0, tint: "#ffffff" }; };
const formLook = (pick, src) => pick.look ?? (unusable(src) && defaultFor(pick.c) ? { src: defaultFor(pick.c), scale: 1 } : null);
Hooks.on("dnd5e.transformActor", (actor, source, data, settings, options) => {
  const pick = formPicks.get(options);
  if (!pick) return;
  try {
    foundry.utils.setProperty(data, `flags.${MODULE_ID}.${FORM_FLAG}`, pick.c);
    if (!pick.look && fixedSrc(source)) data.prototypeToken.texture.src = fixedSrc(source);
    const look = formLook(pick, data.prototypeToken?.texture?.src);
    if (look) foundry.utils.mergeObject(data.prototypeToken, { texture: formTexture(look), ring: { enabled: false } });
    const portrait = pick.look ?? formLook(pick, data.img);
    if (portrait && !isVideo(portrait.src)) data.img = portrait.src;
  } catch (err) { console.warn(`${MODULE_ID} | Form Art failed`, err); }
});
async function dressToken(token, pick, source) {
  const fixed = pick.look ? null : fixedSrc(source);
  if (fixed && fixed !== token._source.texture.src) await token.update({ "texture.src": fixed });
  const look = formLook(pick, token._source.texture.src);
  if (look) await token.update({ texture: formTexture(look), ring: { enabled: false } });
  const portrait = pick.look ?? formLook(pick, token.actor?.img);
  if (portrait && !isVideo(portrait.src)) await token.actor?.update({ img: portrait.src });
}
// A picture saved while transformed changes the current form.
async function updateForm(actor, c, look) {
  for (const a of game.actors) {
    const form = a.getFlag(MODULE_ID, FORM_FLAG);
    if (!a.isOwner || !form || !a.getFlag("dnd5e", "isPolymorphed") || home(a) !== actor) continue;
    const name = nameOf(form);
    if (!(form === c || (c === ANY ? !looksForCreature(actor, FORMS, form, name).length : name && nameOf(c)?.toLowerCase() === name.toLowerCase()))) continue;
    await a.update({ ...(isVideo(look.src) ? {} : { img: look.src }), prototypeToken: { texture: formTexture(look), ring: { enabled: false } } });
    const updates = a.getActiveTokens(true, true).map((t) => ({ _id: t.id, texture: formTexture(look), ring: { enabled: false } }));
    if (updates.length) await canvas.scene.updateEmbeddedDocuments("Token", updates);
  }
}

// A picture saved while the creature is already out changes the token too.
async function updatePlaced(actor, k, c, look) {
  if (k === FORMS) return updateForm(actor, c, look).catch((err) => console.warn(`${MODULE_ID} | updating the current form failed`, err));
  const updates = [];
  for (const t of canvas.scene?.tokens ?? []) {
    const s = t.actor?.flags?.dnd5e?.summon;
    const item = s?.origin && t.isOwner ? fromUuidSync(s.origin, { strict: false }) : null;
    if (!item || home(item.actor) !== actor || itemKey(item) !== k) continue;
    const activity = item.system.activities?.get(s.activity), base = game.actors.get(t.actorId);
    const tc = creatureKey(activity, activity?.profiles?.find((p) => p._id === s.profile), base);
    if (tc === c || (c === ANY && !looksFor(actor, k, tc).length)) updates.push({ _id: t.id, ...textureOf(look) });
  }
  for (const u of updates) delete u.randomImg;
  if (updates.length) await canvas.scene.updateEmbeddedDocuments("Token", updates).catch((err) => console.warn(`${MODULE_ID} | updating summoned tokens failed`, err));
}

// ------------------------------------------------------------------ what a character can summon
const summonsOf = (item) => [...(item.system?.activities ?? [])].filter((a) => a.type === "summon");
const canSummon = (item) => summonsOf(item).some((a) => a.profiles?.length);
const hasArt = (item) => canSummon(item) || transformsOf(item).length > 0;
// [{ k, name, img, rows: [{ c, name, img }], forms: [{ c, name, img }] }]
export async function listSummons(actor, only = null) {
  const groups = new Map();
  actor = home(actor);
  for (const item of actor.items) {
    if (!hasArt(item)) continue;
    const k = itemKey(item);
    if (only && k !== only) continue;
    const g = groups.get(k) ?? { k, name: k === "familiar" ? "Familiar" : k === FORMS ? "Wild Shape and other forms" : item.name, img: item.img, rows: new Map(), forms: new Map() };
    groups.set(k, g);
    for (const a of transformsOf(item)) {
      if (!g.rows.has(ANY)) g.rows.set(ANY, { c: ANY, name: "Any form I take", img: item.img });
      for (const p of a.availableProfiles ?? a.profiles) {
        const doc = p.uuid && !a.transform.mode ? fromUuidSync(p.uuid, { strict: false }) : null;
        if (doc) g.rows.set(lastPart(p.uuid), { c: lastPart(p.uuid), name: p.name || doc.name, img: picture(lastPart(p.uuid), doc.img) });
        else for (const f of await formsFor(a, p)) g.forms.set(f.c, f);
      }
    }
    if (k !== FORMS) for (const a of summonsOf(item)) for (const p of a.profiles ?? []) {
      if (byRating(a)) {
        if (!g.rows.has(ANY)) g.rows.set(ANY, { c: ANY, name: "Any form", img: item.img });
        for (const f of await formsFor(a, p)) g.forms.set(f.c, f);
      } else if (p.uuid) {
        const c = lastPart(p.uuid), doc = fromUuidSync(p.uuid, { strict: false });
        if (!g.rows.has(c)) g.rows.set(c, { c, name: p.name || doc?.name || item.name, img: picture(c, doc?.img) });
      }
    }
    for (const e of getArt(actor)) {
      if (e.k !== k || e.c === ANY || !e.looks.length || g.rows.has(e.c)) continue;
      const form = g.forms.get(e.c) ?? (g.rows.has(ANY) && nameOf(e.c) ? { c: e.c, name: nameOf(e.c), img: picture(e.c, e.looks[0].src) } : null);
      if (form) g.rows.set(e.c, form);
    }
  }
  return [...groups.values()].filter((g) => g.rows.size).map((g) => ({ ...g, rows: [...g.rows.values()], forms: [...g.forms.values()].filter((f) => !g.rows.has(f.c)).sort((x, y) => x.name.localeCompare(y.name)) }))
    .sort((x, y) => (y.k === FORMS) - (x.k === FORMS) || (y.k === "familiar") - (x.k === "familiar") || x.name.localeCompare(y.name));
}
const picture = (c, img) => (unusable(img) ? defaultFor(c) ?? MYSTERY : img);
async function formsFor(activity, profile) {
  const pack = game.packs.get("dnd5e.actors24");
  if (!pack) return [];
  let cr = Number(profile.cr);
  if (!Number.isFinite(cr)) cr = dnd5e.utils.simplifyBonus(profile.cr, activity.getRollData({ deterministic: true }));
  const types = new Set(profile.types ?? []), sizes = new Set(profile.sizes ?? []), without = [...(profile.movement ?? [])]; // movement: speeds the form may not have
  const index = await pack.getIndex({ fields: ["system.details.cr", "system.details.type.value", "system.traits.size", "system.attributes.movement"] });
  const speed = (e, m) => { const v = e.system?.attributes?.movement ?? {}; return Number(v.types?.[m] ?? v[m] ?? 0) > 0; };
  return index.filter((e) => e.type === "npc" && e.system?.details?.cr !== null && Number(e.system?.details?.cr ?? 99) <= cr && (!types.size || types.has(e.system?.details?.type?.value))
    && (!sizes.size || sizes.has(e.system?.traits?.size)) && !without.some((m) => speed(e, m)))
    .map((e) => ({ c: e._id, name: e.name, img: picture(e._id, e.img) }));
}

// ------------------------------------------------------------------ the window
const thumb = (src) => (isVideo(src) ? `<video src="${esc(src)}" muted loop autoplay playsinline></video>` : `<img src="${esc(src)}" alt="">`);
const STYLE = `
.cga-summon-art .cga-sa-intro { margin: 0 0 .5rem; }
.cga-summon-art .cga-sa-group { border: 1px solid var(--color-border, #7a7971); border-radius: 6px; padding: .5rem; margin-bottom: .6rem; }
.cga-summon-art .cga-sa-group > header { display: flex; align-items: center; gap: .5rem; font-weight: bold; font-size: 1.1em; }
.cga-summon-art .cga-sa-group > header img { width: 28px; height: 28px; object-fit: cover; border: 0; border-radius: 4px; flex: none; }
.cga-summon-art .cga-sa-row { border-top: 1px solid var(--color-border, #7a7971); margin-top: .45rem; padding-top: .45rem; display: grid; grid-template-columns: 56px minmax(0, 1fr); gap: .6rem; }
.cga-summon-art .cga-sa-now { width: 56px; height: 56px; }
.cga-summon-art .cga-sa-row img, .cga-summon-art .cga-sa-row video, .cga-summon-art .cga-sa-pick img, .cga-summon-art .cga-sa-pick video { object-fit: contain; width: 100%; height: 100%; border: 0; border-radius: 4px; }
.cga-summon-art .cga-sa-body { display: grid; gap: .35rem; }
.cga-summon-art .cga-sa-look { display: grid; grid-template-columns: 34px minmax(0, 1fr) auto auto; gap: .4rem; align-items: center; }
.cga-summon-art .cga-sa-look > div:first-child { width: 34px; height: 34px; }
.cga-summon-art .cga-sa-look label { display: flex; align-items: center; gap: .3rem; font-size: .85em; }
.cga-summon-art .cga-sa-look input[type=range] { width: 90px; }
.cga-summon-art .cga-sa-add { display: flex; gap: .35rem; }
.cga-summon-art .cga-sa-add input { flex: 1; min-width: 0; }
.cga-summon-art .cga-sa-add button, .cga-summon-art .cga-sa-look button { flex: none; width: auto; }
.cga-summon-art .cga-sa-note { font-size: .85em; opacity: .8; margin: 0; }
.cga-summon-art .cga-sa-msg { font-size: .9em; margin: 0; }
.cga-summon-art .cga-sa-msg:empty { display: none; }
.cga-summon-art .cga-sa-msg.bad { color: #ff9a92; }
.cga-summon-art.theme-light .cga-sa-msg.bad, .theme-light .cga-summon-art:not(.theme-dark) .cga-sa-msg.bad { color: #a3160c; }
.cga-summon-art .cga-sa-picks { display: grid; grid-template-columns: repeat(auto-fill, minmax(120px, 1fr)); gap: .5rem; }
.cga-summon-art .cga-sa-pick { display: grid; grid-template-rows: 96px auto; height: auto; padding: .4rem; white-space: normal; }
`;
let SummonArtApp = null;
Hooks.once("init", () => {
  const style = document.createElement("style");
  style.textContent = STYLE;
  document.head.append(style);
  SummonArtApp = class extends foundry.applications.api.ApplicationV2 {
    static DEFAULT_OPTIONS = { classes: ["cga-summon-art"], window: { icon: "fa-solid fa-paintbrush", resizable: true }, position: { width: 600, height: 620 } };
    constructor(actor, only, options = {}) {
      super({ ...options, ...(only && only !== "familiar" ? { position: { width: 600, height: "auto" } } : {}), id: `cga-summon-art-${actor.uuid.replaceAll(".", "-")}${only ? `-${only.replace("~", "")}` : ""}` });
      this.actor = actor; this.only = only; this.extra = new Set(); this.messages = new Map(); this.drafts = new Map();
    }
    get title() { return `${this.only === FORMS ? "Form Art" : "Summon Art"}: ${this.actor.name}`; }
    async _prepareContext() { return { groups: await listSummons(this.actor, this.only) }; }
    async _renderHTML({ groups }) {
      const canBrowse = game.user.can("FILES_BROWSE");
      if (!groups.length) return `<p>${esc(this.actor.name)} has nothing that summons or turns into a creature.</p>`;
      const off = enabled() ? "" : `<p class="cga-sa-msg bad">The DM has turned Summon Art off in this world, so the default pictures are used for now.</p>`;
      return `${off}<p class="cga-sa-intro">Paste a link to a picture (The Forge, Imgur, your own site). It's used every time you summon that creature or turn into it. Save more than one and you're asked which to use.</p>
        ${groups.map((g) => {
          const rows = [...g.rows, ...g.forms.filter((f) => this.extra.has(`${g.k}|${f.c}`))], left = g.forms.filter((f) => !this.extra.has(`${g.k}|${f.c}`));
          return `<section class="cga-sa-group"><header><img src="${esc(g.img)}" alt=""><span>${esc(g.name)}</span></header>
            ${rows.map((r) => this.row(g, r, canBrowse)).join("")}
            ${left.length ? `<div class="cga-sa-row"><span></span><select data-form="${esc(g.k)}" aria-label="Add a picture for one form"><option value="">Add a picture for one form only…</option>${left.map((f) => `<option value="${esc(f.c)}">${esc(f.name)}</option>`).join("")}</select></div>` : ""}</section>`;
        }).join("")}`;
    }
    row(g, r, canBrowse) {
      const looks = looksFor(this.actor, g.k, r.c), at = `data-k="${esc(g.k)}" data-c="${esc(r.c)}"`, id = `${g.k}|${r.c}`, msg = this.messages.get(id);
      return `<div class="cga-sa-row" ${at}><div class="cga-sa-now">${thumb(looks[0]?.src ?? r.img)}</div><div class="cga-sa-body">
        <div><strong>${esc(r.name)}</strong>${looks.length ? "" : ` <span class="cga-sa-note">default picture</span>`}</div>
        ${looks.map((l) => `<div class="cga-sa-look" data-id="${esc(l.id)}"><div>${thumb(l.src)}</div><input type="text" data-do="name" value="${esc(l.name)}" maxlength="40" aria-label="Name of this look"${l.site ? ` data-tooltip="Set on the Champions Guild website. Change or remove it there: the next import brings back the website's version."` : ""}>
          <label>Size <input type="range" data-do="scale" min="0.5" max="3" step="0.1" value="${Number(l.scale) || 1}" aria-label="Size on the map"><span>${(Number(l.scale) || 1).toFixed(1)}</span></label>
          <button type="button" data-do="remove" data-tooltip="Remove this picture" aria-label="Remove this picture"><i class="fa-solid fa-trash"></i></button></div>`).join("")}
        ${looks.length < MAX_LOOKS ? `<div class="cga-sa-add"><input type="text" data-do="link" value="${esc(this.drafts.get(id) ?? "")}" placeholder="${looks.length ? "Link to another picture" : "https://i.imgur.com/…"}" aria-label="Picture link for ${esc(r.name)}">
          ${canBrowse ? `<button type="button" data-do="browse" data-tooltip="Choose a file" aria-label="Choose a file"><i class="fa-solid fa-folder-open"></i></button>` : ""}
          <button type="button" data-do="add">Add</button></div>` : ""}
        <p class="cga-sa-msg ${msg?.bad ? "bad" : ""}" role="status">${esc(msg?.text ?? "")}</p></div></div>`;
    }
    _replaceHTML(html, content) {
      const top = content.scrollTop;
      content.innerHTML = html;
      content.style.overflowY = "auto";
      content.scrollTop = top;
      if (this.wired) return;
      this.wired = true;
      const where = (el) => { const row = el.closest("[data-k]"); return row && { row, k: row.dataset.k, c: row.dataset.c, id: `${row.dataset.k}|${row.dataset.c}`, look: el.closest("[data-id]")?.dataset.id }; };
      const change = (w, fn) => saveLooks(this.actor, w.k, w.c, fn(foundry.utils.deepClone(looksFor(this.actor, w.k, w.c))));
      content.addEventListener("click", async (ev) => {
        const b = ev.target.closest("button[data-do]"), w = b && where(b);
        if (!w) return;
        const input = w.row.querySelector("[data-do=link]");
        if (b.dataset.do === "add") await this.add(w, input.value, b);
        else if (b.dataset.do === "remove") { this.messages.delete(w.id); await change(w, (l) => l.filter((x) => x.id !== w.look)); this.render(); }
        else if (b.dataset.do === "browse") new foundry.applications.apps.FilePicker.implementation({ type: "imagevideo", callback: (path) => this.add(w, path, b) }).render({ force: true });
      });
      content.addEventListener("keydown", (ev) => { if (ev.key === "Enter" && ev.target.matches("[data-do=link]")) { ev.preventDefault(); this.add(where(ev.target), ev.target.value, ev.target.parentElement.querySelector("[data-do=add]")); } });
      content.addEventListener("input", (ev) => {
        if (ev.target.matches("[data-do=link]")) this.drafts.set(where(ev.target).id, ev.target.value);
        if (ev.target.matches("[data-do=scale]")) ev.target.nextElementSibling.textContent = Number(ev.target.value).toFixed(1);
      });
      content.addEventListener("change", async (ev) => {
        const t = ev.target;
        if (t.dataset.form) { if (t.value) { this.extra.add(`${t.dataset.form}|${t.value}`); this.render(); } return; }
        const w = where(t);
        if (w && t.dataset.do === "scale") await change(w, (l) => l.map((x) => (x.id === w.look ? { ...x, scale: Number(t.value) } : x)));
        if (w && t.dataset.do === "name") await change(w, (l) => l.map((x) => (x.id === w.look ? { ...x, name: t.value.trim() || "Look" } : x)));
      });
    }
    async add(w, text, button) {
      if (button.disabled) return;
      const say = (t, bad = false) => { this.messages.set(w.id, { text: t, bad }); const p = this.element?.querySelector(`.cga-sa-row[data-k="${CSS.escape(w.k)}"][data-c="${CSS.escape(w.c)}"] .cga-sa-msg`); if (p) { p.textContent = t; p.classList.toggle("bad", bad); } };
      const link = cleanLink(text);
      if (link.problem) return say(link.problem, true);
      button.disabled = true;
      say("Checking the picture…");
      const test = await testLink(link.src);
      button.disabled = false;
      if (!test.ok) return say(test.problem, true);
      const looks = foundry.utils.deepClone(looksFor(this.actor, w.k, w.c));
      if (looks.some((l) => l.src === link.src)) return say("That picture is already here.", true);
      looks.push({ id: foundry.utils.randomID(8), name: `Look ${looks.length + 1}`, src: link.src, scale: 1 });
      this.drafts.delete(w.id);
      this.messages.set(w.id, { text: test.w && Math.max(test.w, test.h) / Math.min(test.w, test.h) > 1.6 ? "Saved. It isn't square, so it may look small on the map; the size slider helps." : "Saved." });
      await saveLooks(this.actor, w.k, w.c, looks);
      this.render();
    }
  };
});
export function openSummonArt(actor, item = null) {
  if (!actor?.isOwner) return;
  syncArt(actor);
  return new SummonArtApp(home(actor), item ? itemKey(item) : null).render({ force: true });
}
Hooks.on("updateActor", (actor, changes) => {
  if (foundry.utils.getProperty(changes, `flags.${MODULE_ID}.${FLAG}`) === undefined) return;
  // Only another user's change: our own clicks redraw themselves, and a redraw here would drop the focus while typing.
  for (const app of foundry.applications.instances.values()) if (SummonArtApp && app instanceof SummonArtApp && app.actor === actor && !app.element?.contains(document.activeElement)) app.render();
});

// ------------------------------------------------------------------ where the paintbrush shows
function subject(app) {
  const doc = app.document;
  if (!enabled() && !game.user.isGM) return null;
  if (doc instanceof Actor && doc.type === "character" && doc.isOwner && home(doc).items.some(hasArt)) return { actor: doc, item: null, label: "Summon Art" };
  if (doc instanceof Item && doc.parent instanceof Actor && doc.isOwner && hasArt(doc)) return { actor: doc.parent, item: doc, label: itemKey(doc) === FORMS ? "Form Art" : "Summon Art" };
  return null;
}
// The main sheet only, not the small settings dialogs that edit the same actor or item.
const isMainSheet = (app) => (app.document instanceof Actor || app.document instanceof Item) && app.document.sheet === app;
Hooks.on("getHeaderControlsApplicationV2", (app, controls) => {
  const s = isMainSheet(app) ? subject(app) : null;
  if (!s || controls.some((c) => c.action === "cgaSummonArt")) return;
  controls.push({ action: "cgaSummonArt", icon: "fa-solid fa-paintbrush", label: s.label, onClick: () => openSummonArt(s.actor, s.item) });
});
Hooks.on("renderApplicationV2", (app, element) => {
  if (!isMainSheet(app)) return;
  const header = (app.element ?? element)?.querySelector?.(".window-header");
  if (!header) return;
  const s = subject(app), old = header.querySelector(".cga-summon-art-button");
  if (s) syncArt(s.actor);
  if (!s) return old?.remove();
  if (old) return;
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "header-control icon fa-solid fa-paintbrush cga-summon-art-button";
  btn.dataset.tooltip = s.label;
  btn.setAttribute("aria-label", s.label);
  btn.addEventListener("click", (ev) => { ev.preventDefault(); ev.stopPropagation(); const now = subject(app); if (now) openSummonArt(now.actor, now.item); });
  const before = header.querySelector('[data-action="toggleControls"]') ?? header.querySelector('[data-action="close"]');
  if (before) header.insertBefore(btn, before); else header.append(btn);
});
Hooks.on("dnd5e.getItemContextOptions", (item, options) => {
  if (!(item.parent instanceof Actor) || !item.isOwner || !hasArt(item) || (!enabled() && !game.user.isGM)) return;
  const label = itemKey(item) === FORMS ? "Form Art" : "Summon Art";
  options.push({ name: label, label, icon: '<i class="fa-solid fa-paintbrush"></i>', group: "action", callback: () => openSummonArt(item.parent, item) });
});

Hooks.once("ready", () => {
  const mod = game.modules.get(MODULE_ID);
  if (mod) mod.api = Object.assign(mod.api ?? {}, { summonArt: openSummonArt, getSummonArt: getArt, listSummons, cleanSummonLink: cleanLink, testSummonLink: testLink, syncSummonArt: syncArt, mergeSiteArt: mergeSite, artKey: canonKey });
});
