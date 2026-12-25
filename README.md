# Champions Guild Automation

Fixes and additions for **Coven's Automation Toolkit (CAT)** on Foundry v14 / dnd5e 6. Covers spells, class features
and items that CAT and its sources are missing or get wrong.

## Supported versions

| | Version |
| --- | --- |
| Foundry | 14.370 or newer (tested 14.370 and 14.371) |
| dnd5e | 6.1 or newer (tested 6.1.2) |
| midi-qol | 14.7 or newer (tested 14.7.1) |
| DAE | 14.6.10 or newer |
| CAT | 0.1.9 or newer (tested 0.1.10 and 0.1.11) |

lib-wrapper and socketlib are also needed. dnd5e 6.0 is no longer supported. The Forge runs Foundry 14.370.
**Export Data** on 14.371 marks the file so that 14.370 can import it.

## For DMs: install (once)

1. Foundry Setup screen → **Add-on Modules → Install Module** → paste the manifest URL at the bottom of this page
   into **Manifest URL** → Install.
2. Launch your world → **Manage Modules** → enable **Champions Guild Automation**.
3. A whispered chat message confirms it. The module puts itself at the **top of CAT's Automation Sources** list and,
   with the setting **Only Champions Guild automations** (on by default), switches the other automation sources off
   (midi-qol, Chris's Premades, Gambit's Premades, MISC), so Mass Apply only uses this module's automations. Their
   macros keep working for anything already applied. Turn the setting off to switch them back on as they were.
4. On each player character, click the **CAT shield** in the sheet's title bar → **Mass Apply / Update**.

Nothing happens to a character until someone clicks **Mass Apply** on it: no items filled in, no effects, no Hit Point
changes, no chat messages. From then on the module's rules (effects that follow armor, Hit Points that follow
Constitution items, Martial Arts and the like) look after it.

## Summon Art

Players can use their own pictures for their summons, familiars and Wild Shape forms. On the character sheet, click the **paintbrush** in
the title bar, paste a link straight to a picture (from The Forge or Imgur, for example) and click **Add**. From then on that creature
uses it. Save more than one and you're asked which to use when you summon it. DMs can open the same window to remove a
picture, or turn the feature off in the module settings. Pictures set on the website's Foundry art page arrive
with the character's Foundry file.

## Reporting a bug

Something on a character sheet not working right? Open it (a feature, spell, weapon, magic item, feat, anything) and
click the **bug icon** in its title bar, or right-click it on the character sheet → **Report Bug**. Say what you
expected to happen and what actually happened, then **Send Report**. It goes to the Champions Guild website with the
item's automation details, the game's module versions and recent errors, so we can find and fix it. If the site
can't be reached, the report is whispered to the GM instead.

## Characters from the Champions Guild website

The website's **Download for Foundry** file lists what a character has, but its items carry no rules data.

1. Make a blank Player Character, right-click it → **Import Data** → pick the file.
2. Click the CAT shield → **Mass Apply / Update**, as for any other character. Before CAT applies the automations,
   the module fills the items in from the dnd5e 2024 compendium. Nothing is filled in before that click.

The fill-in covers:

- **Classes**: scale values, such as sorcery points and rage uses.
- **Items**: the activities, uses and effects of features, species traits, feats, spells and gear. Weapons and armor
  are matched by base item too, so a "Longsword +1" works.
- **Picks the site keeps as text**: Metamagic, Eldritch Invocations, Fighting Style and Weapon Mastery.
- **Species**: the lineage (for example a Goliath's Fire's Burn) and species resistances.
- **Magic items**: names like "Vicious Longsword" and "Mariner's Chain Mail" are matched to the book items.
- **Unarmed Strike**: added if the character has none.

### From code

The quest importer in Session Stats (Prepare Session) does both steps itself. Any module or macro can, for a GM:

```js
const api = game.modules.get("champions-guild-automation").api;
await api.makePlayable(actor); // fill in, Mass Apply, and what Mass Apply made along the way
await api.prepare(actor);      // the fill-in only
await api.fillAdded(actor);    // website items added since (refreshed consumables), nothing else
```

`makePlayable` resolves to `{ prepared, massApplied, leftovers, reason }`. When `massApplied` is false (CAT is off or still
loading), the character is filled in and still needs a click on **Mass Apply / Update**.

## For DMs: after an update

1. Foundry Setup screen → Add-on Modules → **Update** (or "Update All").
2. Launch your world. A whispered message lists the old and new version.
3. On each character, click the CAT shield → **Mass Apply / Update**. Items with a newer fix show as "Out of date".

Mass Apply keeps each character's own item names, descriptions, prepared spells and remaining uses. It replaces the
mechanics: activities, effects and macros. It **does** overwrite any hand edits a DM made to those mechanics. CAT
keeps backups on the actor (the CAT shield → Backups).

## What's fixed

See [CHANGELOG.md](CHANGELOG.md).

## Manifest URL

```
https://github.com/JoshuaRogers057/champions-guild-automation/releases/latest/download/module.json
```

Report broken automations: <https://github.com/JoshuaRogers057/champions-guild-automation/issues>
