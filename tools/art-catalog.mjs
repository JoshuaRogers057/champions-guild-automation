// Lists everything a character can summon or turn into, from src/packs and the dnd5e creatures, for Summon Art:
//
//   scripts/summon-aliases.js      other identifiers of the same item ("bigbys-hand" is "arcane-hand"), so a picture
//                                  belongs to the item whatever name it came in under
//   docs/foundry-art-catalog.json  what the website's Foundry art page offers. Copy it to
//                                  YumBlazor/Services/FoundryArt/foundry-art-catalog.json in CGTEST after a change.
//
// Run with Foundry's Electron as Node, like build.mjs (see tools/build.ps1). The dnd5e system's packs must not be open.
import { createRequire } from "module";
import fs from "fs";
import os from "os";
import path from "path";
import { fileURLToPath } from "url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const FOUNDRY_APP = process.env.FOUNDRY_APP || "E:/Foundry/Foundry Virtual Tabletop/resources/app";
const DND5E = process.env.DND5E || "C:/Users/roger/AppData/Local/FoundryVTT/Data/systems/dnd5e";
const { ClassicLevel } = createRequire(path.join(FOUNDRY_APP, "package.json"))("classic-level");
const FAMILIARS = new Set(["find-familiar", "wild-companion", "pact-of-the-chain", "investment-of-the-chain-master"]);
const slug = (s) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/['’‘"]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const last = (uuid) => String(uuid).split(".").pop();

// The creatures: dnd5e's two SRD packs (read from a copy, a pack can only be open once) and our own.
const creatures = new Map();
for (const pack of ["monsters", "actors24"]) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "cga-cat-"));
  fs.cpSync(path.join(DND5E, "packs", pack), tmp, { recursive: true });
  fs.rmSync(path.join(tmp, "LOCK"), { force: true });
  const db = new ClassicLevel(tmp, { valueEncoding: "json" });
  await db.open();
  for await (const [k, v] of db.iterator()) if (/^!actors!/.test(k) && v.type === "npc") creatures.set(v._id, { c: v._id, name: v.name, cr: v.system.details?.cr ?? null, type: v.system.details?.type?.value ?? "", size: v.system.traits?.size ?? "", pack });
  await db.close();
  fs.rmSync(tmp, { recursive: true, force: true });
}
const read = (f) => JSON.parse(fs.readFileSync(f, "utf8"));
const files = (d) => fs.readdirSync(path.join(ROOT, "src/packs", d)).filter((f) => f.endsWith(".json")).map((f) => read(path.join(ROOT, "src/packs", d, f)));
for (const a of files("summons")) creatures.set(a._id, { c: a._id, name: a.name, pack: "cga" });

// Forms for a profile picked by challenge rating: every level's profiles together, so players can plan ahead.
const number = (cr) => { const n = Number(cr); return Number.isFinite(n) && String(cr ?? "").trim() !== "" ? n : null; };
function formsFor(profile) {
  const cr = number(profile.cr) ?? 0, types = new Set(profile.types ?? []), sizes = new Set(profile.sizes ?? []);
  return [...creatures.values()].filter((x) => x.pack === "actors24" && x.cr !== null && x.cr <= cr && (!types.size || types.has(x.type)) && (!sizes.size || sizes.has(x.size)));
}

const groups = new Map(), aliases = {};
for (const item of [...files("spells"), ...files("features"), ...files("items")]) {
  const acts = Object.values(item.system?.activities ?? {});
  const summons = acts.filter((a) => a.type === "summon" && a.profiles?.length);
  const forms = acts.filter((a) => a.type === "transform" && a.transform?.mode !== "form" && a.profiles?.length);
  if (!summons.length && !forms.length) continue;
  const id = item.system.identifier, others = [...new Set([...(item.flags?.cat?.automation?.aliases ?? []), slug(item.name)])].filter((x) => x && x !== id);
  for (const other of others) aliases[other] = id;
  const k = forms.length ? "~forms" : FAMILIARS.has(id) ? "familiar" : id;
  const g = groups.get(k) ?? { k, name: k === "~forms" ? "Wild Shape and other forms" : k === "familiar" ? "Familiar" : item.name, from: [], rows: new Map(), forms: new Map() };
  groups.set(k, g);
  const source = { ids: [id, ...others], rows: [], forms: [], any: false };
  for (const a of forms.length ? forms : summons) for (const p of a.profiles) {
    if (forms.length || a.summon?.mode === "cr") {
      source.any = true;
      for (const f of formsFor(p)) { g.forms.set(f.c, f.name); source.forms.push(f.c); }
    } else if (p.uuid) {
      const c = last(p.uuid), known = creatures.get(c);
      if (!known) console.warn(`unknown creature ${c} in ${item.name}`);
      g.rows.set(c, p.name || known?.name || item.name);
      source.rows.push(c);
    }
  }
  source.rows = [...new Set(source.rows)]; source.forms = [...new Set(source.forms)];
  g.from.push(source);
}
const catalog = { groups: [...groups.values()].map((g) => ({ k: g.k, name: g.name, from: g.from.map((s) => ({ ids: s.ids, any: s.any, rows: s.rows, forms: s.forms })),
  names: Object.fromEntries([...g.forms, ...g.rows].sort((a, b) => a[1].localeCompare(b[1]))) })).filter((g) => g.from.some((s) => s.any || s.rows.length))
  .sort((a, b) => (b.k === "~forms") - (a.k === "~forms") || (b.k === "familiar") - (a.k === "familiar") || a.name.localeCompare(b.name)) };
fs.writeFileSync(path.join(ROOT, "docs/foundry-art-catalog.json"), JSON.stringify(catalog, null, 1) + "\n");
const known = [...groups.values()].flatMap((g) => g.from.map((x) => x.ids[0])).sort();
fs.writeFileSync(path.join(ROOT, "scripts/summon-aliases.js"), "// Other identifiers of the items that summon or transform (generated by tools/art-catalog.mjs; see summon-art.js).\nexport const ART_ALIASES = "
  + JSON.stringify(Object.fromEntries(Object.entries(aliases).sort()), null, 2) + ";\n// Every item that summons or transforms.\nexport const ART_ITEMS = " + JSON.stringify([...new Set(known)]) + ";\n");
console.log(`${catalog.groups.length} groups, ${catalog.groups.reduce((n, g) => n + Object.keys(g.names).length, 0)} creature rows, ${Object.keys(aliases).length} aliases`);
