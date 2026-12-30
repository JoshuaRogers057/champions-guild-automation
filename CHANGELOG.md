# Changelog

Each fix lists the CAT automation version on the item (`flags.cat.automation.version`). Bump it whenever the
item changes, so DMs see it as "Out of date".

## 0.60.9

- **Critical hits double every extra damage die**, not only the weapon's. Flat bonuses (Rage, Dueling, Great Weapon Master ...)
  still don't double, and your critical damage setting is followed. Works without Mass Apply.
  - **Smites**: Searing, Shining, Blinding, Banishing, Thunderous, Wrathful and Staggering Smite never doubled. Divine Smite
    did. A smite cast from the sheet right after a critical hit doubles too, not only one picked in the Paladin's Smite
    prompt. Searing Smite's burn on later turns doesn't.
  - **Hex**, **Hunter's Mark**, Bestow Curse and Conjure Minor Elementals.
  - Sneak Attack, Divine Strike, Primal Strike, Divine Fury, Frenzy, Brutal Strike, maneuvers, Psionic Strike, Hand of Harm,
    Elemental Epitome, Lunar Form, Dreadful Strikes, Dread Ambusher, Colossus Slayer, Eldritch Smite, Lifedrinker and Charger.
  - Arcane Jolt, Lightning Launcher, Firepower, Pull of Death, Polar Strikes, Dreaded Necrosis and Arcane Shot.
  - Mace of Disruption's 2d6 and the Blood Amulet's 2d10.
  - Not doubled: Arcane Firearm and Power from Beyond (a bonus equal to a number rolled) and Alchemical Eruption (not the
    attack's damage).
- **Periapt of Wound Closure** doubles the Hit Points from **any** Hit Point Die, not only on a Short Rest: Bloodlust's Sanguine
  Feast, Durable, Healer's Battle Medic, Light Bringer's Sun's Healing, Necromancy Adept's Life Manipulation, Simbul's
  Synostodweomer, Wither and Bloom and Arcane Vigor. It doubles everything the dice restore, modifier included, as on a Short
  Rest (Arcane Vigor only doubled the dice). The creature that heals must wear it and be attuned.
  - Mass Apply: Arcane Vigor (1.1.1), Wither and Bloom (1.0.1), Durable (1.0.1), Healer (1.1.1). The rest works without it.

## 0.60.8

- **Weapon spells and features pick a weapon in a window** (Sacred Weapon, Shillelagh, Magic Weapon, Elemental Weapon, the
  Helm of Brilliance and others like them) instead of asking for a weapon dragged into chat. It lists the equipped weapons
  that qualify; click one and it's done. With only one, there's no window. With none, it says so and spends nothing. Magic
  Weapon and Elemental Weapon on a targeted ally list the ally's weapons. Pact of the Blade keeps its own window.
- **Rage**, and other features that only affect their user, go on by themselves. With midi-qol's "Auto apply item effects"
  off they only put a button in chat. Rage no longer asks "Expend" or "Extend": it does whichever fits.
- **"Until the start / end of the turn" effects end on time**, also on copies players already have.
  - **Evasive Footwork** (1.1.1) kept its AC a round too long. It ends at the start of your next turn, and a second use
    replaces the first.
  - Others written as "a round, then your next turn" (Shield, Guiding Bolt, Command ...) could last up to a round too long.
  - "Until the end of this turn" (Steady Aim, Shadow Step, Moonlight Step, Feinting and Lunging Attack ...) lasted until
    the end of the next one.
- **Spirits from Beyond** (1.0.1): every spirit rolls its own dice, and Beloved and Sharpshooter add Charisma, however the roll
  is started. From the sheet they rolled a flat 1. The save DC always uses Charisma. Shade's invisibility also ends when
  the creature deals damage.
- **Superior Magic Resistance** (new): Advantage on saves against spells and magical effects, and spell attacks against it
  have Disadvantage. For any monster with the feature, and for a character who is given it, without Mass Apply.
- **Preserve Life** (1.0.1) spends a use of Channel Divinity.
- **Healing Touch** of the celestial Vestige Companion adds Charisma on a companion dragged onto the scene too, not only a
  freshly summoned one. The same for the Steel Defender's Repair and the Eldritch Cannon's Protector (Intelligence).
- **Prayer of Healing** (1.1.0) heals 2d8, +1d8 per slot level above 2, with nothing added.
- **Elemental Weapon** (1.0.1) adds its bonus to attack rolls only, not to damage.
- **Blade Ward** (1.0.1): the effect's description was Blur's ("Disadvantage"). It only ever subtracted 1d4, and still does.

## 0.60.7

- **For the quest importer in Session Stats.** Other modules can now make a website character playable from code, with no
  window and no clicks: `api.makePlayable(actor)` gets the character ready, runs CAT's Mass Apply and applies what Mass Apply
  made along the way. `api.prepare(actor)` is the first step by itself. `api.fillAdded(actor)` fills in and automates website
  items added later (a refreshed set of consumables) without applying anything else again. Nothing changes for a DM who
  clicks Mass Apply.

## 0.60.6

- **Areas that only matter once** are taken off the map by themselves, a moment after the saves are done and the effects are
  on. The effects and Concentration stay. Works without Mass Apply.
  - **Symbol** (2.0.1), all six effects. The area no longer lingers for 10 minutes, so whoever comes in later isn't affected.
    "Set Off Glyph" can place it again. Areas left by 0.60.5 are removed when the world loads.
  - Calm Emotions, Confusion, Disruptive Tune, Faerie Fire, Fear, Festering Blast, Hypnotic Pattern, Sleep, Slow, Sunbeam and
    Weird, which kept theirs for the whole duration.
  - Instantaneous spells (Fireball, Cone of Cold ...), and breath weapons and the like, whatever midi-qol's own setting is.
  - Areas that keep working stay until they end: Web, Cloudkill, Darkness, Spirit Guardians, walls, Ice Storm's Difficult
    Terrain ...

## 0.60.5

- **Wall of Force** (2.0.0) really is a wall now. Before, it only put a template down.
  - **Placing it.** Casting asks for the form: a **dome** or **globe** (10 or 5 ft radius), an **upright wall** (up to 100 ft
    long and 10 ft high, 50 by 20, 30 by 30, 20 by 50 or 10 by 100) or a **level sheet** clicked together from up to ten
    10-ft panels, each sharing an edge with another. Then click it into place, starting within 120 ft. You can set its
    elevation. Cancelling spends nothing.
  - **Creatures in the way** are pushed to the side the caster picks.
  - **It blocks movement**, at its own height: a flyer can pass over it. A dome's roof, a globe's roof and floor and a level
    sheet stop going up or down. Sight and light pass, because the wall is Invisible. Teleporting past it works.
  - **It blocks attacks, spells and touch**, whatever midi-qol's wall settings are. A target wholly behind it is refused
    before an action or a slot is spent. Areas miss the creatures it shields. Shots over or around it still work.
  - **Disintegrate** can be aimed at it and destroys it. Damage and **Dispel Magic** (1.0.1) don't affect it.
  - A wall made by a player's character is drawn for everyone. One made by the GM's creature is drawn for the GM only, until
    an attack or spell runs into it.
  - It goes when Concentration ends. Copies already on characters work without Mass Apply, but ask one extra question first.
- **Counterspell** (1.0.1) asks when it should: a creature on the other side starts casting a spell with Verbal, Somatic or
  Material components, within 60 ft and in sight. It no longer comes up when you're hit by an attack.
  - Only creatures that could cast it are asked: prepared (or from a feature, such as a Mage's Protective Magic), a level 3+
    slot or use left, a Reaction left, not Incapacitated. The prompt closes by itself after 30 seconds.
  - A failed Constitution save stops the spell before anything happens. The action is wasted, the spell slot isn't. Uses of an
    item or a monster's feature are. Concentration on an earlier spell stays. A Counterspell can itself be countered.
  - Players aren't told which spell it is; the GM is. A spell cast from a magic item needs no components, so nobody is asked
    (a scroll still needs its Verbal and Somatic parts). Works without Mass Apply.
- **Misty Step** and every other teleport keep the token facing the way it was. Copies from the system's own compendium now
  ask for the place too, instead of only leaving a Teleport button in chat.
- **Cloud's Jaunt** (Goliath) teleports: click a space within 30 ft. It also works from a text-only "Giant Ancestry" feature
  with Cloud picked.
- **Symbol** (2.0.0) is rebuilt.
  - **Inscribe Glyph** asks for the effect and what sets it off, then click its place. Only the caster and the GM see it.
  - **Setting it off:** the GM is asked when a creature steps on it. The GM and the caster can also do it from the chat card,
    or the caster with **Set Off Glyph** on the spell.
  - Every creature within 60 ft saves at once, and for 10 minutes so does each one that enters or ends its turn there, once
    per turn. Walls stop it. The area is marked on the map; no light is added.
  - **Discord** now gives Disadvantage on attack rolls and ability checks. **Sleep** ends when the creature takes damage.
    **Fear** counts while the glyph is in sight, and chat reminds the creature to move 30 ft away each turn.
  - Shaking a sleeper awake, and dispelling or breaking the glyph, stay by hand (delete the effect or the drawing).
  - A copy already on a character gets the new version by itself when its glyph is set off, or with Mass Apply.
- **Pact of the Blade** (Warlock; 2.0.0) is rebuilt. Before, it only gave a card to drop a weapon on.
  - Using it asks what to bond with: any Simple or Martial Melee weapon, **conjured** into the inventory and equipped, or a
    **magic weapon** the Warlock carries. A new bond ends the old one, and a conjured weapon disappears.
  - The weapon's own attack uses **Charisma** when that's better than Strength or Dexterity, with proficiency. It used to be a
    second attack on the weapon, with the character's main spellcasting ability.
  - Each hit asks for the damage type: the weapon's own, Necrotic, Psychic or Radiant. Or pick one to use every time. Using
    the feature again can change that or end the bond, without a Bonus Action.
  - The bond ends when the Warlock dies. Leaving the weapon more than 5 ft away for a minute stays by hand (End the bond).
  - Works without Mass Apply. Weapons bonded before keep working; bond again to drop their extra "Spellcasting Attack".
- **Eldritch Smite** and **Lifedrinker** (1.2.0; Mass Apply) only work with the pact weapon now, not any weapon. Eldritch Smite
  asks whether to knock the target Prone.

## 0.60.4

- **Invoke Duplicity** (Trickery Cleric; 2.0.0) is rebuilt on the 2024 rules:
  - **No Concentration.** It lasts 1 minute, and ends early when the cleric dismisses it, is Incapacitated or drops to 0.
  - **The illusion isn't a token any more.** It's intangible and doesn't occupy its space, so nothing can target or damage
    it and it has no turn. It's the cleric's own picture, tinted and see-through, drawn on the map for everyone who can see
    that space. Nothing is added to the scene: its place is one small setting on the cleric's effect.
  - Using the feature asks where the illusion appears (click a space within 30 ft). Using it again opens a menu: **Move it**
    (Bonus Action, 30 ft, within 120 ft of the cleric) or **Dismiss it** (no action). Neither spends a Channel Divinity use.
  - **Spells reach from the illusion's space.** A target that's out of the cleric's reach but not the illusion's just works
    (Inflict Wounds, Cure Wounds, Word of Radiance ...), and chat says so. A ranged spell attack comes from the illusion
    when that avoids the Disadvantage of an enemy beside the cleric. Thunderclap and similar ask which space to use.
  - Advantage when the cleric and the illusion are both within 5 ft of the target, unless the target is Blinded.
  - A brighter icon. Copies already on characters work the new way without Mass Apply; it updates their icon and text.
    Duplicate tokens left by the old version are removed when the GM loads the world.
- **Trickster's Transposition** (2.0.0): you're asked when you create the illusion, it's in the menu when you move it, and
  its own button swaps right away. It won't put you on top of a creature standing in the illusion's space.
- **Improved Duplicity** (1.1.0): the cleric gets the Advantage near the illusion too, not only allies. The healing can
  go to the cleric from any distance and to a creature at 0 Hit Points, and lists only creatures missing Hit Points.
- **Thunderclap** and **Arms of Hadar** (1.0.1; run Mass Apply) no longer target the caster.

## 0.60.3

- **Arcane Ward** (2.0.0; run Mass Apply) is rebuilt on the 2024 rules, replacing midi-qol's sample macro:
  - **The ward stops the damage.** Before, the same damage hit the ward and the character, and a hit that dropped the
    character to 0 ignored the ward. Now the ward takes it first (before Temporary Hit Points, after Resistances and
    Vulnerabilities) and only what's left over reaches the character. This covers attacks, spells, damage typed on the
    token and the damage tools; setting Hit Points to a number doesn't touch the ward. midi-qol's Undo gives the ward its
    Hit Points back.
  - **Casting an Abjuration spell with a spell slot creates the ward**, or restores twice the slot's level if it's up.
    Cantrips, rituals and castings without a slot don't. The Create Ward button is gone.
  - **Restore Ward** asks which spell slot to expend, showing the slots left and the Hit Points each restores.
  - The ward lasts until a Long Rest, even at 0 Hit Points. Its Hit Points are the feature's uses on the sheet.
- **Projected Ward** counts all the damage, including what goes past 0 Hit Points, needs the Abjurer to see the creature,
  and is asked before Death Ward and similar features are spent.
- **Spell Resistance** (Abjurer 14) is counted before the ward, and no longer halves damage the character already resists.
- **Auras no longer stutter the game** when a Paladin (or anyone near one) moves. No Mass Apply needed:
  - **Aura of Protection** is worked out when a saving throw is rolled, instead of being an effect added to and removed
    from everyone who walks in and out. The roll shows it ("+ 4[Aura of Protection]"), Death and Concentration saves
    included. The effect icon is gone, and the save numbers on the sheet no longer include it. Old Aura of Protection
    effects are removed when the GM loads the world.
  - The auras that change the sheet (Courage, Devotion, Warding, Alacrity, Elemental Shielding, Holy Avenger, Fortified
    Position ...) are still effects, but one scan handles them all and sends every change as a single update, without the
    floating "+(Aura of Courage)" text.
- Damage reductions work out correctly when the damage is more than the creature's Hit Points, so features that trigger
  on dropping to 0 aren't skipped or spent by mistake.
- **Features that let you choose how much to spend now ask.** midi-qol always spent the least without asking. Lay On
  Hands, Warrior of the Gods, Font of Magic, Wand of Fireballs, Wand of Magic Missiles and every other item built this
  way ask for the points, dice, charges or slot level first. Closing the dialog spends nothing. No Mass Apply needed.
- **Lay On Hands**: the amount starts at, and can't go over, the Hit Points the target is missing. **Remove Poison** now
  ends the Poisoned condition (it spent the 5 points and left it).
- **Find Steed** (2.0.0; run Mass Apply) is one action that always asks for the slot level and the steed's type. The
  steed arrives with full Hit Points and, from a level 4+ slot, a 60 ft Fly Speed. A new steed replaces the old one, and
  a steed at 0 Hit Points disappears. Faithful Steed's free casting asks only for the type.
- **Reactions that have nothing to do with being hit** (Feather Fall, Counterspell, Slow Fall, Cutting Words, Flash of
  Genius ...) are no longer offered when an attack hits. Shield and the like still are.
- **Font of Inspiration**: a Short Rest restores all Bardic Inspiration, not only a Long Rest. Trading a slot asks which
  one, and is refused when Bardic Inspiration is full.
- **Bloodlust** (1.1.0; run Mass Apply): **Sanguine Feast** also has its own button on the feat, once per turn, besides
  the question after a hit on a Bloodied creature. The Hit Die card says that a 1 or 2 counts as 3.
- **Driftglobe** (2.0.0; run Mass Apply): **Light**, **Daylight** (once per dawn), **Float** and **Put Out the Light**.
  Light and Daylight replace each other.
- **Hag Eye** (2.0.0; run Mass Apply): casts **Darkvision** and **See Invisibility** on the wearer, one charge each.
- **Weapons of Wounding, Life Stealing and Vicious weapons** work for every weapon type, from the website, the
  compendium or renamed by hand (they only knew the swords). No Mass Apply needed:
  - **Wounding**: 2d6 Necrotic damage, added once, and the Constitution save. A wounded creature can't regain Hit Points
    by any means, Hit Dice included, until it makes the save at the end of its turn.
  - **Vicious**: 2d6 of the weapon's own type on every hit, not doubled up when the weapon already has it built in.
  - **Life Stealing**: only on a 20 on the d20 (it was any Critical Hit), not against Constructs or Undead. The Temporary
    Hit Points match the Necrotic damage dealt after Resistance.
- **Martial Arts** (1.4.0; run Mass Apply): a **Bonus Unarmed Strike** button (Bonus Action) that opens the Unarmed
  Strike. It's refused in armor or with a Shield. A Versatile Monk weapon used two-handed rolls the Martial Arts die or
  its own two-handed die, whichever is bigger; it rolled one size too high (1d12 at level 11).
- **Elemental Fury, Blessed Strikes, Primal Order, Divine Order** (run Mass Apply): a character from the website had the
  pick only as text, so Potent Spellcasting, Primal Strike or Divine Strike never did anything. Mass Apply now adds the
  picked option, also to characters imported earlier, and says so when nothing was picked.
  - **Primal Strike** and **Divine Strike** (1.2.0) work on your own turn only, not on Opportunity Attacks.
  - **Improved Elemental Fury** (1.1.0) with Potent Spellcasting: Druid cantrips with a range of 10 ft or more reach 300 ft
    further.
- **Staffs** (run Mass Apply): every magic staff is a weapon you can attack with like a Quarterstaff. Ones imported
  earlier as plain equipment (Staff of Striking, Withering, Thunder and Lightning, the Python, Skulls, Continual Flames)
  are turned into the weapon. The Staff of the Python has a Quarterstaff's damage (dnd5e's has none).
  - **Staff of Birdcalls** and **Staff of Flowers** (1.1.0) have a button that spends a charge, with the d20 for the last one.
  - **Staff of Skulls** (1.1.0) is a weapon.

## 0.60.2

- **Animated Shield** (new, 1.0.0; run Mass Apply): **Animate Shield** (Bonus Action, while holding and attuned to the
  shield) makes it hover for 1 minute. It still gives its AC, and the hands are free: midi-qol's "no Two-Handed or
  off-hand attacks with a shield" rule lets those attacks through while it's animated. **End Animation** (Bonus
  Action) ends it early. It also ends if the wielder is Incapacitated or dies, or unequips the shield or loses the
  attunement. A shield that isn't animated still blocks Two-Handed and off-hand attacks as before.

## 0.60.1

- **Tactical Mind**: the GM's "Did Tactical Mind change it from a failure into a success?" card is private to the GM.
  It was whispered to the GM but made on the player's client, and Foundry shows a whisper to whoever made it, so the
  player saw it and its answer. The GM's client makes it now. A GM must be online for the card to appear.
- **Warding Flare** also asks when an attack targets one of the cleric's allies (or the cleric), whoever makes it,
  e.g. a neutral creature. It still asks for any attack roll by a hostile creature within 30 ft, and still doesn't ask
  when an ally attacks an enemy.

## 0.60.0

- **Find Familiar** asks everything in **one dialog**: the form (normal forms, Pact of the Chain special forms, and
  Skeleton or Zombie with the Necromancy Spellbook), the creature type (Celestial, Fey or Fiend, or Undead for a
  Necromancer) and whether to cast it as a ritual or with a slot. dnd5e's own summon dialog no longer comes first.
- **Sword of Sharpness** (any variant, e.g. Longsword of Sharpness): a 20 on the d20 also works with no target
  selected. The extra 14 Slashing is added and the chat says to give the creature hit 1 Exhaustion level. Targeted
  attacks work as before.
- **Shadow Sorcerer, Eyes of the Dark / Power of Shadow**: you see through the Darkness of your own spells, so stepping into
  it no longer Blinds you (others still are). Darkvision 120 ft and Blindsight 10 ft are checked and unchanged.
- **Jump** (1.2.0) gives a **30 ft jump speed** for 1 minute. Move with the **Jump** movement action: a jump of up
  to 30 ft costs a third of its distance (30 ft for 10 ft of movement), once on each of the creature's turns in
  combat. A longer jump, or a second one that turn, is refused. The sheet shows the 30 ft.
- **Nick** weapon mastery: after an Attack action attack with a Light weapon whose Nick mastery you have, you're asked
  whether to make the Light extra attack now with another Light weapon you have equipped (you pick which). It's made
  as part of the Attack action (your Bonus Action stays free), against the same target, without your ability
  modifier to damage unless it's negative or you have Two-Weapon Fighting. Once per turn.
- **Spiritual Weapon** (1.1.0): the spectral force has a 20 ft speed (flying, hovering), and its action is a plain
  **Attack** (it was "Move and Attack"). As the Bonus Action on later turns, drag it up to 20 ft, then Attack.
- **Moonbeam** (1.1.0): while it lasts you have a **Move Moonbeam** feature, added to your favorites. As a Magic
  action on a later turn, click where the beam goes (up to 60 ft). A creature it moves into makes the Constitution
  save. A creature now makes the beam's save **once per turn**: it used to roll two or three times for one move.
- **Mordenkainen's Faithful Hound** (1.2.0): moving or dismissing the hound no longer opens the spell's cast dialog.
  While the hound lasts you have a **Move Hound** feature in your favorites that just moves it. It goes away with the spell.
- **Spell scrolls** cast their spell. A scroll from the website, such as "Spell Scroll: Healing Word", arrived as a
  plain Spell Scroll that did nothing. **Mass Apply** remakes it from the spell (the CGA version when there is one) the
  way dnd5e makes scrolls: it casts with the scroll's save DC and attack bonus, spends no slot, and is used up when
  read. Its quantity and container are kept.
- **Staffs** (Staff of Healing, Staff of Fire and the other spell staffs) are **weapons**: a Quarterstaff you can hit
  with, with its **charges** (recovering at dawn) and an action for each spell it casts, spending charges and no slot.
  A website import brought them in as equipment that only described the spells; **Mass Apply** now swaps them for the
  CGA staff. (A matching website change exports staffs as weapons.)
- **Guided Strike** (War Domain): the prompt shows the attack roll and that it missed, not the target's AC, and there
  is no prompt on a natural 1.
- **Warding Flare** (1.1.1, Light Domain) asks only when a **hostile** creature within 30 ft makes an attack roll,
  before it's rolled. It also asks when the Warding Flare item has no uses set up yet (a website import before Mass
  Apply), instead of staying silent. midi-qol's own reaction prompt for it is turned off, so there's no second prompt.
- **Tactical Mind**: the GM's card is short: **Did Tactical Mind change it from a failure into a success?**, then
  "Was: 9 (d20 + 2)" and "Now: 15 (+6 from Tactical Mind)".

## 0.59.3

- **Withering Strike** (Undead Thralls) now adds its Necrotic damage when your Undead attacks with no target selected.
  It used to need a target that Midi marked as hit, so untargeted attacks (where the table decides the hit and damage
  is still rolled) got nothing. Targeted attacks work as before: hit, +INT Necrotic; miss, nothing.

## 0.59.2

- **Battle Familiar** (1.1.0) can empower your existing familiar. If your Find Familiar familiar is on the scene,
  casting asks whether to **empower it** (Brute, Flyer or Stalker) or summon a separate battle familiar; Cancel stops
  the cast before the slot is spent. Empowered, for 1 hour:
  - it takes the Battle Familiar stat block: ability scores, AC (11 + spell level, +2 Brute), Speed (40 ft, swim
    30 ft, fly 30 ft hover for the Flyer), Charmed and Frightened immunity, Talented, and the Multiattack, Rend, Flyby
    or Prowl actions. Rend uses your spell attack modifier and deals 1d8 + 3 + spell level Force;
  - it keeps its creature type, alignment, Hit Points, Hit Dice and Find Familiar features (Help). Its own actions and
    traits are set aside and come back afterwards;
  - it gains Temporary Hit Points equal to the battle familiar's Hit Points (30 Brute, 20 Flyer or Stalker, +5 per
    level above 2). The spell ends early when they are gone; any left vanish when it ends. Casting again replaces the
    earlier empowerment.
- **Summoned battle familiars** get **Talented** (+half the spell level to ability checks and saving throws), their
  Multiattack says how many Rend attacks they make, and they have the stat block's 30 ft swim speed.

## 0.59.1

- **Undead Familiar** (Necromancer): picking Skeleton or Zombie for Find Familiar no longer fails with a libWrapper
  error ("System dnd5e is not allowed to call libWrapper"). The familiar is placed as an Undead.

## 0.59.0

Bug sweep from the table's reports. Mass Apply each character after updating.

**Teleports and movement**
- **Click to teleport.** Misty Step (1.1.0) and the new **Cloud's Jaunt** (1.0.0, Goliath) show a ring of how far you
  can go; click a spot inside it to teleport there (right click or Esc to cancel). The spot must be on the map,
  unoccupied and in sight. The same picker is used by Steps of the Fey's Misty Step, Travel along the Tree, Shadowy
  Dodge (after the attack), Psychic Teleportation, and the "teleport up to N ft" features that used to make your next
  move a blink (Portal Step, Mist Walk, Shadow Walk, Boots of the Winding Path and others).
- **Jump** (1.1.0): a Bonus Action spell; +1 creature per slot level above 1. Each target gets a "Jump (30 ft)"
  feature: once per turn, on its own turn, click a spot within 30 ft (walls that block movement block it); chat
  notes the 10 ft of movement it costs. The feature goes when the spell ends.

**Classes and subclasses**
- **Soulknife no longer gets the Psi Warrior's Psionic Power.** There are now two Psionic Power entries, matched by subclass: the **Psi Warrior's**
  (1.2.0, Fighter level dice, Telekinetic Movement, Psionic Strike, Protective Field) and the **Soulknife's**
  (1.2.0, Rogue level dice, Psychic Whispers). A multiclass character's die size follows the right
  class. Homing Strikes spends the die only if the attack then hits; Psychic Veil (1.1.0) can be renewed with a die;
  Rend Mind and Soul Blades (1.1.0) use the Soulknife's own dice.
- **Tactical Mind** (1.1.0) and **Psi-Bolstered Knack**: a button on the ability check's chat card, "Add Tactical
  Mind (+1d10)". With a DC, the use is spent only if the check now succeeds. Without one, the GM gets a whispered
  "Did it turn the check from a failure into a success?" with Yes/No; only Yes spends it.
- **Guided Strike** (1.1.0, War Domain): prompts the cleric when an attack within 30 ft (theirs or an ally's) misses
  by 10 or less; Yes adds +10 and spends Channel Divinity (and the Reaction for an ally).
- **Warding Flare** (1.1.0): asks the Light cleric when a hostile creature within 30 ft attacks anyone, not only the
  cleric. **Improved Warding Flare** (1.1.0) switches it to Short Rest recovery and gives the target 2d6 + WIS
  temp HP.
- **Eldritch Blast** (1.1.0): beams by character level; one target gets them all, several targets open a dialog to
  split them, no target asks you to target. Agonizing Blast adds the Charisma modifier. Scorching Ray and Spellfire
  Flare (1.1.0) share the dialog.
- **Hunter's Lore** (1.1.0, Hunter's Mark 1.2.0): marking a creature whispers its immunities, resistances and
  vulnerabilities to the ranger and the GM.
- **Healing Light** (1.1.0): pick how many d6 to spend (up to your Charisma modifier); the pool is 1 + Warlock level.
- **Circle of the Moon Wild Shape** (Circle Forms 1.1.0): forms keep the Circle of the Moon spells, AC is at least
  13 + WIS, temp HP is 3 x Druid level, and the plain Wild Shape allows the Moon CR.
- **Necromancer**: Find Familiar offers a Skeleton, a Zombie, or a normal form as Undead. Summon Undead (1.1.0) is
  Necromancy again (Undead Fortitude and Undead Vitality apply). Overwhelming Necrosis (1.1.0) is limited to Wizard
  spells. Animate Dead from a slot counts one level higher (Undead Thralls 1.1.0).

**Species**
- **Shifter**: Beasthide's extra 1d6 temp HP and +1 AC now always apply. Each option's effect follows the Shifted
  effect. Longtooth strikes when you shift next to an enemy; Swiftstride asks for its Reaction; Wildhunt cancels
  Advantage against you within 30 ft.

**Spells**
- **Heroes' Feast** (1.1.0): Resistance to Poison damage, Immunity to the Frightened and Poisoned conditions, +2d10
  max and current HP; a second helping replaces the first.
- **Wall of Fire** (1.1.0): a dialog for shape (straight wall or ring), length or diameter, and height; place it
  within 120 ft, then click the side that burns. Creatures in the wall make the Dex save. Turn ends in the wall or
  within 10 ft on the hot side, and entering it, deal the damage. The wall blocks sight. Everything is removed when
  concentration ends.
- **Arcane Vigor** (1.1.0): spend 1 to (slot level) Hit Dice; heals the dice + your spellcasting modifier (no Con).
  A Periapt of Wound Closure doubles the dice, not the modifier.
- **Mordenkainen's Faithful Hound** (1.1.0): no token. A marker only the caster and GM see. **Move Hound** (Magic
  action, 30 ft, on your later turns). At the start of your turn it bites one enemy within 5 ft (you pick when
  there are several); moving it next to an enemy doesn't bite. Ends after 8 hours, on Dismiss, or past 300 ft.

**Items**
- **Rod of the Pact Keeper**: the bonus is for Warlock spells only, also on a copy that carries its own spell-bonus
  effect. New **Regain Spell Slot** action (once per Long Rest, while held).
- **Thunderous Greatclub**: Strength 20 only while attuned.
- **Staff of Healing** (1.1.0) and **Staff of Fire**: casting needs the staff held and attuned; Cure Wounds picks its
  level (1 charge each); spells use your own DC. Spending the last charge rolls a d20: on a 1 the staff is gone.
- **Periapt of Wound Closure**: a Hit Die restores double, with a chat line.
- **Website imports**: a container item only takes its automation from a container entry, so a Bag of Holding keeps
  its contents.

**CAT "automation available" shield**
- Items the module copies onto a character (granted spells and features, item spells) are marked as automated, and
  Mass Apply makes a second pass for anything it created itself. To see why a shield is yellow or red, run
  `game.modules.get("champions-guild-automation").api.automationReport()` in the console (F12).

## 0.58.9

- **Pearls of the Deep** (1.0.0, A House Divided): a Necklace of Fireballs that deals cold damage. **Throw Pearls**
  is a DC 15 Dexterity save in a 20-ft radius within 60 ft: 8d6 cold, half on a save. Throwing several pearls at once
  adds 1d6 per extra pearl, up to 7 pearls (a 9th-level blast). **Count Pearls** rolls the starting 1d6 + 3 pearls.
  The necklace is used up with its last pearl. Mass Apply in CAT resets the count to 9, so use Count Pearls or set the
  uses by hand afterwards.
- **Adventure items switch to the 2024 rules.** The adventure's own items, Pearls of the Deep so far, are often
  2014 copies, which CAT won't match to the module's entries. Like the Arcane Wraith, a copy in the world is set to
  2024, given its identifier, and marked Magical when it isn't (dnd5e drops attunement on a non-magical item, and
  CAT keeps the item's own properties). This happens when the GM loads the world and when the item is created.
- **Ettercap** (1.0.0, 2024). **Bite**'s Poisoned now ends at the start of the ettercap's next turn. **Web
  Strand** only holds a Large or smaller creature; it stays Restrained until the GM removes it (when the web is
  destroyed). **Reel** pulls each target held by its web up to 25 ft straight toward the ettercap, stopping next to
  it or at the nearest free square if another creature is in the way. It warns when the target isn't webbed, and
  when the game is paused (nothing moves then).
- **Giant Green Spider** (1.0.0, A House Divided). **Web** is a ranged attack (+5, 30/60 ft, Disadvantage past
  30 ft) that leaves the target Restrained by webbing. At the start of its turn the target is asked whether to use its
  action on a DC 12 Strength check to burst free. Destroying the webbing is up to the GM. Recharge 5-6 as before.
- **Colossal Spider** (1.0.0, A House Divided), following the GM stat text:
  - **Bite**: +8 to hit, 2d8 + 5 piercing, then a DC 15 Constitution save for 2d8 poison (half on a success).
  - **Spit Poison**: a ranged attack (+5, 20/40 ft); on a hit, a DC 15 Constitution save for 4d6 poison (half on a
    success).
  - **Venom**: if the poison damage (not the bite's piercing) drops a creature to 0 HP, it isn't killed. It's
    marked Stable, and it's Poisoned for 1 hour and Paralyzed until that ends. A monster is left Unconscious rather
    than dead.
  - **Spin Web** (Legendary Action): +8 to hit, 5 ft, Large or smaller. The target is Restrained by webbing and
    knocked Prone, and can spend its action on a DC 16 Strength check to escape.
  - **Bite (Legendary)** and **Spit Poison (Legendary)** are new activities that each spend 1 of its legendary
    actions, like Spin Web.
  - **Vibrate Webs** (Lair Action): the GM picks which spider answers from the list in the feature's description
    (1 Giant Green Spider, 2 Swarms of Spiders, 4 Giant Wolf Spiders). Each use calls one, and clicking the map
    places it. A summoned spider joins the combat (roll its initiative). Types that are used up stop being offered,
    and the counts reset when the combat ends. When a linked actor can't be found, the world actor with that name is
    used. The chat line doesn't say which spider came.
  - The creatures are switched to 2024 and get their identifiers filled in, as with the Arcane Wraith, so CAT lists
    them. Click Mass Apply (or update each feature) on these creatures to pick up the automation.
- The build check now lets two creatures have features with the same identifier (for example both spiders' Bite),
  since CAT keeps monster features apart by creature.
- **The Arcane Wraith's chat messages no longer give away numbers.** Energy Consumption now says the wraith "seems
  to drink in some of the damage and looks revitalized", without naming the damage type or the amount healed.
  Spell Consumption says it "shrugs off" the spell "and seems to absorb its magic". Neither shows HP or temporary HP.
  Spell Shattering no longer shows the wraith's roll against the DC.

Tested on Foundry v14.371, dnd5e 6.1.2, CAT 0.1.11. An exported 2014 Pearls of the Deep switched to 2024 when added,
CAT listed it as available, and applying gave Throw Pearls at 8d6 cold. Throwing three pearls rolled 10d6 cold at DC
15 and used 3 of 9 pearls. After a reload the pearls were marked Magical. Necrotic damage healed the wraith from 50 to
61 HP and posted only the vague message, and a saved Fireball posted the new Spell Consumption line.
The three exported spiders were imported and their features applied from CAT. The Green Spider's Web hit at +5 and
webbed the target. At 50 ft the attack had Disadvantage, and at the start of the target's turn it was asked to try a
Strength check; a 17 freed it. Web Strand held a Medium target but not the Huge Colossal Spider. Reel pulled 30 ft
and diagonal targets next to the ettercap, stopped short of the Arcane Wraith standing in the way, and warned while
paused. The Colossal Spider's Bite rolled +8 and 2d8 + 5 with the poison save, and the legendary Bite spent 1 of 3
legendary actions. Spit Poison dropping a 1 HP character and an NPC left both Stable, Poisoned and Paralyzed (the NPC
not dead); a Bite whose piercing did it left the normal Unconscious. Spin Web applied Restrained and a Prone that
standing up clears. Vibrate Webs offered the three types, placed a Giant Wolf Spider that joined the combat, dropped
used-up types, and reset when the combat ended.

## 0.58.8

- **Spell Shattering only reacts to a spell being cast.** Before, it asked every time a concentration spell did
  something later, such as Spirit Guardians' save when a creature enters the area or ends its turn there. The later
  runs of a spell no longer count as casts: automation-only activities, activities that use no spell slot (Spiritual
  Weapon's attack, Moonbeam's damage), and slot-free runs of a spell the caster is already concentrating on. Casting
  the spell still offers the wraith its Reaction as before.

Tested on Foundry v14.371, dnd5e 6.1.2. A warlock cast Spirit Guardians at 3rd level next to the Arcane Wraith:
Spell Shattering asked once. After the cast went through, the wraith left the emanation and came back, which ran the
spell's save again. It didn't ask, and Spell Consumption still healed the wraith for the save it made.

## 0.58.7

- **The Arcane Wraith shows up in CAT.** The CGA: Monster Features compendium now holds its five automated features:
  Arcane Strike, Spell Shattering, Energy Consumption, Spell Consumption and Magic Resistance (version 1.0.0, matched
  to creatures named "Arcane Wraith"). Its CAT window lists them as available, and **Mass Apply** marks them up to
  date. The entries are copies of the wraith's own items, so applying keeps the same stats and text. CAT does refill
  Spell Shattering's daily uses when it reapplies the item. The rules work with or without Mass Apply.
- **Automated creatures are switched to the 2024 rules.** CAT only matches an item with the same ruleset and a stored
  identifier. The adventure's Arcane Wraith is a 2014 creature, with four 2014 items and blank identifiers on Magic
  Resistance and Spell Consumption. When the GM loads the world, and whenever such a creature is created or placed,
  the module sets it and its items to 2024 and fills blank identifiers from the item names. This only touches
  creatures the Monster Features compendium covers, so other monsters keep their rulesets.

Tested on Foundry v14.371, dnd5e 6.1.2, CAT 0.1.11 with the exported Arcane Wraith. Before the change, CAT listed
nothing (0 available). After it, the imported 2014 wraith switched to 2024 on creation, its token too, and CAT showed 5
available. Mass Apply turned them up to date with the same item ids, text, damage and activities. A wraith set back to
2014 was switched again when the world loaded, and a 2014 test monster without CAT entries was left alone.

## 0.58.6

No Mass Apply needed.

- **Arcane Wraith rules accept differently made copies.** A feature whose name carries a suffix, like "Spell Shattering
  (3/Day)" or "Arcane Strike (Force)", now counts. A Spell Shattering without uses set up still works (it just
  doesn't count down). An Arcane Strike whose text doesn't mention spell slots counts when the creature also has
  Spell Shattering or Energy Consumption.
- **Spell Shattering rolls before spending anything.** If the Intelligence check can't be rolled, for example because
  the GM's browser still runs the module from before an update, the use and Reaction aren't spent. The spell goes
  ahead, with a warning to reload.
- **Passive effects stop being recreated on every load.** Effects like Magic Resistance, Mantle of Spell Resistance or
  Adamantine armor were deleted and created again each time the GM loaded the world. Foundry adds a few fields to
  every change, so the module never recognised its own effect. The comparison now looks at what the changes do.
- The wraith rules are scripts in the module, not CAT compendium entries. They work on any creature with these
  features, but CAT's automation list doesn't show them.

Tested on Foundry v14.371, dnd5e 6.1.2, midi-qol 14.7.1: the Magic Resistance effect kept the same id through reloads.
A copy of the wraith with "Spell Shattering (3/Day)" (no uses) and "Arcane Strike (Force)" (no spell-slot text) shattered
Fire Bolt and offered the slot choice; a 1st-level slot took 22 damage down to 17.

## 0.58.5

No Mass Apply needed: these rules find the feature on the creature by name, so a creature already in the world works.

- **Arcane Wraith (A House Divided) automation.**
  - **Energy Consumption:** necrotic or force damage heals the wraith instead of being blocked by its immunity. Any
    source counts: attacks, saving-throw spells (half damage on a save heals half) and automatic hits. Healing past
    its maximum HP becomes temporary HP. Temporary HP don't stack, so it keeps whichever is higher. A hit that also
    deals other damage nets the two.
  - **Spell Consumption:** when it succeeds on a save against a spell, it heals 5 HP per level of the slot the spell
    was cast with (cantrips give nothing). Past its maximum HP, the rest becomes temporary HP.
  - **Arcane Strike:** when it hits a spellcaster, their player (or the GM if no owner is online) is asked whether
    to spend one spell slot (Pact slots included) to reduce the damage by 5 per slot level. Only one slot per hit, and
    it needs no action.
  - **Spell Shattering:** when a hostile creature within 30 ft casts a spell, and no wall blocks sight between them,
    the GM is asked whether to use the wraith's Reaction and one of its 3 daily uses. It makes an Intelligence check
    against DC 10 + the slot level the spell was cast with (cantrips count as level 1). It has Advantage against
    Necromancy spells and healing spells. On a success the spell fails, but its slot is still spent. If it fails,
    another creature with the feature may still try.
- **Magic Resistance** (Advantage on saves against spells and magical effects) is now applied to any NPC whose Magic
  Resistance feature says so, not only the wraith.

Tested on Foundry v14.371, dnd5e 6.1.2, midi-qol 14.7.1 with the exported Arcane Wraith and a Warlock 3 / Sorcerer 2:
- Eldritch Blast (7 force) at 100/120 HP healed it to 107. At 118 it went to 120 with 5 temp HP, at full HP it gained
  7 temp HP, and with 10 temp HP it kept the 10. Toll the Dead's necrotic healed it as well.
- Hold Person (Pact slot, level 2): the wraith saved with Advantage (Magic Resistance) and healed 10. From 115 HP it
  went to 120 with 5 temp HP.
- Arcane Strike hit for 22. Spending the level 2 Pact slot reduced it to 12, and only that slot was spent.
- Spell Shattering on Hold Person (DC 12) and Fire Bolt (DC 11) succeeded: the spell did nothing, with no save, no
  Concentration and no damage, and the Pact slot stayed spent. Against Toll the Dead it rolled with Advantage, failed,
  and the spell went through. Against Cure Wounds (healing, Advantage) it stopped the healing.

## 0.58.4

Run **Mass Apply** on characters with Wild Magic Surge, Psychic Spells, Empowered Evocation, Potent Spellcasting
(Blessed Strikes or Elemental Fury) or Circle of the Land Spells. Everything else needs no Mass Apply.

- **Sword of Sharpness works on every Sharpness weapon.** The rule only recognised an item called "Sword of Sharpness",
  so a Longsword, Greatsword, Scimitar or Glaive "of Sharpness" got nothing from the module. That covers weapons made
  with dnd5e's Sword of Sharpness enchantment, which keep their base identifier, and website or older items. Any
  weapon "… of Sharpness" or carrying the Sharpness enchantment now counts. While you're attuned, a 20 on the d20
  deals an extra 14 Slashing damage (not doubled) and gives the target 1 Exhaustion level. It goes by the die itself,
  so a critical hit on a 19 (Champion) doesn't trigger it.
- dnd5e's enchantment also gave the weapon "+14 Necrotic" on **every** critical hit. The module takes that off the
  weapon, so the only extra damage is the 14 Slashing above.
- **Spell areas stay on the map for everyone.** An area placed on the map (Darkness at a point, Grave Ground's
  squares, Fog Cloud, Web and the like) was created with Foundry's default visibility. Once placed, it only showed
  while the Regions layer was open, so players never saw it. Placed areas are now visible to everyone (or what the
  activity's midi region settings ask for), including areas already on a scene when the world loads. They still go
  away with the spell.
- **A Concentration spell ends when its duration runs out.** In combat, Foundry v14 left an expired Concentration on
  the caster, switched off. Its area stayed on the map, with its effects still working: Darkness's Blinded, Grave
  Ground's Difficult Terrain and saves. Such a Concentration is now ended, which takes the area and its effects with
  it. Until then, Darkness and Grave Ground hold for the whole duration: a creature entering gets the effect and one
  leaving loses it.
- **Darkness** isn't put on a creature immune to Blinded, as with Truesight and Devil's Sight.
- **Rod of the Pact Keeper only boosts Warlock spells.** The +1/+2/+3 went to every spell attack and the character's
  spell save DC, so a Warlock / Sorcerer's Sorcerer spells got it too. Each Warlock spell now gets a "Rod of the Pact
  Keeper (+N)" enchantment that adds N to its attack bonus and save DC, while the rod is equipped and attuned. A
  Warlock spell is one whose class is Warlock or a Pact Magic spell. With no class set (website imports), it's a
  spell of a character whose only spellcasting class is Warlock. The old character-wide bonus is removed.

- **Rules that depend on a spell's class work again for multiclass characters.** dnd5e 6 moved a spell's class to a
  new field and the old one is always empty, so these rules treated every spell as their class's spell: Wild Magic
  Surge checked on any spell, Psychic Spells was offered on any spell, Empowered Evocation added to any Evocation
  spell, Potent Spellcasting added to any cantrip, and Arcane Conduit and Power from Beyond counted every spell of a
  character with Artificer or Bard levels. They now read the new field. A spell a feat or species grants counts for
  no class, and a spell with no class set (website imports) is handled as before. Circle of the Land spells are
  marked as Druid spells again.

Tested on 14.371 with CAT 0.1.11 (dnd5e 6.1.2, midi-qol 14.7.1):
- Sword of Sharpness: a Longsword enchanted with the compendium's Sword of Sharpness and a website-style "Scimitar of
  Sharpness", each with a natural 20 (attuned and not attuned), a 19 with crit on 19, and an ordinary hit.
- Darkness (point) and Grave Ground cast in combat: visible to everyone, held through the rounds, ended with
  Concentration at 1 minute. Darkness was also checked for entering and leaving, and for Blinded immunity.
- A Warlock 3 / Sorcerer 2 with a +2 rod: Eldritch Blast +9 and Hold Person DC 17 against Fire Bolt +7 and
  Thunderwave DC 15. The bonus went away when the rod was unequipped. A Magic Initiate spell got no bonus.
- Wild Magic Surge on the same Warlock / Sorcerer: Chromatic Orb (Sorcerer) checked for a surge, and Hold Person
  (Warlock) didn't until it was marked as a Sorcerer spell.

## 0.58.3

Run **Mass Apply** on characters with any of the items below (CAT shows them as "Out of date").

- **Psychic Blades** (1.1.0): four attack activities, Psychic Blade (Melee), Psychic Blade (Thrown, 60 ft), Bonus Blade
  (Melee) and Bonus Blade (Thrown, 60 ft). They no longer ask for a spell slot or a target. The melee attacks need the
  target within 5 ft: farther away, midi stops the attack with a "your range is only 5" warning, so use a thrown one.
- **Defense** (fighting style, new CGA item 1.0.0): +1 AC, switched off while you wear no Light, Medium or Heavy armor.
- **Shield of Faith** (1.1.0): the +2 AC goes on the target. Cast with nothing targeted, it goes on you.
- **Martial Arts** (1.2.0): the module gives the Unarmed Strike and Monk weapons Finesse and the better of STR/DEX for
  attack and damage, the Martial Arts die from your Monk level (Unarmed Strike, and Monk weapons whose die is smaller),
  and the better of STR/DEX for the Grapple and Shove DC. All of it switches off while you wear armor or a Shield, and
  follows level, ability and equipment changes. Empowered Strikes keeps the rolled damage and only changes it to Force.
- **Bladesong** (1.1.0): +INT AC (at least 1), +10 ft Speed, and INT for attacks with weapons you're proficient with
  (Simple weapons, plus the martial melee weapons Training in War and Song gives). It ends cleanly when its minute
  runs out. **Training in War and Song** (1.1.0) now grants those weapon proficiencies.
- **True Strike** (2.0.0): casting asks which equipped weapon (and Radiant or the weapon's own damage type), then
  makes that weapon's attack with your spellcasting ability, adding 1d6/2d6/3d6 Radiant at levels 5/11/17. Nothing
  stays on the weapon afterwards.
- **Elven Chain**: the module sets it to Proficient (no armor training needed) with at least +1, also on website
  imports that left it on automatic proficiency.
- **Darkness** (1.1.1): two ways to cast it. Darkness (Point) puts a 15-ft sphere within 60 ft. Darkness (On You)
  makes a 15-ft emanation that follows you. Creatures inside are Blinded: their attacks have Disadvantage and attacks
  against them have Advantage, which cancel out when both sides are inside. Creatures with Truesight or Devil's Sight
  aren't Blinded. The Blinded ends when they leave the area or the spell ends. A stray difficult-terrain area was
  removed. Lighting and dispelling light stay with the DM.
- **Laeral's Silver Lance** (1.1.0): a 120-ft by 5-ft Line from you. After you place it, you confirm which creatures in
  it are hit. The caster is never one of them. STR save: 3d10 Force and Prone on a failure, half damage only on a
  success.

Tested on 14.371 with CAT 0.1.11 (dnd5e 6.1.2, midi-qol 14.7.1) in a test world with compendium-built characters.
Psychic Blades attacks, Defense with and without armor, Shield of Faith on a target and on yourself, Martial Arts
(DEX, die, DC, shield), Bladesong on and when it runs out, True Strike, Elven Chain, both Darkness options
(Blinded in and out, Truesight, advantage) and Silver Lance (saves, Prone, half damage, caster left out) were each
checked. Not tested with website imports.

## 0.58.2

No Mass Apply needed.

- **Menu-only activities.** An item can list activity ids in `flags["champions-guild-automation"].menuOnly`. Clicking
  the item skips those activities, so a weapon with one attack and a few rarely used extras attacks at once instead of
  asking which activity to use. The extras stay in the item's activity list on the sheet and are used from there. Needs
  midi-qol.

Not tested in Foundry yet.

## 0.58.1

No Mass Apply needed.

- **No more repeated "An active GM user may be required" warnings for players.** With no GM online, CAT showed this
  warning on every item, effect and combatant change, also for things that need no GM (a player running Mass Apply on
  their own character, for one). It now only appears when an automation really needs a GM: an effect on a creature the
  player doesn't own, a summon, moving someone else's token.
- **Players can Mass Apply their own characters**: in CAT's settings, **Configure Permissions → Automation Tab**, pick
  the lowest role that may use it (it starts as Gamemaster). The module's rules that keep a sheet up to date (Martial
  Arts, movement bonuses, passive item effects and the like) still wait for a GM to be online.

Tested on 14.371 with CAT 0.1.11 (dnd5e 6.1.2): a player with no GM online editing and Mass Applying a compendium-built
character, and a GM on the same character. Not tested on 14.370 with CAT 0.1.10, or with a website import.

## 0.58.0

Run **Mass Apply** once on each character.

- **Nothing happens until Mass Apply.** The module no longer changes characters by itself when the world loads or a
  sheet is opened. Website characters are filled in, magic bags turned into containers, shields given their +N, Eryndor
  feats renamed and items taken off the 2014 compendiums when someone clicks **Mass Apply** on the character, just
  before CAT applies the automations. The module's rules (effects that follow armor, Hit Points that follow
  Constitution items, Martial Arts, Bloodied effects and the like) start looking after a character once it has been
  Mass Applied. Characters applied with an earlier version count as applied.
- **Far fewer chat messages.** The world-load and import notices are gone: "came from the Champions Guild website",
  repairs, Hit Point updates, 2014 relinks. Only the one notice after a module update is left. Rule messages during play
  are unchanged.
- **Only Champions Guild automations** (new setting, on by default): the other automation sources in CAT (midi-qol,
  Chris's Premades, Gambit's Premades, MISC) are switched off, so Mass Apply only uses this module. An item another
  source automated earlier moves to ours on the next Mass Apply. Their macros stay registered, so nothing already
  applied breaks. Turning the setting off switches them back on as they were. Monsters lose midi-qol's monster
  automations (Pack Tactics, Parry, Regeneration ...) too while it's on.
- **62 automations copied from midi-qol** (1.0.0) so nothing the trackers list needs midi-qol as a source: Light,
  Detect Magic, Identify, Invisibility, Greater Invisibility, Sleep, Web and 27 other spells, the 10 Metamagic options,
  Metamagic Adept, Uncanny Dodge, Arcane Ward, Preserve Life, Blessed Healer, Warding Flare, Nature's Ward, Elemental
  Attunement, Vow of Enmity, Dragon Slayer, Mace of Disruption, Eversmoking Bottle and the torch, candle, lamp and lanterns.
- **Keen Senses**: elves no longer get midi-qol's version, which is a monster feature (Advantage on Perception). The
  2024 trait is a skill proficiency the character already has; Mass Apply removes midi's effect.
- **Grave Ground** (1.2.0): each square must touch at least one other square (two separate pairs are fine, as the book
  allows); a click that would break that is refused with a message, and right-click skips the rest. The area is
  Difficult Terrain only for the caster's enemies (it slowed everyone). Concentration, up to 1 minute: the area goes
  when it ends.
- **Heward's Handy Haversack** (1.2.0): holds 900 lb (a 500 lb central pouch and two 200 lb side pouches), still 5 lb
  whatever is inside.
- **Healer** (1.1.0): Battle Medic with no target asks which creature within 5 ft you tend to (you included), instead
  of stopping; a target farther than 5 ft is refused. Battle Medic already worked when a creature was targeted: if it
  didn't heal, the character had another source's Healer, which the next Mass Apply replaces.

Tested on 14.370 with CAT 0.1.10 and 14.371 with CAT 0.1.11 (dnd5e 6.1.2), with website imports.

## 0.57.0

Run **Mass Apply** once for the spells and Goggles of Night. The bags, shields and Ioun Stones need nothing.

- **Spirit Guardians** (1.1.0) targets only enemies when it's cast: no more saves for the caster and allies, and no target
  check. The same goes for **Cacophonic Shield**, **Dirge**, **Lightning Ring**, **Yolande's Regal Presence** and **Spellfire Storm** (1.1.0).
  Their zones already only affected enemies.
- **Grave Ground** (1.1.0) is up to four 10-ft squares, placed one by one, instead of one 20-ft square; it targets only enemies.
  midi-qol deletes an area when an activity asks for more than one, so the item asks for one square and the module adds
  the other three when it's placed (works for the old item too). The caster keeps the squares touching.
- **Goggles of Night** (new item, 1.0.0): the book goggles, Darkvision 60 ft (or 60 ft more) on the character and its tokens.
  Mass Apply used midi-qol's, which only changed the vision of a token already on the scene. Characters that have midi's
  are marked out of date, so the next Mass Apply swaps them.
- **Bag of Holding** (1.1.0) and **Heward's Handy Haversack** (1.1.0) are containers: 500 lb (64 cubic feet) and 120 lb
  (12 cubic feet), always 5 lb whatever is inside. The website sends them as Wondrous Items; the import now makes them
  containers, and when a GM loads the world, characters that already have them as plain items get the container (name,
  text and contents kept). Mass Apply can't change an item's type, so it never fixed these.
- **Website imports:** "Ioun Stones: Protection" (and every other Ioun Stone) now gets the book stone, so its bonus works;
  before, it matched nothing. **Shield +1/+2/+3** keeps its +N (it was imported as a plain Shield, +2 AC). Shields already
  imported without it get it back when a GM loads the world; an Ioun Stone is filled in when its sheet is next opened.
- Checked and working as written, nothing changed: **Warrior of the Gods**, **Healer** (Battle Medic and Healing Rerolls),
  **Thunderous Greatclub** (STR 20 while attuned), **Amulet of Health** (Hit Points follow it since 0.55.0).

Tested on 14.370 with CAT 0.1.10 and 14.371 with CAT 0.1.11 (dnd5e 6.1.2), with website imports.

## 0.56.0

No Mass Apply needed for any of this.

- **Conditions and Dodge affect rolls by themselves** (2024 rules), however they were applied: Token HUD, a spell's effect, a
  monster's attack. Attacks against and by creatures that are Prone, Blinded, Restrained, Paralyzed, Petrified, Stunned,
  Unconscious, Poisoned, Frightened, Grappled or Dodging; critical hits within 5 ft on Paralyzed and Unconscious creatures;
  failed STR and DEX saves; Frightened ability checks; a question before attacking your charmer. Dodge put on from the Token
  HUD ends at the start of the creature's next turn. New script `scripts/conditions.js`; the module setting "Conditions affect
  rolls" turns it off.
- **Familiars have a Help action** (new item, 1.0.0): Advantage on the next attack by an ally against an enemy within 5 ft of the
  familiar. It's added when a familiar is summoned, and to familiars already on a scene when a GM opens it.
- **Gloves of Missile Snaring** only ask for Ranged weapons and weapons that were really thrown. Foundry keeps using a weapon's last
  attack mode, so after one throw every melee swing counted as thrown; and spell attacks from a weapon item counted too. A
  Thrown weapon used within its reach is now a melee attack. The same goes for Arrow-Catching Shield, Shield of Missile
  Attraction, Dwarven Thrower and Hammer of Thunderbolts.
- **Tiny creatures** next to something counted as 10 ft away, which kept familiars' 5-ft features (Helpful Friend, Intercept
  Attack, Soothing Familiar ...) from working.
- **Restore Balance** never asked; **Shadowy Dodge**, **Improved Duplicity**, **Deflect Attack** and **Staff of Skulls** failed on attacks
  that already had Disadvantage (midi-qol 14.7).

Tested on 14.370 with CAT 0.1.10 and 14.371 with CAT 0.1.11 (dnd5e 6.1.2), with website imports.

## 0.55.0

**Needs Foundry 14.370 or newer and dnd5e 6.1 or newer.** dnd5e 6.0 is no longer supported.

- **Polymorph** (1.1.0): on a failed save the caster picks a Beast of a CR no higher than the target's level (or CR), 2024 ones
  only. The target transforms, gains Temporary Hit Points equal to the Beast's, and changes back when they're gone or
  concentration ends. A willing ally's player is asked whether to fail the save on purpose. Also for the items and features
  that cast it. New script `scripts/polymorph.js`.
- **Hit Points follow Constitution items** (Amulet of Health, Belts, Ioun Stones ...) on website characters: 1 HP per level for
  each point of Constitution modifier, going on and off with the item. Existing characters are put right when a GM loads the
  world (the GM gets a whisper). A maximum typed by hand is kept. New script `scripts/character-rules.js`.
- **Power of Shadow** gives Darkvision 120 ft and Blindsight 10 ft without needing Mass Apply.
- **Attunement survives Mass Apply.** CAT un-attuned every attunement item it replaced.
- **Spells cast from items** (Instruments of the Bards and others): items still linked to a 2014 spell (Barkskin with AC 16 and
  Concentration) are relinked whenever the world loads or the sheet is opened, also to 2014 spells in D&D Beyond compendiums,
  and get their automation without a second Mass Apply.
- **Shape-Shifter** (1.0.2): a Transmuter polymorphing itself keeps its mind, proficiencies, class features and feats.
- **Gem of Seeing** (1.0.1): its Truesight did nothing (misspelled in dnd5e's own item).

Tested on 14.370 with CAT 0.1.10 and 14.371 with CAT 0.1.11 (dnd5e 6.1.2), with full website imports.

## 0.54.0

- **Website import fixed.** 0.53.0 broke it: characters imported with that version got no rules data, scale values, picks or
  Unarmed Strike. Opening such a character's sheet once (as GM, or as its owner when no GM is on) now fills it in, also if it
  was already Mass Applied; then run Mass Apply again. Picks (Metamagic, Invocations, Fighting Style, Weapon Mastery) are
  read from the item's text when Mass Apply had dropped the website's note.
- **Gunner** (1.0.0, new): the guild's custom feat. Being within 5 feet of an enemy doesn't give firearm attacks Disadvantage.
  Works alongside Crossbow Expert, Sharpshooter and Spell Sniper. Foundry doesn't enforce Loading.
- **Eryndor-named feats** from Heroes of Faerûn got none of our automation, which knows the book names: Cult of the Scale
  Initiate, Verdant Accord Fledgling, Faction Agent, House Agent, Knightly Order Rook, Tyro of the Radiant Accord, Velvet
  Ledger Ruffian, Faction Teamwork, Knightly Commandant, Velvet Ledger Tactics and Radiant Accord's Resilience. They're
  recognised now and keep their Eryndor names. Characters that have one are updated when a GM loads the world (the GM gets a
  whisper); run Mass Apply on those once.

Tested on 14.370 with dnd5e 6.0.6, 14.370 with 6.1.2, and 14.371 with 6.1.2 and CAT 0.1.11, with full website imports.

## 0.53.0

**2024 content only.** Nothing the module ships, or that CAT looks up for it, leads to the 2014 SRD any more. New script
`scripts/only-2024.js`. All of this is for worlds on the 2024 rules; a world set to Legacy is left alone.

- **Characters that already had the problem are repaired**, once per world, the first time a GM loads it: items CAT applied
  that were linked to 2014 spells (or Create Undead's 2014 creatures) are moved to the 2024 ones, on characters, NPCs and
  unlinked tokens. The GM gets a whisper listing them; run Mass Apply on those once, so the spells get their automation.
  Items CAT didn't apply (a GM's own) aren't touched.
- **CAT's compendium lists**: the 2014 spells, gear, trade goods and monsters are switched off, once per world, so CAT's
  creature and spell pickers offer 2024 only. A GM who turns one back on keeps it.
- **Create Undead** (1.0.1) summons the 2024 Ghoul, Ghast, Wight and Mummy. Pictures saved for the old ones carry over.
- Links in Awaken, Criminal and Robe of Useful Items, the Enspelled items' spell search and the website fill-in no longer
  use 2014 entries.
- The build refuses items with 2014 rules or links to dnd5e's 2014 compendiums.

Tested on 14.370 with dnd5e 6.0.6, 14.370 with 6.1.2, and 14.371 with 6.1.2 and CAT 0.1.11.

## 0.52.0

**One module for both version sets** (see "Supported versions" in the README): Foundry 14.370 and 14.371, with dnd5e 6.1,
midi-qol 14.7, DAE 14.6.10 and CAT 0.1.9+, or with dnd5e 6.0.6, midi-qol 14.6.8+, DAE 14.6.7+ and CAT 0.1.8. The Forge
stops at 14.370 for now; nobody has to update anything else for this release.

- **dnd5e 6.0**: effects that ignore Resistance or Immunity (Elemental Adept, Grave Touched, Poisoner, Vorpal Sword and
  others) work on 6.0, which doesn't know 6.1's rules for them (new `scripts/compat.js`).
- **Characters made on dnd5e 6.0**: 6.1 renamed eight subclasses' identifiers ("devotion" is now "oath-devotion"). Features
  of those subclasses are offered our automations under either name, also in a world that has since been updated.
- **Exports**: Export Data on 14.371 marks the file as 14.370, so The Forge can import it. Foundry refuses a file from a
  newer build otherwise.
- **Magic items' spells**: CAT relinked them to the 2014 spells when it replaced an item, because its default Spell
  Compendium order puts those first. In a world on the 2024 rules they're now linked to the 2024 spells. Items that were
  applied before keep their link until they're applied again.
- **CAT 0.1.11**: an item's spells could go missing from the spellbook after its all-at-once Mass Apply. They're put back.
- **Blessed Strikes and Elemental Fury** (1.0.1): all four options got nothing on characters built with dnd5e 6.1, which
  shortened their identifiers. Mass Apply offers them now.
- **Efreeti Bottle** (1.0.1): its link to the Efreeti was broken.
- **Website import on dnd5e 6.0**: a Rock Gnome no longer gets a second, empty lineage trait.
- Known difference on dnd5e 6.0: Antimagic Field places its area but doesn't apply the Antimagic condition, which is new in
  dnd5e 6.1.

Tested by using all 1,118 items that do something on three setups with the same dice (14.370 with dnd5e 6.0.6, 14.370 with
6.1.2 and 14.371 with 6.1.2 and CAT 0.1.11), by importing and Mass Applying website characters on each, and as a player.

## 0.51.0

- **Summon Art from the website**: pictures a player sets on their character's Foundry art page come along with the
  Foundry file and are added to the character's Summon Art, marked as the website's. Each new export replaces the
  website's pictures (one removed there goes away); pictures added in Foundry stay.
- **Art after a re-import**: pictures an import wiped are put back from whoever saved them last, the player or the DM, on
  either's client. Before, only the player's own client could, and a picture the DM had removed came back.
- **Art keys**: an item's pictures stay with it whatever name it came in under (Bigby's Hand / Arcane Hand, Carpet of
  Flying (3x5)).
- **Ten spells named after wizards** got nothing from the import or Mass Apply, because our versions carry the shorter
  SRD name: Melf's Acid Arrow, Leomund's Tiny Hut and Secret Chest, Otiluke's Resilient and Freezing Sphere, Rary's
  Telepathic Bond, Nystul's Magic Aura, Drawmij's Instant Summons, Mordenkainen's Magnificent Mansion and Private Sanctum.
  They are matched now (1.0.1).
- New `tools/art-catalog.mjs`, which makes `scripts/summon-aliases.js` and `docs/foundry-art-catalog.json` (the list the
  website's page offers). Run it after adding an item that summons or transforms.

## 0.50.0

- **Summon Art covers Wild Shape and other transformations.** Wild Shape, Circle Forms, Boon of Fluid Forms and Animal
  Shapes have the paintbrush too (**Form Art**), and the character's Summon Art window has a "Wild Shape and other forms"
  group: a picture for any form, or for single forms the character can take at its level. It's used for the token and the
  portrait, and changing back restores the character's own look. Several pictures ask "Which look?", as for summons.
  - A single form's picture is used however the character becomes that creature, also when the DM applies Polymorph by
    hand. "Any form I take" is used only when the character transforms themself.
  - Animal Shapes uses the target's own picture for that form, or else the caster's.
  - Art is kept on the character's true self, so pictures saved while shaped aren't lost when changing back. Saving one
    while shaped changes the current form.
- **Gray figures for common creatures**: 32 creatures in dnd5e's 2024 pack (Wolf, Owl, Cat, Tiger, Giant Spider, Skeleton,
  Zombie and others) are marked "random picture" for the paid Monster Manual's set. Without it they were the gray mystery
  figure when summoned by a GM or used as a form. They now use their own picture.
- Default pictures for 14 forms that had none, such as Allosaurus, Pteranodon and Hippopotamus.

## 0.49.0

- **Summon Art**: players can give their summons and familiars their own pictures. A **paintbrush** in the title bar of a
  character sheet opens a window listing every creature that character can summon; the same paintbrush on a spell,
  feature or item (or its right-click menu) shows just that one. Paste a link to a picture (The Forge, Imgur, any site
  that allows it), and it's used every time, for the token, the portrait and the preview while placing. Each picture has
  a size slider. Works for every dnd5e Summon activity, not only ours.
  - With **several pictures saved**, casting asks "Which look?" (or Random, which is picked per creature). With one or
    none, nothing is asked.
  - **Familiars** share one list across Find Familiar, Wild Companion, Pact of the Chain and Investment of the Chain
    Master: a picture for any form, and optionally for single forms.
  - **Links are tested when pasted**, the way Foundry loads them, and a problem is explained (blocked by the site, album
    page, Google Drive, expiring Discord link, deleted, over 10 MB). If a saved link is dead when the creature is
    summoned, the default picture is used.
  - A picture saved while the creature is out changes its token. Art is kept on the character, so Mass Apply doesn't touch
    it, and the player's user keeps a backup that is put back when a re-import wipes it.
  - DMs can open any character's window and remove pictures. The new world setting **Summon Art** turns it all off.
- **Default pictures for 45 summons** that had none (Spiritual Weapon, Arcane Hand, steeds, Conjure spells, Mage Hand,
  Animate Objects and more were the gray mystery figure). Used when the creature is summoned, also for copies already in
  a world. A creature with a working picture keeps it.
- **Wrong picture names** fixed on 23 items and 7 summoned creatures, among them Battle Familiar, two Dinosaur Spirits and
  the Fungus Plant Spirit.
- **Manual of Golems** 1.0.1: its four golems pointed at creatures dnd5e doesn't have, so none could be created.
- New scripts `scripts/summon-art.js` and `scripts/summon-defaults.js`.

## 0.48.2

- **Limited-use spells stay limited after Mass Apply.** CAT keeps a spell's uses but replaces its activities, which hold
  the step that spends one, so free castings (Fey-Touched, Shadow-Touched, species spells, magic-item spells) could be
  cast without limit. It happened with every source, midi-qol's items included. The step is now carried over when
  Mass Apply or Update replaces a spell. At-will and innate spells with uses that recharge, but nothing that spent
  them (some CPR and imported spells), get it too. Spells cast with slots that also have a separate free casting are
  left alone, so their normal castings don't cost a use.
- **Gear no longer disappears into a container the character doesn't have.** Bedroll, Bell, Blanket, Costume, Crowbar,
  Rope and Tinderbox (all 1.0.1) carried a leftover container id, which CAT put on loose items. Loose items now stay
  loose whichever source is applied, and the build refuses an item with a container.
- The first time a GM loads each world, characters that already had either problem are repaired, and the GM gets a
  whisper listing what changed. No Mass Apply needed for that.
- **Mist Walk and Reassert Honor** now also find a damaged creature when midi reports it by its actor instead of its
  token. Before, that creature was skipped. (Checked against Foundry's code, not played through.)
- New script `scripts/apply-fixes.js`. Tested on Foundry 14.371, dnd5e 6.1.2, midi-qol 14.7.1 and CAT 0.1.10 with
  exported player characters: spells refuse a second casting, a Long Rest restores them, re-applying doesn't double
  the cost, and Wrathful Smite's repeat save costs nothing.

## 0.48.1

- **Saving throw cards** set to *Condensed* now stays condensed. midi-qol 14.7 added its own world setting, *Chat card
  summaries* (Workflow Settings → GM tab), and when it was on *Never* midi switched dnd5e's "Summary Chat Cards" back
  off for every user each time the world loaded, so saves kept posting as separate chat cards. Our setting now drives
  midi's too: *Condensed* sets it to *Always*, *Separate cards* sets it to *Never*, and *Each player's choice* leaves
  it alone. It is applied when a GM loads the world. No Mass Apply needed.

## 0.48.0

- **Report Bug**: every item on a character sheet (features, spells, weapons, armor, magic items, feats, species
  traits, backgrounds) has a bug icon in its sheet's title bar, and **Report Bug** in the right-click menu on the
  character sheet. The form asks *What did you expect to happen?* and *What actually happened?* and sends the answers
  to championsguildrpg.com, where they are listed at /admin/foundry-bugs. Sent with it: the Foundry user and
  character names, the item's automation (CGA version, CAT, midi or dnd5e), activities and effects, the active
  modules' versions, the last 15 error messages and the character's last few chat messages. Characters exported from
  the site also send their site character id, so the report links to the character. If the site can't be reached,
  the report is whispered to the GM so it isn't lost. New world setting **Bug report address**. Tested from the test
  world against a local copy of the site: the report arrived with all its details, and a dead address fell back to
  the whisper.
- New script `scripts/bug-report.js`.
- **Innate Sorcery** (new CGA item, 1.0.0, Mass Apply): Advantage on Sorcerer spell attacks now works. Mass Apply had
  been putting on midi-qol's version, whose Advantage checks `item.sourceClass`, a field dnd5e 6.1 no longer has, so
  only the Spell save DC +1 worked. Ours is dnd5e's own version (DC +1 and dnd5e 6.1's Advantage rule for spells whose
  class is Sorcerer). CAT never moves an item to a different source by itself, so when the GM loads the world, any
  Innate Sorcery still on midi's version is marked as an out-of-date CGA item, and the next Mass Apply switches it to
  ours. Tested: Fire Bolt rolled with Advantage ("rule: Innate Sorcery") and the DC went from 13 to 14.
- **Witch Bolt's Arc Lightning** (and any other spell's later activity that spends no slot, such as Call Lightning's
  later bolts or moving a Flaming Sphere) no longer asks "Cast at Level" while you concentrate on the spell. It uses
  the level the spell was cast at. Arc Lightning stays 1d12 at every level, as the spell says: only the first hit
  grows with the slot. Tested: cast at 2nd level, then Arc Lightning dealt 1d12 with no prompt and no slot spent.

## 0.47.2

- **Unarmed Strike** (new CGA item, 1.0.0, Mass Apply): four separate options you pick from each time: **Punch**
  (attack, 1 + modifier Bludgeoning), **Grapple** (STR or DEX save, DC 8 + STR + Proficiency Bonus, or Grappled),
  **Shove (Push 5 ft)** and **Shove (Prone)**. dnd5e's Unarmed Strike has an attack plus one "Grapple/Shove" save,
  and midi-qol links that save to the attack, so a hit also rolled the save and applied Grappled *and* Prone. None of
  the new options is linked to another. Tested: a Punch dealt damage only, Grapple applied only Grappled, the Push
  moved the target 5 feet, and Prone applied only Prone. Mass Apply replaces the dnd5e copy on existing characters,
  and the website import now adds this one. Monks still get their Martial Arts die on the Punch.
- **Pack descriptions**: 235 CGA items showed "undefined" as their description in the compendium. They now show the
  item's automation note. Characters were not affected, because Mass Apply keeps each character's own description.

## 0.47.1

No automation changes. Installing CGA now offers to install all of its required mods automatically: each requirement
links to the exact tested release (socketlib v1.1.4, libWrapper 1.13.5.1, DAE 14.6.10, Midi QOL 14.7.1, Coven's
Automation Toolkit 0.1.10). Before, Foundry looked Midi QOL and DAE up in its package listing, which offers older
14.0.x versions, so it couldn't install them and they had to be installed by hand.

## 0.47.0

Every row on every tracker is now handled. Nothing is marked "skip" any more. This release adds 357 CGA items (1.0.0,
Mass Apply) for rows dnd5e's compendium doesn't have: 121 class and subclass features, 109 magic items, 69
backgrounds, 39 species traits, 28 feats and 9 spells. Each has a picture chosen from Foundry's icons and the right
item type. Uses or charges and a basic action are set where the book text gives them, for example "a number of times
equal to your Intelligence modifier", "has 7 charges ... regains 1d4 + 3 at dawn" or "as a Magic action". The rules
text stays the character's own, because Mass Apply keeps the item's description.

- **Website gear**: own items for the site's generic spellcasting foci and tools (Arcane Focus, Holy Symbol, Amulet,
  Emblem, Reliquary, Gaming Set, Musical Instrument, Artisan's Tools). `scripts/site-icons.js` holds pictures for the
  site's other mundane gear (treasure, trinkets, components) and pictures by word (clothes, rope, rations, kit ...).
- **No more bag icons**: when the fill-in finds no compendium copy, it takes the picture from this module's packs,
  the website gear table, a word in the name, or a default for the item type. Two-word gear also matches dnd5e's
  reversed names ("Traveler's Clothes" is dnd5e's "Clothes, Traveler's"). Tested on the Test Pally and Test Sorc
  exports and a made-up character: no item kept the bag.
- **Deliberately without a CGA item**: 14 "property of any weapon or armor" items, such as Adamantine, Mithral,
  Silvered, Moon-Touched, Returning and Smoldering. A pack item would replace the character's own longsword or
  breastplate on Mass Apply, so the website item keeps its base and the module rules find it by name.
- **Left to midi-qol**: Light, Detect Magic, Identify and Keen Senses keep midi's automations, so no plain copy
  outranks them.

## 0.46.0

The module now ships its own copy of every tracked spell, feature, trait, feat, background and item that dnd5e's 2024
compendium has. That's 444 new CGA items (1.0.0, Mass Apply): 360 that were marked "skip" and 84 that relied on the
plain compendium item. Mass Apply now gives website characters their pictures and rules data from this module, so any
bug can be fixed here. Features several classes share (Spellcasting, Weapon Mastery, Fighting Style, Extra Attack,
Unarmored Defense) are tagged per class for CAT.

- **Paladin Channel Divinity**: the website sends "channel-divinity", but dnd5e calls it `channel-divinity-paladin`
  (and `-cleric`). The fill-in found nothing, so Channel Divinity had no uses, and Sacred Weapon failed with "Item
  configured to be consumed ... could not be found". The fill-in now also matches dnd5e's names and takes dnd5e's
  identifier, so Channel Divinity gets its 2 uses and Sacred Weapon spends them.
- **Subclass names**: dnd5e identifies some subclasses differently (`oath-devotion`, `college-lore`, `circle-land`,
  `path-berserker`, `warrior-open-hand`). The fill-in switches the subclass to dnd5e's identifier, so its scale values
  and @scale formulas work.
- **Class tags for CAT**: the fill-in links each website feature to the class, subclass or species item that grants
  it (dnd5e's advancementOrigin). CAT then picks the Paladin's Spellcasting, not the Cleric's.
- **Species options**: the website exports every option a species' text describes. That means all six Goliath boons,
  both Gnome lineages and all four Shifter options. The fill-in removes the ones not picked. Before, a Fire Goliath got
  every boon offered.
- **Pictures**: class, subclass, species and background items get their book picture. CAT keeps those items' own
  picture, so the fill-in sets it. Loot and containers are filled from the compendium too, such as Healer's Kit and the
  equipment packs.
- **Trackers**: skip rows with a compendium copy are now done. 376 skip rows remain; they have no compendium copy and
  come next.

## 0.45.0

Updated for Foundry 14.371, dnd5e 6.1.2, CAT 0.1.10, midi-qol 14.7.1 and DAE 14.6.10. **This release needs dnd5e 6.1,
midi-qol 14.7, DAE 14.6.10 and CAT 0.1.9 or newer.** CAT 0.1.9 and midi 14.7 already require dnd5e 6.1, so update
them together. Tested in the test world on the new versions.

- **12 automations midi-qol 14.7 removed are now CGA items** (1.0.0, Mass Apply): Aid, Chill Touch, Command,
  Dragon's Breath, Guiding Bolt, Mass Cure Wounds, Pass without Trace, Sanctuary, Shield, Thunderwave, Toll the Dead
  and Radiant Strikes. midi dropped its versions in favour of CPR's, which the guild doesn't use. These are midi 14.6's
  versions, kept as they were.
  - Command's turn-start reminder, Sanctuary's save-before-attacking and Dragon's Breath's exhale feature now run from
    this module, because midi removes those scripts in 14.8.
  - Radiant Strikes' +1d8 Radiant uses a plain bonus, since dnd5e 6.1 ignored the old "custom" change.
  - On characters that already have midi's copies, run Mass Apply to switch to these.
- **Ignoring resistance and immunity**: dnd5e 6.1 replaced the `system.traits.idr/idi` keys with damage rules. Seven
  CGA items moved to the new rules (1.0.1): Boon of Irresistible Offense, Elemental Adept, Frigid Explorer, Grave
  Power, Grave Touched, Poisoner and Spellfire Adept. So did the module's own effects: Vorpal Sword, Sword of
  Answering, Touch of Death and Improved Reanimation.
- **Damage rules** read midi 14.7's renamed damage records (`calculatedDamages`), falling back to the old name.
- **Website fill-in**: dnd5e 6.1 renamed the Goliath boons ("Fire's Burn (Fire Giant)") and merged the Elf, Gnome and
  Tiefling lineages into one trait each. The lineage step finds both the old and the new names.
- **Website export**: the site's species item may now carry the lineage pick as `flags.champions-guild-automation.site.choice`.
  The module already reads it, and falls back to the "Chosen:" line in older files.

## 0.44.0

Characters downloaded from the Champions Guild website now get their rules data. The website's file lists names, text
and identifiers but no mechanics: no attacks, uses, effects or scale values. Before this release a site import's
weapons couldn't attack properly, its features had no uses, and Mass Apply only reached the spells and feats that CAT
has automations for. The new `scripts/site-import.js` fills the items in when the character's sheet is first opened
(see the README). Tested with the site's Test Sorc export and with test characters built on it.

- **Compendium fill-in**: each site item gets the matching dnd5e 2024 compendium item's activities, uses and effects.
  The site's name, text, quantity, equipped, attuned, prepared state and magic bonus are kept.
  - Class features are matched through the class or subclass that grants them.
  - Weapons and armor are also matched by base item, so "Longsword +2" becomes a Longsword with +2.
  - Classes and subclasses get their scale values, so Font of Magic has its sorcery points.
  - A dagger that dnd5e had given a blank attack is replaced too.
- **Enchanted weapons**: Vicious, Flame Tongue, Frost Brand, Holy Avenger and the other compendium enchantments are
  written into the site's weapon (extra damage, magic bonus, attunement). dnd5e won't enchant a weapon that is already
  magical, and the site marks these magical.
- **Variant magic item names**: about 200 site items named "kind + base item" now carry the identifier our rules and
  CAT look for. Examples: Adamantine/Mithral/Mariner's/Smoldering/Cast-Off/Tramontane armor, Vicious/Dazzling/Vorpal/
  Dancing/Executioner's/Energy/Repeating/Returning weapons, Ring of X Resistance and Ammunition of Slaying.
- **Picks kept as text**: the site's free-text choices on Metamagic, Eldritch Invocations and Fighting Style now add
  those option items, so Mass Apply can automate them. Weapon Mastery picks become the character's mastery list.
- **Species**: the lineage picked on the site adds its trait, for example Goliath Fire → Fire's Burn, Elf Drow,
  Gnome Forest or Tiefling Abyssal. Shifter options are added too. Species resistances the site doesn't record are
  set: Aasimar, Dhampir, Dragonborn (by ancestry), Kalashtar, Reborn, Rimekin and Tiefling (by legacy).
- **Uses from text**: a feature with no compendium copy gets uses when its text states them, such as "a number of
  times equal to your Proficiency Bonus ... Long Rest".
- **Unarmed Strike** is added when the character has none.
- **Relentless Endurance**: it now also works when Hit Points reach 0 outside an attack: damage applied from a chat
  card or the token, or typed on the sheet. A trait with no uses counts as once per Long Rest.

## 0.43.1

Species check: every trait in the combined species list is now on the tracker. I re-tested the automated ones (save
Advantage, Goliath ancestries, Relentless Endurance, Celestial Revelation, Vampiric Bite, Breath Weapon, Shifter, Howl,
Past Life, Resourceful, Cold Fire Magic, Feral Pounce, Draconic Flight and others), and all of them still work.

- **Changeling Shape-Shifter restored (1.0.2)**: v0.41.0's Transmuter feature of the same name (also Shape-Shifter,
  1.0.1) had replaced it in cga-features. Mass Apply would have turned a Changeling's trait into the Transmuter's
  Polymorph.
  - Both are now in the pack, tagged for CAT with `flags.cat.automation.sourceType` (`race:changeling` and
    `subclass:transmuter`). A character built with species or subclass advancement gets the right one.
  - If a Changeling's trait came from an import with no advancement link, check that CAT's medkit shows the Changeling
    version.
- **Build**: two pack items may now share an identifier only when their CAT `sourceType` differs.
- **Species tracker**: added the Lorwyn-Shadowmoor Elven Lineages, Lorwyn Elf and Shadowmoor Elf. Their spells are
  already automated or utility-only.

## 0.43.0

The last 24 Dungeon Master's Guide magic items, the ones dnd5e has no compendium copy of. This release adds 25 new
CGA items (1.0.0, Mass Apply), the helper feature Potion of Fire Breath: Exhale Fire, the Onyx Dog summon, and the new
`scripts/item-rules-dmg.js`. Every row on the item tracker is now done or marked skip.

- **Figurines of Wondrous Power** (9 items): each one summons its creature from the dnd5e compendium for its duration.
  The days before a figurine works again are by hand.
  - **Golden Lions**: summon one lion or both.
  - **Ivory Goats**: three goats, each with its own uses. While you ride the **Goat of Terror**, a hostile creature
    that starts its turn within 30 ft makes a WIS 15 save or is Frightened (immune for 24 hours after a success).
    Its horns give a +1 Lance or a +2 Longsword. When the goat reverts, the horns and the riding effect go away.
  - **Obsidian Steed**: rolls the 10 percent chance that it ignores your orders.
  - **Onyx Dog**: a Mastiff with INT 8, Common and Blindsight 60 ft.
  - **Silver Raven**: casts Animal Messenger on the raven.
- **Cube of Summoning**: Wind the Crank rolls 1d6 and casts that summon spell at level 5 (DC 17, +9, no
  Concentration). The spell's dialog opens so you pick the form.
- **Enspelled Armor, Staff and Weapon**:
  - **Bind Spell** takes a spell name, checks the school and level, and adds a 1-charge cast activity. The cast uses
    the table's DC and attack bonus, and the item's rarity is set to match.
  - The staff rolls the d20 when its last charge is spent.
- **Instrument of the Bards** (7 items, one per instrument):
  - Each spell can be cast once per dawn. Cure Wounds is cast at the level the table lists.
  - Playing it unattuned costs a DC 15 WIS save or 2d4 Psychic, and no spell is cast.
- **Other new CGA items**:
  - **Iron Bands of Bilarro**: a ranged attack (PB + DEX) that Restrains, plus a Release activity.
  - **Keoghtom's Ointment**: heals 2d8 + 2 and ends Poisoned.
  - **Lute of Thunderous Thumping**: +2d8 Thunder, plus a Sing and Swing CHA attack.
  - **Potion of Fire Breath**: a 3-use Exhale Fire feature that lasts 1 hour.
  - **Potion of Greater Invisibility**: Invisible for 1 hour.
  - **Rival Coin**: heads or tails.
  - **Staff of the Adder**: the bite only works while the head is animate.
- **Module rules (no Mass Apply)**:
  - **Mariner's Armor**: a Swim Speed, plus the once-a-day 1d4 heal at 0 HP underwater.
  - **Walloping Ammunition**: a hit forces a DC 10 STR save or the target falls Prone.
  - **Wraps of Unarmed Power**: +N to Unarmed Strike attack and damage rolls, with Force as a damage choice.
  - **Lute of Thunderous Thumping**: an imported lute without the extra die also gets the 2d8 Thunder.
- **Note for builders**: midi links an attack activity to the item's only other utility or save when the attack's
  `otherActivityId` is blank, and then applies that activity's effects to the targets. The Staff of the Adder applied
  its own "Animate" effect to whatever it hit until its attacks were set to `"none"`.

## 0.42.0

Magic items from the Artificer and Eberron books (AU/EB), priorities 1-3: 21 new CGA items (1.0.0, Mass Apply), the
helper feat Tramontane Armor: Grasping Tendrils, and the new `scripts/item-rules-books.js`. All 39 rows to build on
the item tracker are done. The other 22 are utility or DM-run items, marked skip.

- **New CGA items**: Bellows of Strangulation, Boots of the Winding Path, Orb of Sorcery, Spell-Refueling Ring, Potion
  of Dragon's Breath, Wand of Slumber, Wand of Teeth, Arcanist's Bestiary, Traveler's Pearl, Mage's Manacle, Blossom
  Rod, Diamond Staff, Dissuader, Staff of the Lost, Martialist's Quarterstaff, Grave Reaper, Staff of Skulls, Idol of
  Good Fortunes, Spell Duelist's Trophy, Necklace of the Beastly Familiar and Workshop Wrecker.
- **Module rules (no Mass Apply)**:
  - **Passives**: Helm of Awareness (Initiative Advantage), Idol of Good Fortunes (+1 AC), Wave-Swept Weapon (Swim or
    Fly speed), Diamond Staff (Arcana) and Staff of Skulls (Intimidation). Dream Weaver: Mind Wall while Unconscious,
    and a Dream Wisdom d20 rolled after a Long Rest.
  - **Concentration**: Scholar's Anchoring Bangle, Mind Sharpener and Ring of Dedicated Focus each offer to save a
    failed Concentration roll before midi ends the spell.
  - **Reactions**: Dazzling Weapon (CON 15 or Blinded) and Repulsion Shield (push 15 ft).
  - **On hit**: Grave Reaper (+2d8 Necrotic), Goading and Dispelling Ammunition, Mage Breaker (Disadvantage on the
    Concentration save), Blood Amulet (+2d10 Necrotic), Martialist's Trip, Diamond Staff Stunning Hit, Spell Duelist's
    Trophy Dispelling Touch, Namer's Needle crits and the Keyholes Dagger reroll.
  - **Saves and checks**: Boon Companions' Bands (the matching wearer succeeds and takes no damage), and Lucky Foot
    (reroll a 1).
  - **Areas**: Dissuader's aura and Repel, Workshop Wrecker's pulse each turn, and Tramontane Armor's Grasping
    Tendrils (pull 20 ft; the helper feat comes and goes with the attuned armor).
  - **Prismatic Rune**: asks for a damage type after each Long Rest and changes a damaging spell to that type.
- **Sockets**: a GM socket rolls a save for a creature the player doesn't own.

## 0.41.0

Priority-3 class and subclass features for the Artificer and the book subclasses: 43 new CGA class features (1.0.0,
Mass Apply), plus the new `scripts/class-rules-books-p3.js`. Every row on the class-feature tracker is now done or
marked skip.

- **Artificer**:
  - **Magic Item Tinker**: charge an item with a slot, or drain one into a slot. **Spell-Storing Item** creates a
    stored-spell item that casts without a slot. **Magic Item Master**: 6 attunements.
  - **Soul of Artifice**: Cheat Death at 0 HP; Magical Guidance restores Flash of Genius on a Short Rest.
  - **Alchemist**: Chemical Mastery (Alchemical Eruption +2d8 Force; Acid/Poison Resistance; Poisoned immunity).
  - **Armorer**: Perfected Armor (bigger weapon dice, Huge Giant Stature, the Guardian pull Reaction, Infiltrator
    glimmer and flight).
  - **Artillerist**: Fortified Position (two cannons; Half Cover near them).
  - **Battle Smith**: Improved Defender (Deflect Attack deals 1d4 + INT Force).
  - **Cartographer**: Ingenious Movement (teleport after Flash of Genius), and Superior Atlas (Safe Haven; Find the
    Path once per day).
  - **Reanimator**: Refined Reanimation (Raise Dead once per day; Life Transfer).
- **Bards**: Mystical Connection (roll twice; doubles pick any spirit) and Eventide's Splendor (the inspired ally also
  turns Invisible and teleports; Lunar Vitality can use a free 1d6).
- **Clerics**: Divine Reaper (Keeper of Souls) and Divine Foreknowledge. Each comes back with a level 6+ slot.
- **Fighters**: Indomitable Teleport, Masterful Shots, Shared Resilience and Inspiring Commander.
- **Oath of the Noble Genies**: Elemental Rebuke and Noble Scion (flight; Minor Wish turns a failed save or a missed
  attack into a success).
- **Rangers**: Ancient Might (Ominous Strikes, Persistent Wrath, Timeless) and Frozen Haunt.
- **Rogues**: Voice of Death, Ghost Walk, Death's Friend, Aura of Malevolence and Dread Incarnate.
- **Sorcerers**: Shadow Walk, Umbral Form, Honed Spellfire and Crown of Spellfire (Burning Life Force, Spell
  Avoidance, flight).
- **Warlocks**: Superior Dread, Vestige Recovery and Semblance of Life (the spirit takes the vestige's place).
- **Wizards**: Song of Victory, Splintered Summons, Instinctive Charm, Harvest Undead, Death's Master (Bolster /
  Extinguish Undead), Potent Stone, Shape-Shifter and Master Transmuter.

## 0.40.0

Priority-2 class and subclass features for the Artificer and the book subclasses: 44 new CGA class features (1.0.0,
Mass Apply), with their rules in the new `scripts/class-rules-books-p2.js`. Three existing items changed and need
Mass Apply too: **Armor Model** 1.1.0, **Benign Transposition** 1.1.0 and **Sneak Attack** 1.2.0.

- **Artificer**:
  - **Magic Item Adept** and **Advanced Artifice** raise the attunement limit. Refreshed Genius returns a Flash of
    Genius use on a Short Rest.
  - **Alchemist**: Restorative Reagents casts Lesser Restoration without a slot.
  - **Armorer**: Improved Armorer's +1 is now built into the Armor Model weapons from level 9.
  - **Artillerist**: Explosive Cannon adds Firepower (+1d8) and a Detonate Reaction when the cannon is damaged.
  - **Battle Smith**: Arcane Jolt (Force damage or healing) after a magic weapon hit or a Steel Defender hit.
  - **Cartographer**: Guided Precision (+INT damage), and damage can't break your Concentration on Faerie Fire.
  - **Reanimator**: you pick the companion's modifications when it appears (Arcane Conduit, Ferocity, Bloated, Gaunt,
    Moist). Improved Reanimation makes Death Burst 4d4 and lets its Necrotic damage ignore Resistance.
- **College of Spirits**: Empowered Channeling (Power from Beyond, free Spirit Guardians, the Half Cover option).
- **College of the Moon**: Blessing of Moonlight heals an ally when a creature fails its Moonbeam save.
- **Arcana Domain**: Dispelling Recovery (a free Dispel Magic; restore it with Channel Divinity).
- **Grave Domain**: Sentinel at Death's Door halves an attack's damage.
- **Knowledge Domain**: Mind Magic casts the Divination domain spells for Channel Divinity.
- **Arcane Archer**: Curving Shot re-targets a miss; Ever-Ready Shot returns an Arcane Shot use on Initiative.
- **Banneret**: Team Tactics (Advantage after Group Recovery) and Rallying Surge (ally Reactions after Action Surge).
- **Warrior of the Mystic Arts**: Mystic Focus (slots and Focus Points both ways) and Focused Strike.
- **Oath of the Noble Genies**: Aura of Elemental Shielding, with a choice of damage type.
- **Hollow Warden**: Hungering Might and Rot and Violence (Menacing Aura blocks healing and Reactions).
- **Winter Walker**: Fortifying Soul (healing + Advantage against fear) and Chilling Retribution.
- **Phantom**: Tokens of the Departed. Soul trinkets are uses; Life Essence, Death's Knell and gaining a trinket when
  a creature dies nearby are handled.
- **Scion of the Three**: Strike Fear adds Terrify to Cunning Strike, with a repeat save and Advantage against the
  target. This needs the updated Sneak Attack.
- **Shadow Sorcery**: Beasts of Ill Omen (Summon Beast for 3 Sorcery Points, optionally without Concentration).
- **Spellfire Sorcery**: Absorb Spells.
- **Undead Patron**: Grave Touched (Necrotic conversion, Dreaded Necrosis) and Necrotic Husk (form immunity,
  Unholy Resuscitation).
- **Vestige Patron**: Vestige Power (Divine Power returns; shared Resistance near the vestige).
- **Bladesinger**: Song of Defense.
- **Conjurer**: Distant Transposition (60 ft; restore with a slot), Durable Summons and Focused Conjuration.
- **Enchanter**: Enchanting Conversationalist and Split Enchantment. Use the activity before casting; the next eligible
  spell is cast one level higher.
- **Necromancer**: Grave Power and Undead Thralls (free Animate Dead at level 4, Undead Fortitude, Withering Strike).
- **Transmuter**: Transmuter's Stone, Wondrous Alteration and Empowered Transmutation.
- Fix: Channel Divinity, Sorcery Point and other costs are now also taken when the spell is cast from a feature's cast
  activity.

## 0.39.0

Priority-1 class and subclass features for the Artificer (Eberron: Forge of the Artificer) and the subclasses from
Ravenloft: The Horrors Within, Heroes of Faerûn and Arcana Unleashed. They ship as new CGA class features (1.0.0, Mass
Apply), and their triggered parts run from module rules in `scripts/class-rules-books.js`. Four new companions are in
the Summoned Creatures compendium.

- **Artificer**:
  - **Flash of Genius**: your Reaction adds your INT modifier when you or a creature within 30 ft fails a check or save.
  - **Alchemist**: Experimental Elixir brews random elixirs after a Long Rest, or makes a chosen one for a spell slot.
    Alchemical Savant adds INT to one healing or Acid/Fire/Poison roll of your Artificer spells.
  - **Armorer**: Armor Model gives the Dreadnaught, Guardian and Infiltrator weapons (INT to hit and damage) with their
    riders: push/pull, Disadvantage against others, +1d6 once per turn. It also gives Giant Stature, Defensive Field
    and the Infiltrator's Speed and Stealth.
  - **Artillerist**: Eldritch Cannon (Flamethrower, Force Ballista with its push, Protector), one at a time. Arcane
    Firearm adds 1d8 to one damage roll of your Artificer spells.
  - **Battle Smith**: Battle Ready uses INT for magic weapons. Steel Defender comes with the Deflect Attack Reaction.
  - **Cartographer**: Adventurer's Atlas maps (+1d4 Initiative; reusing it replaces the old maps), Faerie Fire without
    a slot, and Portal Jump.
  - **Reanimator**: Jolt to Life on Spare the Dying, and a Reanimated Companion with Death Burst and Lightning
    Absorption.
- **College of Spirits**: Spirits from Beyond, with channeling after Bardic Inspiration, Controlled Channeling and all
  12 Unleash effects.
- **College of the Moon**: Inspired Eclipse (Invisible + teleport) and Lunar Vitality.
- **Arcana Domain**: Modify Magic (Fortifying / Tenacious Spell, spends Channel Divinity).
- **Grave Domain**: Circle of Mortality (Pull of Death; maximized healing at 0 HP) and Path to the Grave (the curse,
  plus extra damage on a hit).
- **Arcane Archer**: Arcane Shot and all eight options. Piercing and Seeking Shot use your bow's damage.
- **Banneret**: Group Recovery heals allies when you use Second Wind.
- **Oath of the Noble Genies**: Elemental Smite (all four options after Divine Smite). Genie's Splendor adds an
  unarmored AC option (10 + DEX + CHA).
- **Hollow Warden**: Wrath of the Wild (AC, Unnerving Aura each turn, Prowling Retribution).
- **Winter Walker**: Frigid Explorer (Cold Resistance, ignore Cold Resistance, Polar Strikes) and Hunter's Rime.
- **Phantom**: Wails from the Grave after Sneak Attack.
- **Scion of the Three**: Bloodthirst (teleport + attack when an enemy becomes Bloodied) and Dread Allegiance.
- **Shadow Sorcery**: Power of Shadow (senses; Strength of the Grave at 0 HP).
- **Spellfire Sorcery**: Spellfire Burst after you spend Sorcery Points.
- **Undead Patron**: Form of Dread with Frightful Avatar.
- **Vestige Patron**: Vestige Companion in three forms, each with its Divine Power.
- **Bladesinger**: Bladesong. INT weapon attacks, the effect ending on armor, a Shield or a two-handed attack, and the
  Arcane Recovery refund are all handled.
- **Enchanter**: Hypnotic Presence, which ends on damage or beyond 10 ft.
- **Necromancer**: Necromancy Spellbook (Necrotic Resistance, Undead Vitality).
- **Conjurer**: the existing Benign Transposition item was checked against the book.

## 0.38.1

- **Reweave Fate**, **Moment of Prescience** and **Vigilant Guardian** (Mark of Sentinel) are offered only once per
  attack. midi can check an attack's hits twice, which could have asked twice and spent a second slot or use.

## 0.38.0

Priority-3 feats and the Epic Boons from Arcana Unleashed, Heroes of Faerûn and Astarion's Book of Hungers, as new CGA
feats (1.0.0, Mass Apply). Every feat on the tracker is now done or marked skip.

- **Epic Boons:**
  - **Bloodshed**: Advantage on your next attack after an enemy drops; +PB damage once per turn while Bloodied.
  - **Bountiful Health**: +5 to Temporary Hit Points you gain; Hit Point Dice heal their maximum.
  - **Desperate Resilience** and **Furious Storm**: the Bloodied Resistance / Immunity switches on and off with your HP.
    Furious Storm also gives Disadvantage on saves against your Lightning and Thunder spells.
  - **Erupting Spellpower**: Spell Overload (dice of 1-2 become 3, damaged creatures fall Prone); the use comes back
    when you roll Initiative.
  - **Exquisite Radiance** and **Poison Mastery**: maximized Radiant (1/LR) and Poison (once per turn) damage.
  - **Fluid Forms**: shape-shift into a CR 10 Beast, Humanoid or Monstrosity with the form's HP + 20 as temp HP.
  - **Fortune's Favor**: reroll a failed save once per round.
  - **Misty Escape**: drop to 1 HP instead of 0 and turn to mist, regaining 10 HP each turn.
  - **Revelry** and **Iron Mind**: Concentration that damage can't break.
  - **Terror**: Flee, Fools! when a Frightened enemy starts its turn near you.
  - **Bright Sun**: 10 temp HP for you and allies in your Daylight Presence each turn.
  - **Soul Drinker**: regain 50 HP when an enemy drops (1/Short Rest).
  - **Blazing Dawn** (Radiant weapon damage toggle) and **Looming Shadows** (Bonus Action Dodge).
  - **Dimensional Travel** (compendium): its Teleport activity makes your next move a teleport. **Truesight** checked.
- **General feats:**
  - **Mythal Touched**: Mythal Ward table on a spell hit or failed save. +2 AC and "the spell dissipates" are applied.
  - **Elemental / Otherworldly / Soothing Familiar**: the familiar's Resistance is chosen when it appears; Energy Pulse
    bursts around it; healing near it counts 1-2 as 3.
  - **Harper Teamwork**, **Street Justice** (allies' Advantage against your grapple), **Spell Subterfuge** (Dash +
    Hide), **Bomber** (no long-range Disadvantage with Thrown weapons), **Light Bringer** (Sun's Healing),
    **Cloying Mists** (free Fog Cloud).

## 0.37.0

Priority-2 general feats from Arcana Unleashed, Heroes of Faerûn and Astarion's Book of Hungers, as new CGA feats
(1.0.0, Mass Apply).

- **Offered automatically:**
  - **Divination Adept**: Prescient Intervention gives a creature within 60 ft a second d20 when that can change the
    result. It turns an ally's failed save or miss into a success, or an enemy's hit or successful save into a failure.
    Once per Long Rest; a slot Divination spell gives the use back.
  - **Necromancy Adept**: after a slot Necromancy spell, roll up to two Hit Dice and heal the total + the slot level.
  - **Spellfire Adept**: add up to two Hit Dice to a spell's Radiant damage (once per turn). Your Radiant damage
    ignores Resistance.
  - **Love Bites** (Charmed), **Putrefy** (Poisoned), **Rebuke** (Prone): after your melee, Necrotic or Radiant
    damage, once per Short Rest each.
  - **Zhentarim Tactics**: Opportunity Attack against a creature next to you that hits you in melee.
  - **Dragonscarred**: Dragon's Terror as a Bonus Action after you deal damage with an action on your turn. Pick the
    Resistance on the Effects tab (Fire is on by default).
  - **Warlike Familiar**: your familiar's Reaction adds your Proficiency Bonus to a nearby creature's AC against a hit.
    Battle Familiar once per Long Rest without a slot.
- **Conjuration Adept**: + your spellcasting modifier on Concentration saves for a Conjuration spell.
- **Transmutation Adept**: a slot Transmutation spell on your turn raises your Speed by 5 ft per slot level.
- **Order's Resilience**: you and an adjacent ally have Advantage on Strength saves.
- **Lordly Resolve**: Standard Bearer makes up to three creatures immune to Charmed and Frightened for 1 minute and
  stands them up.

## 0.36.0

Priority-1 general feats from Arcana Unleashed, Heroes of Faerûn and Astarion's Book of Hungers, as new CGA feats
(1.0.0, Mass Apply). The module rules key on the feat's name, so D&D Beyond copies work too.

- **Offered automatically:**
  - **Spell Resistant**: when you fail a save against a spell or magic item, roll 1d6 and add it (PB/LR). Pick your
    Resistance on the Effects tab (Necrotic is on by default).
  - **Bloodlust**: Hit Point Dice of 1-2 count as 3. Sanguine Feast spends a Hit Die to heal on a hit against a
    Bloodied creature (once per turn, PB/LR).
  - **Fairy Trickster**: Flustering Strike after a hit - WIS save or Disadvantage on saves until the end of your next
    turn (PB/LR).
  - **Delicious Pain**: Toughened Flesh Reaction after Bludgeoning, Piercing or Slashing damage (1/Short Rest).
  - **Abjuration Adept**: a slot Abjuration spell gives you or an ally within 30 ft 2 x slot level Temporary Hit Points.
  - **Evocation Adept**: add up to two Hit Point Dice to an Evocation spell's damage (once per turn).
- **Cold Caster**: the first Cold hit each turn gives Frostbite (-1d4 on the target's next save before the end of
  your next turn).
- **Purple Dragon Commandant**: Encourage Ally temp HP activity; Advantage on attacks while Bloodied.
- **Treacherous Allure**: Charm Person once per Long Rest without a slot; Advantage on attacks against Charmed creatures.
- **Defense** (Fighting Style): the compendium feat's +1 AC now switches off when you aren't wearing armor.
- **Archery** checked: the compendium feat's +2 to ranged attacks works as is.

## 0.35.0

Priority-3 spells from Arcana Unleashed and Heroes of Faerûn, as new CGA spells (1.0.0, Mass Apply). Every spell on
the tracker is now done or marked skip.

- **Reactions** (offered automatically):
  - **Reweave Fate**: an ally within 60 ft rerolls a failed save or missed attack with Advantage, and a success gives
    6d10 Temporary Hit Points.
  - **Moment of Prescience**: your failed save becomes a 20, or an attack that hits you becomes a 1.
- **Elminster's Effulgent Spheres**: the spheres are the spell's uses. Energy Blast spends one, Absorb Energy halves
  elemental damage, and the spell ends when they run out.
- **Power Word Pain**: 6d8 Force. A target with 100 HP or fewer is also Charmed: Speed 10, Disadvantage on everything
  except CON saves, and a CON save or its spells fail.
- **Transfix**: Charmed and Incapacitated, and 4d8 Psychic when the target ends its turn next to you.
- **Simbul's Synostodweomer**: casting with a slot offers Hit Point Dice healing.
- **Holy Star of Mystra**: Shining Bolts, and Three-Quarters Cover while it lasts.
- **Lightning Ring**, **Dirge** and **Aura of Evasion**: auras that follow you.
- **Iron Body**, **Invulnerability**, **Zone of Amicability**: protective and helpful buffs.
- **Fractured Awareness**, **Entrancing Mirrors** and **Vision of Elapsing Eons**: repeat saves at the end of each turn.
  Vision of Elapsing Eons adds Exhaustion on each failed repeat save.
- **Wail of the Banshee**: targets with 50 HP or fewer die.
- **Detonate**: the Explosion has Disadvantage if the seed dropped its target.
- **Blade of Disaster**: Critical Hits on 18-20.
- **Illusory Dragon**: frightening presence and a Bonus Action breath.
- **Summon Dinosaur**: new CGA: Summoned Creatures actors.
- Checked: midi-qol's own 21 high-level spells (Phantasmal Force through Weird). **True Resurrection** now also ends
  Poisoned, Diseased and Cursed.
- **Fixes**: some effects used flag names midi-qol doesn't read (`advantage.ability.check` / `ability.save`), so they did nothing:
  - Shifter's **Wildhunt** (Advantage on WIS checks).
  - Gathered Whispers' **Voices from Beyond** (Disadvantage on checks).
  - **Sharp Eye** (1.0.1): Advantage on the next ability check.
  - **Shape-Shifter** (1.0.1): Advantage on CHA checks.

## 0.34.0

Priority-2 spells from Arcana Unleashed, Heroes of Faerûn and Forge of the Artificer, as new CGA spells (1.0.0,
Mass Apply), plus fixes to older spells.

- **Backlash**: offered as a Reaction when you take damage and have a 4th-level or higher slot. It reduces the damage
  by (slot)d6 + your modifier, and the attacker makes a CON save for (slot)d6 Force.
- **Alustriel's Mooncloak**: an aura for you and your allies: Half Cover and Resistance to Cold, Lightning and Radiant.
  - **Respite** (4d10 + mod healing) and **Liberation** (a Reaction that turns a failed save against Frightened,
    Grappled or Restrained into a success) each end the spell.
- **Enervation**: DEX save for 6d8 Necrotic, and a Bonus Action Drain for 2d8 on later turns. You heal half the
  Necrotic dealt, and a successful save ends the spell.
- **Festering Blast**: Line, CON save for Necrotic and Poisoned. 2d10 Poison at the start of each turn, with a repeat save.
- **Doomtide**, **Spellfire Storm** and **Grave Ground**: zones with saves on entering or ending a turn there.
  - Spellfire Storm: a creature casting a spell inside makes a CON save or the spell fails, and its slot isn't spent.
  - Doomtide: -1d6 to saves. Grave Ground: -1d6 to damage rolls.
- **Distorted Distance**: Dizzying Elongation (INT save, Psychic damage) or Shortened Space (+20 ft Speed) for each creature.
- **Negative Energy Flood**: CON save for 3d10 + 25 Necrotic. Undead gain 3d10 Temporary Hit Points instead.
- **Songal's Elemental Suffusion**: Resistance to an element you choose, Fly 30 ft (hover), and a 15-ft pulse (DEX
  save, 2d6 damage and Prone) when you cast it and at the start of each of your turns.
- **Spirit Lantern**: enemies dying near you fill the lantern with soul fragments. Spend them on Drain Life, Repair
  Undead or Ward Ally.
- **Waves of Exhaustion**: a 60-ft Cone CON save or +1 Exhaustion (never above 4). The levels are removed when the
  spell ends.
- **Mordenkainen's Lucubration**: asks which expended spell slots to recover.
- **Catnap**: up to three willing creatures sleep (Unconscious) until damaged.
- **Homunculus Servant** and **Summon Plant**: new CGA: Summoned Creatures actors that scale with the slot level.
- Checked: midi-qol's own Spare the Dying, Ensnaring Strike, Sanctuary, Dragon's Breath, Lesser Restoration, Pass
  without Trace, Web, Greater Invisibility, Mass Cure Wounds, Harm and Sunbeam. They all work as shipped.
- **Fixes** (Mass Apply again):
  - **Aura of Purity** (1.0.1) and **Circle of Power** (1.0.1) also applied Aura of Life's effect.
  - **Aura of Life** (1.0.1) applied its Necrotic Resistance twice.
  - **Cloud of Daggers** (1.0.3), **Cordon of Arrows** (1.0.2) and **Jallarzi's Storm of Radiance** (1.0.1) made
    their area Difficult Terrain, which those spells don't do.

## 0.33.0

Priority-1 spells from Arcana Unleashed and Forgotten Realms: Heroes of Faerûn, as new CGA spells (1.0.0, Mass Apply).
The spell tracker now also lists these books' spells.

- **Spellfire Flare**: one ranged spell attack per blast (one more per slot level above 1st), 2d10 Radiant each.
  Half and Three-Quarters Cover are ignored.
- **Wardaway**: CON save for 2d4 Force, Speed halved and only an action or a Bonus Action on its next turn.
  Constructs and Undead succeed automatically.
- **Uncertain Footing**: up to three creatures make an INT save or have half Speed and can't Dash. They repeat the
  save at the end of each turn.
- **Inflict Doubt**: WIS save or Disadvantage on D20 Tests, with a repeat save at the end of each turn.
- **Laeral's Silver Lance**: 120-ft Line, STR save for 3d10 Force and Prone.
- **Disruptive Tune**: 20-ft Sphere CON save. A failure ends the creature's Concentration and gives Disadvantage on
  Concentration saves.
- **Elminster's Elusion**: Advantage on saves against spells and magical effects. A successful save that would halve
  the damage negates it instead.
- **Death Armor**: Advantage on Death Saving Throws. Once per turn, a melee attacker within 5 ft that hits takes 2d4 Necrotic.
- **Cacophonic Shield**: a 10-ft Emanation that follows you, like Spirit Guardians: CON save for 3d6 Thunder and
  Deafened. You get Thunder Resistance, and ranged attacks against you have Disadvantage, until the spell ends.
- **Syluné's Viper**: Temporary Hit Points, a Climb Speed and a Venomous Bite activity (Force damage, Poisoned and
  Incapacitated). The spell ends when the Temporary Hit Points are gone.
- **Battle Familiar**: summons a Brute, Flyer or Stalker familiar (new CGA: Summoned Creatures actors). Its AC, HP
  and Rend scale with the slot, and Rend uses your spell attack.
- **Conjure Constructs**: summons the intangible spirits. Clockwork Force and Orderly Ward are Magic-action activities
  that scale with the slot you cast the spell with.
- Checked: Wither and Bloom (already in the module), plus midi-qol's own Chill Touch, Toll the Dead, Command,
  Guiding Bolt, Hellish Rebuke, Shield, Sleep, Thunderwave, Aid and Invisibility. They all work as shipped.

## 0.32.0

The last five Origin feats from the non-Player's Handbook backgrounds (priority 3). With these, every background
Origin feat that has something to automate is covered.

- **Arcane Artist**: after you cast an Illusion spell, Inspiring Magic gives an ally within 30 ft Heroic Inspiration
  (asked, 1/LR).
- **Familiar Friend** (new CGA item, 1.0.0):
  - Find Familiar once per Long Rest without a slot.
  - Fortified Familiar: the familiar gets extra Hit Points equal to twice your level when it appears.
  - Helpful Friend: Advantage on proficient skill checks while the familiar is within 5 ft. A use is spent only when
    the roll actually had Advantage.
- **Tireless Reveler**: when an ally within 60 ft spends Heroic Inspiration, you're offered Heroic Inspiration (PB/Short Rest).
- **Sharp Eye** (new CGA item, 1.0.0): an activity for the Search or Study action gives Advantage on your next ability check.
- **Tyro of the Gauntlet** (new CGA item, 1.0.0):
  - Stand as One: when an ally within 5 ft is pushed or pulled by forced movement (CAT forced movement, the Push
    mastery, or displacement), your Reaction puts it back.
  - Vigilant: a Ready activity gives the next attack against you Disadvantage.

## 0.31.0

Priority-2 Origin feats from the non-Player's Handbook backgrounds. They're module rules that find the feat on the
character, so no Mass Apply is needed. Only the four new CGA items need Mass Apply.

- **+1d4 to checks**, added automatically:
  - The 12 Dragonmark feats' Intuition: the mark's skills and tools. Mark of Making covers every artisan's tool.
  - **Arcane Eloquence**: Deception, Intimidation and Persuasion.
  - **Arcane Undertaker**: History and Medicine.
- **Dark Gifts**: right after a natural 1 on a D20 Test, the save (DC 13 + PB) is rolled and its condition applied:
  - **Aberrant Anatomy**: Stunned.
  - **Echoing Soul**: Incapacitated with half Speed.
  - **Gathered Whispers**: Deafened, with Disadvantage on checks and attacks.
  - **Living Shadow**: Incapacitated, then the Shadow's Will table is rolled at the start of your turn.
  - **Symbiotic Being**: Charmed for 1d12 hours.
  - **Watchers**: Disadvantage on D20 Tests for 1 minute, with a WIS save at the end of each turn.
  - "Until the end of your next turn" conditions are removed by the module at the right turn.
- **Passives**:
  - Mark of Passage: +5 ft Speed. Transmuted Anatomy now gets its +5 ft Speed too.
  - Mark of Storm: Lightning Resistance.
  - Touch of Death: Disadvantage on Death Saving Throws.
  - Each is skipped when the feat already has that effect.
- **Mark of Sentinel**: the Vigilant Guardian Reaction swaps places with an ally within 5 ft that is hit, and you take the hit (PB/LR).
- **Symbiotic Being**: the Sustained Symbiosis Reaction spends your largest Hit Die and adds it to a failed save.
- **Mist Walker**: the Mist Walk Reaction is offered after you take damage or fail a save against Grappled or Restrained.
  Your token's next move is a teleport (PB/LR).
- **Arcane Overload**: Power Surge adds +PB to an Evocation spell's damage (asked, 1/LR).
- **Touch of Death**: Chill Touch's Necrotic damage ignores Resistance.
- **Child of the Sun**: you and allies within 10 ft have Advantage on saves against Blinded.
- **Lords' Alliance Agent**:
  - Inspiring Strike: a Critical Hit gives a chosen ally Heroic Inspiration.
  - Reassert Honor: Advantage on your next attack against an enemy that hurt an ally within 5 ft of you.
- **Purple Dragon Rook**: Rallying Cry is offered when your Initiative is rolled.
- **Zhentarim Ruffian**:
  - Family First is asked when you join a combat with Heroic Inspiration. You and your allies then roll Initiative with Advantage.
  - Exploit Opening: an attack's damage outside your turn is rolled twice, and you choose which roll to use.
- **New CGA items (1.0.0)**:
  - **Arcane Infiltrator**: Bonus Action Dodge.
  - **Arcane Safeguard**: Bonus Action Resistance, using the CGA Resistance spell.
  - **Portal Jumper**: Portal Step makes your next move a teleport.
  - **Vampire's Plaything**: Bonus Action Dash and Disengage. Decanting offers a Potion of Healing or Antitoxin on
    each Long Rest; the previous one evaporates.
- **Fix: Survivor**'s Hypervigilance now also works on Initiative rolled from the combat tracker.

## 0.30.0

Priority-1 Origin feats granted by the non-Player's Handbook backgrounds (Arcana Unleashed, Eberron, Ravenloft,
Forgotten Realms, Lorwyn, Astarion's Book of Hungers). They're module rules that find the feat on the character, so
no Mass Apply is needed; only the new Cult of the Dragon Initiate item needs it.

- **Adding to a failed save** (a Reaction, offered only when it could still turn the save into a success):
  - **Arcane Omens**: +1d4 for you or an ally within 30 ft.
  - **Aberrant Dragonmark** and **Transmuted Anatomy**: +1d4 to a CON save.
  - **Survivor**'s Steel Yourself: +PB against Charmed or Frightened.
- **Survivor**'s Hypervigilance: an Initiative d20 of 9 or lower is rerolled.
- **Gathered Whispers**: the Unearthly Scream Reaction adds +PB AC against a hit.
- **Spellfire Spark**: damage from a spell or magic item is reduced by 1d4, once per turn.
- **Vampire Hunter**: the Vitality Ward Reaction reduces Necrotic damage by (PB)d6.
- **Shadowmoor Hexer**: a creature you've Hexed takes Psychic damage equal to PB when it hits you.
- **Cult of the Dragon Initiate** (1.0.0): Dragon's Terror (WIS save or Frightened). Inspired by Fear offers
  Heroic Inspiration.
- If a feat item has no uses of its own, the module counts them and resets them on rests.

## 0.29.0

The last species traits (priority 3): every trait on the species tracker is now done or skipped. All are module rules
(no Mass Apply).

- **Khoravar Lethargy Resilience:** when you fail a save against falling Unconscious, you're offered a success
  instead. It's usable again after 1d4 Long Rests.
- **Lupin Feral Pounce:** Unarmed Strikes deal Slashing damage. Once per turn after an Unarmed Strike hits, you're
  offered a Shove: knock Prone, or push 5 ft (move the token yourself).
- **Rimekin Cold Fire Magic:** Flame Blade deals Cold damage instead of Fire.
- **Dwarf Stonecunning:** checked; the compendium activity gives Tremorsense 60 ft for 10 minutes.

## 0.28.0

Priority-2 species traits. The four new trait items (Howl, Shape-Shifter, Longtooth, Healing Hands) need **Mass Apply
/ Update**; the rest are module rules.

- **Shifter options:** while you're shifted, **Beasthide** gives +1d6 temp HP and +1 AC, **Swiftstride** +10 ft
  Speed, and **Wildhunt** Advantage on WIS checks and no Advantage on attacks against you. **Longtooth** (1.0.0)
  adds a Fang Strike bite.
- **Lupin Howl** (1.0.0): enemies within 15 ft make a WIS save or have Disadvantage on attacks and saves until your
  next turn.
- **Changeling Shape-Shifter** (1.0.0): Advantage on Charisma checks while shape-shifted.
- **Aasimar Healing Hands** (1.0.0): heal (PB)d4, once per Long Rest.
- **Reborn:** **Knowledge from a Past Life** offers +1d6 after a failed check against a DC; **Escaped Death** gives
  Advantage on Death Saving Throws.
- **Human Resourceful:** Heroic Inspiration on a Long Rest (the compendium item was empty).
- **Dragonborn Draconic Flight:** now actually gives a Fly Speed (the compendium effect was empty).
- Checked and working as they ship: Dwarven Toughness, Cloud's Jaunt, Large Form, and the Elven Lineage, Fiendish
  Legacy and Forest Gnome spells. The spells come from the species' advancement. Hex Magic's Hex gets the module's
  Hex through Mass Apply.

## 0.27.0

Priority-1 species traits (2024 Player's Handbook and other books). Most are **module rules** that find the trait on
the character by name or identifier, so D&D Beyond characters work with no Mass Apply. The four new trait items
(Breath Weapon, Celestial Revelation, Vampiric Bite, Shifting) need **Mass Apply / Update**.

- **Save Advantage:**
  - **Brave** (Frightened) and **Fey Ancestry** (Charmed). The compendium items were empty.
  - **Dwarven Resilience** and **Construct Resilience**: Poisoned, plus Poison Resistance.
  - **Dual Mind**: WIS and CHA saves.
- **Goliath:**
  - **Fire's Burn**, **Frost's Chill** and **Hill's Tumble** are offered after a hit.
  - **Stone's Endurance** and **Storm's Thunder** are Reactions when you take damage.
  - Each spends a use. The compendium versions were manual buttons.
- **Orc:** **Relentless Endurance** is offered when you'd drop to 0 HP and leaves you at 1.
- **Dragonborn:** **Breath Weapon** (1.0.0) gets its dice from your character level, with no scale value needed. Its
  damage type follows your Draconic Ancestry (the compendium version always took Acid under fast-forward).
- **Aasimar:** **Celestial Revelation** (1.0.0) has one activity per form.
  - Once on each of your turns: +PB damage to a target you damage.
  - Heavenly Wings: Fly Speed equal to your Speed.
  - Inner Radiance: light, and PB Radiant damage to each creature within 10 ft at the end of your turn.
  - Necrotic Shroud: enemies within 10 ft save or are Frightened.
- **Dhampir:** **Vampiric Bite** (1.0.0): Bite attack, then Drain or Strengthen after a hit.
- **Shifter:** **Shifting** (1.0.0): temp HP equal to 2 × PB, plus the Shifted effect. The four options come next.
- **Warforged:** **Integrated Protection** gives +1 AC if your trait has no AC effect of its own.
- Checked and working as they ship: **Gnomish Cunning**, Halfling **Luck** (dnd5e rerolls 1s), **Adrenaline
  Rush**.

## 0.26.0

The last unchecked priority-1 items. All are module rules (no Mass Apply).

- **Ring of Resistance**, **Armor of Resistance**: dnd5e's compendium versions are enchantments that only renamed
  the ring or armor, with no resistance at all. The module now reads the damage type (or the ring's gemstone) from
  the item's name and gives the Resistance while it's worn (and attuned, for the armor).
- **Wand of the War Mage**: the enchantment's +1/+2/+3 never reached spell attacks; the module now adds it while the
  wand is held and attuned.
- **Rod of the Pact Keeper** (DMG-only): +1/+2/+3 to spell attack rolls and spell save DC while held and attuned. It
  applies to all your spells, not only Warlock ones. Regaining the slot stays manual.
- Any item that already carries its own resistance or spell bonus (such as a D&D Beyond import) is left alone.
- **Spell Scroll**: checked. A scroll made from a spell with dnd5e's Create Scroll casts it (including the module's
  automated spells) and crumbles.

## 0.25.0

Priority-3 magic items: every item on the tracker that needed building is now done. As before, most fixes are
**module rules** that work on the character's own item. New items in **CGA: Items & Equipment** need **Mass Apply /
Update**.

- New module rules:
  - **Curses:** Berserker Axe and Sword of Vengeance give Disadvantage with other weapons. When the wielder is
    damaged they make a DC 15 WIS save: a failure means Berserk, or Vengeful (must attack that creature).
  - **Spell cancelling:** Ioun Stone of Absorption and Greater Absorption cancel an enemy's spell as it's cast, using
    the stone's levels. Rod of Absorption absorbs a spell that targets only you.
  - **Saves and defence:**
    - Scarab of Protection: Advantage on saves against spells; Reaction and a charge to succeed against Necromancy
      or an Undead.
    - Ring of Warmth: Cold damage −2d8.
    - Shield of Missile Attraction: Resistance to ranged weapon attacks.
  - **Rolls:** Clockwork Amulet turns a missed attack's low d20 into a 10, once per dawn.
  - **Auras:**
    - Weapon of Warning: Initiative Advantage for allies within 30 ft.
    - Candle of Invocation: while lit, Advantage on D20 Tests within 30 ft.
    - Rod of Alertness: planted, +1 AC and saves for you and allies; held, Advantage on Perception and Initiative.
  - **Elemental and holy items:**
    - Ring of Elemental Command: Elemental Bane, plus the plane's benefits from the ring's name.
    - Talismans of Pure Good and Ultimate Evil: the fissure destroys a creature that fails; Fiends/Undead (or
      Celestials) save with Disadvantage.
  - **Shield of the Cavalier:** midi-qol no longer runs Protective Field after every bash.
- New items (1.0.0):
  - **Bag of Tricks**: roll the d8, then summon from your bag colour's table.
  - **Quaal's Feather Token (Whip)**: +9, 1d6 + 5 Force.
  - **Robe of Scintillating Colors**: Disadvantage for attackers, and the Stunned save against enemies.
  - **Wand of Wonder**: d100 roll, and the module's spells.
  - **Helm of Brilliance**: the module's Fireball and Wall of Fire.
- Checked and working as they ship: Dwarven Plate, Rod of Lordly Might, Shield of the Cavalier, Thunderous Greatclub,
  Hunting Trap, midi-qol's light sources and Eversmoking Bottle. The compendium Goggles of Night work; midi-qol's
  samples didn't change vision in testing.
- Skipped: Moonblade (its random runes and personality are the DM's to build).

## 0.24.0

Priority-2 magic items and equipment. As in 0.23.0, most fixes are **module rules** that work on the character's own
item, whatever its base weapon, with no Mass Apply. Items in **CGA: Items & Equipment** need **Mass Apply / Update**,
which resets their uses and charges, so set those again afterwards.

- New module rules:
  - **Weapons:**
    - **Executioner's Axe**: Humanoids take +2d6, and you gain that much temp HP.
    - **Giant Slayer**: +2d6 against Giants, then a STR save or Prone.
    - **Mace of Smiting**: on a 20, +7 (+14 and destroy at 25 HP or fewer against a Construct).
    - **Oathbow**: offers to swear the target; Advantage and +3d6 against it, Disadvantage with other weapons while
      it lives.
    - **Vorpal Sword**: a 20 asks: head or +30. It also ignores Slashing Resistance.
    - **Nine Lives Stealer**: a 20 against fewer than 100 HP means a CON save or slain.
    - **Hammer of Thunderbolts**: a hurled hit makes the target and every creature within 30 ft save or be Stunned;
      Giant's Bane applies with an attuned belt or gauntlets.
    - **Sword of Answering**: Reaction strike with Advantage that ignores Resistance and Immunity.
    - **Sword of Life Stealing** and **Sword of Sharpness**: 2024 versions.
  - **Staffs:**
    - **Staff of Striking**: spend up to 3 charges after a hit.
    - **Staff of Withering**: spend a charge after a hit.
    - **Staff of Thunder and Lightning**: offers its properties after a hit.
  - **Ammunition:**
    - **Ammunition of Slaying**: DC 17 CON against the named creature type, 6d10 Force.
    - **Basic Poison**: +1d4 Poison on the next Piercing or Slashing hit.
  - **Defence:**
    - **Arrow-Catching Shield**: +2 AC only against ranged attacks.
    - **Quarterstaff of the Acrobat**: Reaction +5 AC.
    - **Spellguard Shield** and **Robe of the Archmagi**: Magic Resistance. The Robe's AC switches off in armor.
    - **Ring of Spell Turning**: a saved spell of level 7 or lower has no effect.
    - **Staff of the Magi**: Advantage on saves against spells.
    - **Periapt of Wound Closure**: death saves of 9 or lower count as 10, and Hit Point Dice heal double.
    - **Cloak of Displacement**: attacks against you have Disadvantage, off for a turn after you take damage.
  - **Passive fixes:**
    - **Boots of Elvenkind** and **Cloak of Elvenkind**: Advantage on Stealth.
    - **Eyes of the Eagle**: Advantage on Perception.
    - **Slippers of Spider Climbing**: Climb Speed equal to your Speed.
    - **Gloves of Swimming and Climbing**: Climb and Swim Speed equal to your Speed.
    - **Ring of Free Action**: immune to Paralyzed and Restrained.
    - **Belt of Dwarvenkind**: its effect is switched on.
    - **Necklace of Adaptation**: Advantage against gases.
  - **Consumables:**
    - **Elixir of Health**: ends its conditions.
    - **Oil**: a creature covered in oil takes +5 Fire.
  - **Chaining:** several compendium items (Hammer of Thunderbolts, Nine Lives Stealer, Staff of Withering, Staff of
    Striking, Mace of Terror, Ring of the Ram, and others) no longer have midi-qol run their extra activity after
    every attack.
- New and fixed items (1.0.0):
  - **Built for 2024:**
    - **Tentacle Rod**: three tentacle hits on one creature in a turn mean a DEX save or Restrained, with 3d6 Psychic
      each turn.
    - **Potion of Pugilism**, **Basic Poison**, **Oil**.
    - **Dwarven Thrower**: the Force damage is only added when thrown.
  - **Repaired compendium items:**
    - **Elemental Gem**, **Horn of Valhalla**: their summon links were broken.
    - **Ring of Invisibility**: it had no activity.
  - **Cast the module's automated spells:** Staff of Power, Staff of the Magi, Staff of Fire, Staff of Frost, Staff
    of Healing, Staff of Charming, Staff of Swarming Insects, Staff of the Woodlands, Wands of Binding, Fear and
    Polymorph, Necklace of Prayer Beads, Rod of Resurrection, Robe of Stars, Ring of Shooting Stars, Cube of Force,
    Cape of the Mountebank, Cloak of the Bat, Boots of Levitation, Eyes of Charming, Oil of Slipperiness, Potions of
    Growth, Diminution and Gaseous Form, Wind Fan.
- Checked and working as they ship: the remaining priority-2 items, including the Ioun Stones, the elemental summoning
  items, the flying and climbing potions, Wand of Paralysis and the plain weapons. Dancing Sword is skipped: just
  attack with it as the Bonus Action.
- Not checked yet: 24 DMG-only items, such as the Figurines and Enspelled items, have no compendium copy to test
  against.

## 0.23.0

Priority-1 magic items and equipment (2024 Dungeon Master's Guide and Player's Handbook), plus a Hex label change.
Most weapon and reaction riders are **module rules**: they find the item on the character by its identifier or name,
so they work on the character's own D&D Beyond or compendium item, whatever base weapon it is, with no Mass Apply.
New fixed items are in the new **CGA: Items & Equipment** compendium. DMs: update, then run **Mass Apply / Update**
for those (it resets an item's uses, so re-count Necklace beads and wand charges afterwards).

- **Hex** (1.2.0): the activities are now **Cast Hex** (spends a spell slot, starts a new casting) and **Move Hex**
  (moves the curse to a new creature, no slot).
- New module rules:
  - **Holy Avenger**: +2d10 Radiant against Fiends and Undead, plus a 10-ft aura (30 ft at Paladin 17) giving you
    and allies Advantage on saves against spells and magical effects while it's equipped.
  - **Defender**: on the first attack each turn, asks how much of the +3 moves to AC until your next turn.
  - **Luck Blade**: once per Long Rest, offers a reroll of a failed attack roll or save.
  - **Gloves of Missile Snaring**: Reaction to reduce ranged or thrown weapon damage by 1d10 + DEX.
  - **Ring of Evasion**: Reaction and a charge to turn a failed DEX save into a success.
  - **Sun Blade**: +1d8 Radiant against Undead.
  - **Sword of Wounding** (2024): +2d6 Necrotic, then a DC 15 CON save or the target can't regain HP, with a repeat
    save at the end of each of its turns.
  - **Holy Water**: only hurts Fiends and Undead.
  - **Mantle of Spell Resistance**: Advantage on saves against spells.
  - **Adamantine Armor**: crits against you become normal hits.
  - **Bracers of Defense**: their +2 AC switches off in armor or with a Shield.
  - **Boots of Speed**: Opportunity Attacks against you have Disadvantage while the boots are active.
  - **Dagger of Venom**: a coated blade rolls its Poison Save on the next hit.
- New items:
  - **Necklace of Fireballs** (1.0.0): DC 15 Fireball, +1d6 per extra bead up to 5 beads.
  - **Wand of Fireballs** and **Wand of Lightning Bolts** (1.0.0): DC 15 saves, +1d6 per extra charge.
  - **Wand of Magic Missiles** (1.0.0): casts the module's Magic Missile, one more dart per extra charge.
  - **Potion of Heroism** (1.0.0): now also applies Bless.
  - **Potion of Resistance** (1.0.0): one Drink activity per damage type.
  - **Alchemist's Fire** (1.0.0): Burning, 1d4 Fire each turn.
  - **Net** (1.0.0): now applies Restrained.
  - **Dagger of Venom** (1.0.0): no longer poisons on every hit.
  - **Javelin of Lightning** (1.0.0): no Lightning Bolt pop-up after every attack; adds a separate Lightning attack.
- Checked and working as they ship:
  - **Protection items**: Cloak and Ring of Protection, Luckstone.
  - **Ability-score items**: Amulet of Health, the Belts, Gauntlets of Ogre Power, Headband of Intellect.
  - **Potions**: Healing, Invisibility, Invulnerability, Giant Strength, Speed.
  - **Weapons**: the +1/+2/+3 items, Flame Tongue, Frost Brand, Vicious Weapon, Acid, Mace of Disruption.
  - **Weapon masteries**: all eight, via Automated Masteries 5e.

## 0.22.0

Checked the remaining class features that come from dnd5e's compendium or midi-qol's sample items (93 of them).
Most work as they are. 22 got fixed copies in this module, mainly because dnd5e's version spends another feature's
uses through a compendium link that D&D Beyond-imported characters don't have (so nothing happened when you used
them), or reads class scale values for its dice. DMs: update, then run **Mass Apply / Update**.

- Now spend the right uses on imported characters: **Persistent Rage**, **Intimidating Presence** (Recharge with
  Rage), **Wild Companion**, **Wild Resurgence**, **Archdruid**, **Land's Aid**, **Nature's Sanctuary**, **Uncanny
  Metabolism**, **Superior Defense**, **Quivering Palm**, **Sorcerous Restoration**, **Sorcery Incarnate**, **Dragon
  Wings** (restore), **Eldritch Master**.
- Dice from class levels instead of scale values: **Channel Divinity** (Cleric, Divine Spark), **Land's Aid**,
  **Uncanny Metabolism**, **Wholeness of Body**.
- **Uncanny Metabolism** is offered when you roll Initiative (module rule).
- **Fast Movement** switches off in Heavy armor, **Unarmored Movement** switches off with armor or a Shield and grows
  with your Monk level, and **Danger Sense** switches off while you're Incapacitated (module rules).
- **Favored Enemy** casts the module's automated Hunter's Mark; **Faithful Steed** gets its free Find Steed cast
  (the compendium item had none); **Pact of the Chain** casts Find Familiar without trying to spend a resource that
  doesn't exist.
- Everything else on the list was checked and works as dnd5e or midi-qol ship it. The class-feature tracker has no
  rows left to build or check (the rest are skipped as manual or sheet-only).

## 0.21.0

The priority-3 class features: every class and subclass feature on the tracker that needed building is now done.
DMs: update, then run **Mass Apply / Update** on each character. New module code: `scripts/class-rules-p3.js`.

- Barbarian: **Indomitable Might** (STR totals never below your score, module rule), **Improved Brutal Strike** (two
  effects at 17), Wild Heart **Aspect of the Wilds** and **Power of the Wilds** (Falcon/Lion/Ram when you rage), World
  Tree **Travel along the Tree**, Zealot **Rage of the Gods** (with the Revivification Reaction).
- Bard: **Superior Inspiration**, Dance **Tandem Footwork** and **Leading Evasion**, Glamour **Mantle of Majesty** and
  **Unbreakable Majesty**, Lore **Peerless Skill**.
- Cleric: **Improved Blessed Strikes** (cantrip temp HP), Life **Supreme Healing**, Light **Corona of Light**,
  Trickery **Trickster's Transposition** and **Improved Duplicity**, War **War God's Blessing** and **Avatar of Battle**.
- Druid: Moon **Lunar Form**; **Improved Elemental Fury** and Sea **Oceanic Gift** as reminders.
- Fighter: **Studied Attacks**; Battle Master **Relentless** (a free d8 maneuver when out of dice), **Bait and Switch**,
  **Commanding Presence**, **Tactical Assessment**; Champion **Survivor**; Psi Warrior **Guarded Mind**, **Bulwark of
  Force**, **Telekinetic Master**.
- Monk: **Disciplined Survivor**, **Perfect Focus**, Mercy **Flurry of Healing and Harm** uses, Shadow **Cloak of
  Shadows**, Elements **Stride of the Elements** and **Elemental Epitome**.
- Paladin: **Restoring Touch**, Devotion **Smite of Protection**, Glory **Glorious Defense** and **Living Legend**,
  Ancients **Undying Sentinel** and **Elder Champion**, Vengeance **Soul of Vengeance** and **Avenging Angel**.
- Ranger: **Relentless Hunter**, **Precise Hunter**, **Foe Slayer** (Hunter's Mark d10), Fey Wanderer **Beguiling
  Twist** and **Misty Wanderer**, Gloom Stalker **Stalker's Flurry** and **Shadowy Dodge**, Hunter **Superior Hunter's
  Prey**; Beast Master **Bestial Fury** as a reminder.
- Rogue: **Improved Cunning Strike** (a second effect), **Elusive**, **Stroke of Luck**, Arcane Trickster **Magical
  Ambush**, Assassin **Envenom Weapons** and **Death Strike**, Soulknife **Psychic Veil** and **Rend Mind**.
- Sorcerer: Aberrant **Revelation in Flesh** and **Warping Implosion**, Clockwork **Trance of Order** and **Clockwork
  Cavalcade**, Wild Magic **Bend Luck**, **Controlled Chaos** (two surge rolls) and **Tamed Surge**.
- Warlock: Archfey **Beguiling Defenses**, Celestial **Celestial Resilience** and **Searing Vengeance**, Great Old One
  **Clairvoyant Combatant** and **Thought Shield**; **Gift of the Protectors** as a reminder.
- Wizard: Abjurer **Spell Resistance**, Diviner **The Third Eye**, Evoker **Overchannel**.
- Already covered by earlier automation (items added for the tracker): Deflect Energy, Aura Expansion, Ultimate Combat
  Superiority, Greater Portent, Devious Strikes.
- Updated: Rage 1.2.0, Combat Superiority 1.2.0, Dread Ambusher, Sneak Attack, Brutal Strike, Wild Magic Surge
  (1.1.0), Hunter's Mark and Hex (1.1.0).
- Fix: items whose icon pointed at a file that doesn't exist in Foundry now use real icons (Assassinate, Circle Forms,
  Dreadful Strikes, Eldritch Strike, Expert Divination, Illusory Self, Invoke Duplicity, Psychic Blades, Rage of the
  Wilds, Shadow Step, Soul Blades, Telekinetic Adept, Cloud of Daggers, Conjure Volley, Cordon of Arrows, Hail of
  Thorns, Lightning Arrow, Thorn Whip, Beast of the Sea).

## 0.20.0

All 81 priority-2 class features from the 2024 Player's Handbook. DMs: update, then run **Mass Apply / Update** on
each character. The rules marked "(module rule)" work as soon as the module updates; the new module code is in
`scripts/class-rules-p2.js`.

- Barbarian: **Brutal Strike** (prompt before a reckless Strength attack: extra d10s and Forceful/Hamstring, at 13
  Staggering/Sundering), **Relentless Rage** (automatic CON save at 0 HP, module rule), **Retaliation** (Reaction
  when damaged). Wild Heart **Rage of the Wilds** (Bear resistances, Eagle, Wolf aura), World Tree **Vitality of the
  Tree** and **Branches of the Tree** (turn-start prompts, module rule), Berserker **Mindless Rage**, Zealot
  **Warrior of the Gods**, **Fanatical Focus** and **Zealous Presence**. These riders are added when your Rage starts.
- Bard: **Countercharm** (reroll with Advantage, module rule). Valor **Combat Inspiration** (your Bardic Inspiration
  can also add to damage or to AC). Dance **Dazzling Footwork**. Glamour **Beguiling Magic** and **Mantle of
  Inspiration**.
- Cleric: **Sear Undead**. Light **Radiance of the Dawn** and **Improved Warding Flare**. Trickery **Blessing of the
  Trickster** and **Invoke Duplicity** (a duplicate token; Advantage when you flank with it). War **Guided Strike**
  (+10 to a near miss, module rule).
- Druid: **Circle of the Land Spells** (Choose Land adds that land's spells), Moon **Improved Circle Forms** (+WIS to
  CON saves and a Radiant option in beast form) and **Moonlight Step**, Sea **Aquatic Affinity**, Stars **Star Map**
  (free Guiding Bolts) and **Cosmic Omen** (Weal/Woe rolled on a Long Rest).
- Fighter: **Tactical Mind**, **Indomitable** and **Heroic Warrior**; Battle Master **Ambush**, **Commander's
  Strike**, **Evasive Footwork**, **Feinting Attack**, **Lunging Attack**, **Maneuvering Attack**, **Rally** and
  **Sweeping Attack**; Eldritch Knight **Eldritch Strike**; Psi Warrior **Telekinetic Adept**.
- Monk: **Empowered Strikes** (Force Unarmed Strikes), **Heightened Focus** (Patient Defense temp HP), Mercy
  **Physician's Touch** (Hand of Healing ends a condition), Shadow **Shadow Arts** and **Shadow Step**, Elements
  **Elemental Burst**.
- Paladin: **Aura of Courage**, **Aura of Devotion**, **Aura of Warding** and **Aura of Alacrity** (kept up to date
  as tokens move), Glory **Inspiring Smite** and **Peerless Athlete**, Ancients **Nature's Wrath**, Vengeance
  **Relentless Avenger**.
- Ranger: Fey Wanderer **Otherworldly Glamour**, Gloom Stalker **Umbral Sight**, Hunter **Defensive Tactics**
  (Multiattack Defense is a module rule), Beast Master **Exceptional Training** (a reminder item).
- Rogue: **Steady Aim**; Soulknife **Psi-Bolstered Knack** and **Soul Blades** (Homing Strikes, Psychic Teleportation).
- Sorcerer: Aberrant **Psychic Defenses**, Clockwork **Restore Balance** and **Bastion of Law**, Draconic
  **Elemental Affinity**, Wild Magic **Wild Magic Surge** and **Tides of Chaos**.
- Warlock: **Eldritch Smite**, **Lifedrinker**, Archfey **Misty Escape**, Celestial **Radiant Soul**, Fiend **Dark
  One's Own Luck**, Great Old One **Psychic Spells** and **Eldritch Hex**.
- Wizard: Abjurer **Projected Ward** (works with midi-qol's Arcane Ward), Diviner **Expert Divination**, Evoker
  **Potent Cantrip**, **Sculpt Spells** and **Empowered Evocation**, Illusionist **Illusory Self**.
- Updated: Rage, Bardic Inspiration, Combat Superiority, Martial Arts, Monk's Focus, Hand of Healing, Wrath of the Sea
  (1.1.0) and Psionic Power (1.1.0, the Soulknife now gets the right number of dice).
- Fix: **Heat Metal** (1.0.1) and **Phantasmal Killer** (1.0.2) now really give Disadvantage on ability checks (they
  used the wrong midi-qol flag).

## 0.19.0

The rest of the priority-1 class features: Druid forms and the Beast Master's companion. DMs: update, then run
**Mass Apply / Update** on each Druid and Beast Master.

- Druid: **Wild Shape** (1.0.0) uses dnd5e's Transform: a Compendium Browser of the Beast forms your level allows
  (no Fly Speed before 8). You keep your Hit Points, mental scores and features, and gain temp HP equal to your Druid
  level. The module's summoned spirits are now hidden from that browser (turn them back on under Compendium Browser
  Sources if you want them).
- Circle of the Moon: **Circle Forms** (1.0.0) adds a "Wild Shape (Circle Forms)" activity: CR up to Druid level / 3,
  AC at least 13 + WIS, temp HP equal to three times your Druid level, Moon spells castable. It spends a Wild Shape use.
- Circle of the Stars: **Starry Form** (1.0.0) spends a Wild Shape use and asks for a constellation. Archer gets the
  Luminous Arrow activity, Chalice heals a creature within 30 ft after you heal with a spell slot, and Dragon treats
  INT/WIS check and Concentration rolls of 9 or lower as 10. At 10 the dice become 2d8, the Dragon gives fly 20 and
  Change Constellation is available; at 14 you resist B/P/S damage. You shed light while the form lasts.
- Circle of the Sea: **Wrath of the Sea** (1.0.0) spends a Wild Shape use for the Ocean Spray effect. The Spray
  activity forces a CON save: WIS-modifier d6 Cold damage, and the target is pushed 15 ft on a failure. At 10
  (Stormborn) you also fly and resist Cold, Lightning and Thunder.
- Ranger, Beast Master: **Primal Companion** (1.0.0) summons a Beast of the Land, Sea or Sky from the Summoned
  Creatures compendium. It has AC 13 + your WIS, HP that scales with your Ranger level, your spell attack bonus,
  +WIS damage and Primal Bond. Summoning a new beast makes the old one vanish.
- Fix: outdated copies of summoned creatures were not being cleared after a module update (an error on world load).

## 0.18.0

The first class features: 40 priority-1 class and subclass features from the 2024 Player's Handbook, plus a
Chromatic Orb fix. DMs: update, then run **Mass Apply / Update** on each character. Aura of Protection, Deflect
Attacks, Parry, Protective Field, Precision Attack, Cutting Words, Dark One's Blessing, Portent's Long Rest roll,
Rage upkeep and the Martial Arts Finesse property are module rules, so they work as soon as the module updates.

- Barbarian: **Rage** (resistance, STR advantage, Rage Damage on Strength attacks, ends Concentration, ends at the
  end of a turn you didn't attack, force a save or use Extend Rage; not from level 15), **Reckless Attack** prompt,
  **Frenzy**, **Divine Fury**.
- Bard: **Bardic Inspiration** (the inspired creature is asked to add the die after a failed attack or save, or on a
  check), **Cutting Words** (Reaction prompt when an enemy's attack within 60 ft would hit).
- Cleric: **Divine Strike** and **Potent Spellcasting**, **Disciple of Life**, **War Priest**.
  Druid: **Primal Strike** and **Potent Spellcasting**.
- Fighter: **Combat Superiority** with the maneuver prompt after hits (Distracting Strike, Goading, Menacing,
  Pushing, Trip, Disarming), **Precision Attack**, **Parry**, **Riposte**; Psi Warrior **Psionic Power** (Psionic
  Strike, Protective Field, Telekinetic Movement).
- Monk: **Martial Arts** (die, Finesse and the better of STR/DEX on Monk weapons and the Unarmed Strike),
  **Monk's Focus** (Flurry of Blows makes the strikes), **Deflect Attacks** (with Redirect), **Stunning Strike**,
  **Evasion**, Mercy's **Hand of Harm** and **Hand of Healing**, **Open Hand Technique**.
- Paladin: **Aura of Protection** for you and allies in range, updated as tokens move.
- Ranger: **Dreadful Strikes**, **Dread Ambusher**, **Hunter's Prey** (Colossus Slayer automatic).
- Rogue: our own **Sneak Attack** (2024 rules) with **Cunning Strike** choices, **Evasion**, **Assassinate**,
  **Psychic Blades**.
- Warlock: **Steps of the Fey**, **Healing Light**, **Dark One's Blessing**. Wizard: **Portent** (rolled on every Long
  Rest; Use Portent sets the targeted creature's next d20).
- Fixed: **Chromatic Orb** (1.0.1) - once the orb leaps it no longer needs to be within 90 ft of you, only within
  30 ft of the creature it leaps from.

## 0.17.0

- New module setting **Saving throw cards** (Configure Settings -> Champions Guild Automation), default
  **Condensed**: saving throws are listed on the spell or ability card that forced them (one row per creature with
  its roll and pass/fail), instead of a separate chat card per save. It turns on dnd5e's per-player "Summary Chat
  Cards" setting for everyone (and midi-qol's saves-section summary). "Separate cards" turns it off for everyone;
  "Each player's choice" leaves it alone. No Mass Apply needed.

## 0.16.0

The last feats: the priority-3 general feats and the Epic Boons. Every feat in the Player's Handbook is now
automated, verified as standard, or left to the sheet/table. DMs: update, then run **Mass Apply / Update**. Medium
Armor Master's switch, Boon of Fortitude's healing, Last Stand, Shadowy Form and Free Casting are module rules.

- New feats:
  - **Athlete** (Climb Speed = Speed), **Dual Wielder** (off-hand attacks with any one-handed melee weapon),
    **Skulker** (Blindsight 10 ft).
  - **Chef**: Bolstering Treat activity (PB treats per Long Rest, PB Temp HP each).
  - **Medium Armor Master**: +1 AC switches on automatically in Medium armor with DEX 16+.
  - **Poisoner**: your Poison damage ignores Resistance; Apply Poison uses a dose and the coated weapon's next
    damaging hit forces a CON save (2d8 Poison and Poisoned until the end of your next turn).
- New Epic Boons:
  - **Combat Prowess**: Peerless Aim offers +99 to a missed attack (a hit, not a critical), once per round.
  - **Energy Resistance**: Choose Resistances activity; Energy Redirection Reaction sends 2d12 + CON of a chosen
    type at a creature (DEX save).
  - **Fate**: +2d4 prompt on your own missed attack or failed save; Improve Fate activity for others' rolls.
    Recharges on Initiative or a rest.
  - **Fortitude**: HP max +40; healing adds your CON modifier once per turn.
  - **Irresistible Offense**: B/P/S damage ignores Resistance; a natural 20 adds your STR or DEX score.
  - **Recovery**: Last Stand (drop to 1 HP and heal half your max, once per Long Rest, automatic) and Recover
    Vitality (spend d10s from a pool of ten).
  - **Speed** (+30 ft; Escape Artist ends Grappled), **Spell Recall** (Free Casting), **Night Spirit**
    (Resistance only outside Bright Light; Merge with Shadows).

## 0.15.0

The priority-2 feats, and Lucky now asks before you roll. DMs: update, then run **Mass Apply / Update** on each
character. Lucky's saving-throw prompt, Interception and Protection are module rules, so they work as soon as the
module updates.

- Changed: **Lucky** (1.2.0). Before you roll a saving throw that doesn't already have Advantage, you're asked
  whether to spend a Luck Point for Advantage (real Advantage, decided before any die is rolled). The 0.14.0
  "reroll after a failed save" prompt is gone. Saves that already have Advantage (War Caster on Concentration,
  Magic Resistance against spells, effects) don't ask.
- New feats:
  - **Charger**: after a melee hit on your turn, if you moved 10+ ft this turn, pick +1d8 damage or a 10-ft push
    (once per turn).
  - **Crusher**: push 5 ft prompt on a Bludgeoning hit (once per turn); a Bludgeoning crit gives attacks against the
    target Advantage until your next turn.
  - **Slasher**: a Slashing hit cuts the target's Speed by 10 ft until your next turn (once per turn); a Slashing crit
    gives it Disadvantage on attacks.
  - **Piercer**: rerolls the lowest Piercing damage die if it's below average (once per turn); a Piercing crit rolls
    one extra die.
  - **Shield Master**: Shield Bash prompt (STR save, push 5 ft or Prone) once per turn; Interpose Shield means no
    damage on a successful DEX save while holding a Shield (automatic; mark your Reaction yourself).
  - **Grappler**: Advantage against creatures you grapple; Punch and Grab prompt after an Unarmed Strike hit.
  - **Tavern Brawler** and **Unarmed Fighting**: bigger Unarmed Strike damage (1d4 rerolling 1s / 1d6, 1d8 with no
    weapon or Shield), Tavern Brawler's push, Unarmed Fighting's Grapple Damage activity.
  - **Crossbow Expert**, **Spell Sniper** (midi-qol doubles spell attack range; the book adds 60 ft) and **Speedy**
    (+10 ft; melee attacks against you on your own turn have Disadvantage).
  - **Durable** (Advantage on Death Saves; Speedy Recovery), **Musician** (Heroic Inspiration to up to PB allies),
    **Inspiring Leader** (Temp HP = level + WIS/CHA modifier, up to six), **Telekinetic** (Telekinetic Shove).
  - **Elemental Adept**: pick the type once; your damage of that type ignores Resistance (book: spells only) and your
    spells' 1s on its dice count as 2s.
  - Fighting styles: **Blind Fighting**, **Thrown Weapon Fighting**, **Interception** and **Protection** (the last
    two ask the ally's player before the attack/damage).
- **Sharpshooter** 1.0.1: shares its "no Disadvantage with an enemy nearby" setting with Crossbow Expert and Spell
  Sniper so owning several of them works.

## 0.14.0

The first batch of feats: the 16 priority-1 feats from the 2024 Player's Handbook. DMs: update, then run
**Mass Apply / Update** on each character. Heavy Armor Master, Mage Slayer's Concentration Breaker and Alert's
Initiative Swap prompt are module rules, so they work as soon as the module updates.

- New feats:
  - **Alert**: Proficiency Bonus to Initiative. Once everyone on your side has rolled Initiative, you're asked
    whether to swap with a willing ally (neither Incapacitated); the Initiative Swap activity opens it again.
  - **Tough**: Hit Point maximum +2 per character level.
  - **Savage Attacker**: once per turn on a weapon hit, the weapon's damage is rolled twice and the higher counts.
  - **Healer**: Battle Medic (uses a Healer's Kit use and one of the target's Hit Point Dice; heals the die, 1s
    rerolled, + Proficiency Bonus) and Healing Rerolls on your spells' healing dice.
  - **Great Weapon Master**: +Proficiency Bonus damage on Heavy weapon hits on your turn; after a melee crit or
    dropping a creature to 0 HP you're offered the Hew Bonus Action attack.
  - **Sharpshooter**: ranged weapon attacks ignore Half/Three-Quarters Cover and get no Disadvantage at long range
    or with an enemy within 5 ft.
  - **War Caster**: Advantage on Concentration saves.
  - **Mage Slayer**: creatures you damage have Disadvantage on the Concentration save; Guarded Mind offers to turn a
    failed INT/WIS/CHA save into a success (once per Short or Long Rest).
  - **Heavy Armor Master**: in Heavy armor, Bludgeoning/Piercing/Slashing damage from an attack that hits you is
    reduced by your Proficiency Bonus.
  - **Defensive Duelist**: Parry Reaction when a melee attack hits you while you hold a Finesse weapon (+PB AC until
    the start of your next turn).
  - **Polearm Master**: Pole Strike Bonus Action attack (d4 + STR Bludgeoning).
  - **Sentinel**: Halt - after a melee hit on someone else's turn you're asked whether it was an Opportunity Attack;
    if so the target's Speed is 0 for the rest of the turn.
  - **Great Weapon Fighting**, **Dueling** and **Two-Weapon Fighting** fighting styles.
- Changed: **Lucky** (1.1.0) now asks whether to spend a Luck Point when you fail a saving throw (the save is
  rerolled and the higher roll counts, the same odds as Advantage).
- The module now uses socketlib (already installed with midi-qol) so a player's Alert swap can change an ally's
  Initiative.

## 0.13.0

The last Player's Handbook spells, built from the book text, plus fixes where earlier versions didn't match the book.
Every spell on the list is now automated or deliberately left to the table. DMs: update, then run
**Mass Apply / Update**.

- New:
  - **Cordon of Arrows**: 4 pieces of ammunition (+2 per slot level) guard 30 ft; each enemy entering or ending its
    turn there saves or takes 2d4 piercing, using up a piece; the area disappears when none are left.
  - **Crown of Madness**: Charmed with forced attacks; repeat save at the end of each turn.
  - **Aura of Purity**: poison resistance in a 30-ft aura (Advantage on the condition saves is the player's to
    claim).
  - **Circle of Power**: Advantage on saves against magic, and no damage on a successful half-damage save, in a
    30-ft aura.
  - **Fount of Moonlight**: radiant resistance, +2d6 radiant on melee hits, and the Reaction that blinds an attacker.
  - **Grasping Vine**: 4d8 bludgeoning and Grappled, Lash Again as a Bonus Action (drag the pull yourself).
  - **Jallarzi's Storm of Radiance**: Blinded and Deafened inside; radiant and thunder save on appearing, entering
    or ending a turn there.
  - **Swift Quiver**: two bow or crossbow attacks now and with Two More Shots each turn, no ammunition used.
  - **Yolande's Regal Presence**: enemies in the 10-ft emanation save or take psychic damage, fall Prone and are
    pushed 10 ft.
- Fixed to match the book:
  - **Hail of Thorns** and **Lightning Arrow**: now instantaneous, with no concentration. After a ranged weapon
    attack (a hit, for Hail of Thorns) you're asked whether to cast it and with which slot. Lightning Arrow's 4d8
    replaces the weapon's damage, or deals half on a miss.
  - **Blinding Smite**: lasts 1 minute without concentration.
  - **Banishing Smite**: the target now gets a Charisma save before it's banished.
  - **Aura of Vitality**: the repeat heal happens at the start of your turns, not as a Bonus Action.
  - **Hunger of Hadar**: upcasting adds to the cold damage only (the book has you pick one).
- Tracker: Primordial Ward removed (it isn't in the 2024 Player's Handbook); Fount of Moonlight added.

## 0.12.0

21 priority-3 spells, each tested in a live v14 world. DMs: update, then run **Mass Apply / Update**.

- **Areas**:
  - Gust of Wind: STR save or pushed 15 ft, again for a creature ending its turn in the line.
  - Sleet Storm: DEX save or Prone and lose Concentration on entering or starting a turn there.
  - Wall of Thorns: the slashing save on entering the wall or ending a turn in it.
  - Incendiary Cloud: the fire save on entering or ending a turn in the cloud.
  - Earthquake: Prone and lose Concentration when cast and for creatures ending their turn in the area.
  - Conjure Celestial: your allies in the pillar are healed, everyone else makes the searing save.
  - Aura of Life: a 30-ft aura that moves with you; necrotic resistance, and allies at 0 HP regain 1 HP.
- **Summons**: Giant Insect, Faithful Hound (it bites the nearest enemy within 5 ft at the start of your turn),
  Conjure Fey (its extra damage dice counted one slot level too many; fixed), Create Undead.
- **Blink**: the d6 is rolled at the end of each of your turns; 4-6 makes you Ethereal until your next turn.
- **Dispel Magic**: ends spell effects on the target up to the slot level and rolls the check for higher ones.
- **Compulsion**: repeat save at the end of each turn.
- **Power Word Kill**: a creature at 100 HP or fewer dies; otherwise 12d12 psychic.
- Compendium versions with notes for the parts the DM runs: Wind Wall, Globe of Invulnerability, Wall of Ice,
  Symbol, Tsunami, Prismatic Wall.
- **Conjure Elemental** 1.0.1: the spirit's own save damage counted one slot level too many.

## 0.11.0

The 29 priority-3 spells to verify, each cast in a live v14 world. DMs: update, then run **Mass Apply / Update**.

- Worked as-is (now shipped so every table gets the same version): Levitate, Mind Spike, See Invisibility,
  Spider Climb, Suggestion, Gaseous Form, Revivify, Freedom of Movement, Antilife Shell, True Seeing, Fire Storm,
  Mind Blank, Power Word Heal.
- Fixed:
  - **Charm Person / Charm Monster**: the charm now ends when the target takes damage.
  - **Dominate Beast / Person / Monster**: the target repeats the save each time it takes damage.
  - **Calm Emotions**: applied both effects at once; now you pick one (the indifference ends on damage).
  - **Glyph of Warding**: Explosive Rune always dealt Acid with fast-forwarded rolls; now pick the type.
  - **Freezing Sphere**: its damage had no type; it's Cold.
  - **Resilient Sphere**: the enclosed creature can't be damaged from outside.
  - **Contagion**: pick the ability; the repeat saves are rolled and counted (three successes end it, three failures
    make it last 7 days).
  - **Sunburst**: Blinded creatures repeat the save at the end of each turn.
  - **Maze**: the banished creature's token is hidden until the spell ends.
  - **Holy Aura**: a 30-ft aura that moves with you; allies inside get Advantage on saves and attackers have
    Disadvantage; a Fiend or Undead that hits one in melee makes the CON save or is Blinded.
  - **Arcane Vigor**: heals you (it rolled but healed no one) with the Hit Die size you pick, more dice when upcast.
  - **Heroes' Feast**: Consume Feast now raises the Hit Point maximum by 2d10 as well.
- New: **Power Word Fortify** (Player's Handbook): divide 120 temporary hit points between up to six creatures.

## 0.10.0

The 8 Player's Handbook Summon spells, with their spirits in a new compendium, **CGA: Summoned Creatures** (24
spirits, one per form). No D&D Beyond or Plutonium import needed. DMs: update, then run **Mass Apply / Update**.

- **Summon Beast, Fey, Undead, Aberration, Construct, Elemental, Celestial, Fiend**: pick the form when you cast. The
  spirit's AC, Hit Points and damage scale with the slot level; its attacks and save DCs use the caster's spell attack
  bonus and spell save DC. It's removed when concentration ends, and disappears when it drops to 0 Hit Points.
- Automated abilities:
  - Undead: Ghostly touch frightens; Putrid's Festering Aura poisons creatures starting their turn next to it, and
    its Rotting Claw paralyzes a Poisoned target.
  - Aberrant: Slaad regenerates 5 HP each turn and its Claw blocks healing; Mind Flayer's Whispering Aura hits
    creatures next to it at the start of its turn.
  - Construct: Metal's Heated Body burns melee attackers; Stone's Stony Lethargy halves the speed of enemies that
    start their turn within 10 ft and fail the save.
  - Fey Step: Fuming gives Advantage on the next attack, Mirthful charms (until damaged).
  - Fiend: Magic Resistance; the Demon's Death Throes explode when it drops to 0 HP or the spell ends.
  - Celestial: Healing Touch (once per day) and the Defender's Radiant Mace temporary HP activity.
- Left to the table: the number of attacks in a Multiattack (half the spell's level), Pack Tactics, teleports,
  Tricksy's darkness, Clay's reaction, and the Yugoloth's teleport.
- Players summon the spirit themselves only if they're allowed to create actors (Foundry's "Create New Actors"
  permission) or the GM has summoned that spirit once before in the world. This is how dnd5e's own summons work too.
- **New module rule**: after a module update, the GM's client removes the world's cached copies of our spirits that
  aren't on a map, so the next summon uses the updated version.
- Fire Shield's retaliation code now also sees effects that come from items (needed for Heated Body); Fire Shield
  itself is unchanged.

## 0.9.0

14 summon and Conjure spells, plus a concentration fix for spells released in 0.5.0 to 0.8.0. DMs: update, then run
**Mass Apply / Update** (27 earlier spells are marked out of date because of the fix).

- **Summons** (placed when you cast; removed when concentration ends): Find Familiar, Find Steed, Animate Dead,
  Animate Objects, Bigby's Hand, Mordenkainen's Sword, Summon Dragon.
- **Summons that hurt creatures near them** (the module rolls the save automatically, once per turn):
  - Flaming Sphere: a creature ending its turn within 5 ft, or that you roll the sphere next to.
  - Conjure Animals: an enemy that comes within 10 ft of the pack, ends its turn there, or that the pack moves near.
  - Guardian of Faith: an enemy moving within 10 ft or starting its turn there; it vanishes after 60 damage.
  - Conjure Elemental: an enemy entering its space or starting its turn within 5 ft is Restrained (8d8 of the
    element's type); it saves at the start of its turns, taking 4d8 on a failure.
- **Conjure Woodland Beings**: a 10-ft emanation that moves with you; enemies save when it reaches them or they end a
  turn in it.
- **Conjure Minor Elementals**: pick the type; your attacks that hit a creature within 15 ft deal +2d8 of it.
- **Polymorph**: the save and a "Polymorphed" marker that ends with your concentration; the DM drags the Beast onto the
  creature's sheet to transform it.
- **Concentration fix**: using a spell's later activity (Siphon Life, Call Another Bolt, Arc Lightning, Heal in the
  Aura, Flame Blade's attack) or an area's save started a new concentration, which ended the old one (and with it the
  spell's effects and summons). Those activities no longer touch concentration.
- **New module rules (no Mass Apply needed)**: effects a concentration spell puts on creatures later (from its area,
  repeat saves or summons) now end with that concentration; summons with damaging auras are handled as listed above.
- Not done yet: the Player's Handbook "Summon" spells (Beast, Fey, Undead, Aberration, Construct, Elemental,
  Celestial, Fiend) need stat blocks that aren't in the free compendium.

## 0.8.0

23 more priority-2 spells, each tested in a live v14 world. DMs: update, then run **Mass Apply / Update**.

- **Areas** (the placed template becomes an area that acts on creatures automatically, once per turn):
  - Cloud of Daggers (new), Grease, Evard's Black Tentacles, Cloudkill, Insect Plague, Blade Barrier, Wall of Fire:
    damage or a save when the area appears, when a creature enters it and when it ends its turn there.
  - Stinking Cloud: CON save at the start of each turn in the cloud; Poisoned until the end of that turn.
  - Hunger of Hadar (new): Blinded inside, cold at the start of a turn there, DEX save or acid at the end.
  - Spike Growth: 2d4 Piercing for every 5 ft a creature moves into or within the area, rolled when the token moves.
  - Entangle: the compendium version works (the escape check stays manual).
  - Drag an area to move it (Cloud of Daggers, Cloudkill).
- **Type choices** (fast-forwarded rolls always picked the first damage type, so each type is its own activity):
  Sorcerous Burst, Chromatic Orb (matching dice let the orb leap to another creature within 30 ft, once per slot
  level), Elemental Weapon (new; +1/+2/+3 and 1d4/2d4/3d4 by slot).
- **Your next ranged weapon attack**: Hail of Thorns (new; thorns burst around the target on a hit) and Lightning
  Arrow (new; 4d8 lightning instead of the weapon's damage, half on a miss, and a burst within 10 ft).
- **Bestow Curse**: pick the curse and ability; the attack curse gives Disadvantage only against you, the action curse
  asks for a WIS save each turn, and the resilience curse adds 1d8 necrotic to your attacks and spells against it.
- **Confusion**: no Reactions, a d10 behaviour roll at the start of each turn, and a repeat save at the end.
- **Blade Ward** (new): attackers subtract 1d4. **Aura of Vitality** (new): 2d6 heal now and as a Bonus Action
  each turn. **Crusader's Mantle** (new): you and allies within 30 ft add 1d4 radiant to weapon hits.
  **Steel Wind Strike** (new): a separate attack against each of up to five creatures, then teleport.
  **Counterspell**: the compendium version works.
- **Module fix (no Mass Apply needed)**: effects that an area gives while a creature stands in it (Spirit Guardians'
  half speed, Hunger of Hadar's blindness, Crusader's Mantle) now end when the creature leaves the area or the spell
  ends. Before, Spirit Guardians' half speed stayed on.

## 0.7.0

25 more priority-2 spells, each tested in a live v14 world. DMs: update, then run **Mass Apply / Update**.

- **Repeat saves** (rolled automatically at the end of the creature's turn, against the caster's DC):
  Blindness/Deafness (now you pick which), Ray of Enfeeblement (a successful save gives Disadvantage on its next
  attack), Slow (also no Reactions), Phantasmal Killer (Disadvantage on checks and attacks, psychic damage again on
  each failed save; the compendium copy never asked for a save), Synaptic Static (new, -1d6 to attacks, checks and
  concentration saves).
- **Tasha's Hideous Laughter**: repeat save at the end of each turn, and with Advantage each time it takes damage.
- **Smites** (also offered by the Paladin's Smite prompt): Shining Smite (attacks against the target have
  Advantage), and new Blinding Smite (Blinded, repeat CON save), Staggering Smite (WIS save or Stunned until the end
  of your next turn) and Banishing Smite (a target left at 50 HP or fewer is banished until the spell ends).
- **Banishment**: the banished creature's token is hidden until the spell ends.
- **Heroism**: temp HP equal to your spellcasting modifier at the start of each of the target's turns.
- **Fire Shield**: pick warm or chill; melee attackers within 5 ft take 2d8 Fire or Cold.
- **Repeatable spells** (a no-slot activity for later turns): Vampiric Touch (you heal half the damage),
  Call Lightning (Call Another Bolt), Witch Bolt (new; Arc Lightning as a Bonus Action), Heat Metal (Reheat; the
  hot object now gives Disadvantage).
- **Protection from Evil and Good**: Aberrations, Celestials, Elementals, Fey, Fiends and Undead have Disadvantage
  attacking the target.
- **Beacon of Hope**: healing on the targets is maximized.
- **Death Ward**: the first drop to 0 HP becomes 1 HP, and the spell ends.
- **Resistance**: pick the damage type; 1d4 less damage of it, once per turn.
- **Warding Bond**: whenever the target takes damage, the caster takes the same amount.
- **Arms of Hadar** (new): STR save necrotic within 10 ft; no Reactions on a failure.
- **Compelled Duel** (new): Disadvantage on attacks against anyone but the caster.
- **Fear**: the compendium version works; the save to end it (only when the creature is out of your sight) is the
  DM's to roll.
- **New module rules**: Resistance, Death Ward and Warding Bond are handled by the module when damage is applied, so
  they work with any attack or spell that midi-qol rolls.

## 0.6.0

26 priority-2 spells, each cast in a live v14 world. DMs: update, then run **Mass Apply / Update**.

- Worked as-is (now shipped so every table gets the same version): Starry Wisp, Dissonant Whispers, Longstrider,
  Ray of Sickness, Darkvision, Flame Blade, Magic Weapon, Protection from Poison, Mass Healing Word, Blight,
  Dimension Door, Ice Storm, Stoneskin, Chain Lightning, Circle of Death, Disintegrate, Heal.
- Fixed:
  - **Acid Arrow**: the extra 2d4 Acid was dealt right away; now it lands at the end of the target's next turn
    (and scales with the slot).
  - **Vitriolic Sphere**: creatures that fail the save now take the extra 5d4 Acid at the end of their next turn.
  - **Prayer of Healing**: adds your spellcasting modifier to the healing.
  - **Protection from Energy**: gave all five resistances at once; now you pick one damage type.
  - **Enhance Ability**: gave Advantage on all five abilities; now you pick one.
  - **Enlarge/Reduce**: applied both effects, which cancelled out. Now there are Enlarge and Reduce activities;
    willing targets skip the save, and the "(CON save)" versions are for unwilling ones.
- New (Player's Handbook spells that aren't in the free compendium):
  - **Conjure Barrage**: 60-ft cone, DEX save, 5d8 Force.
  - **Conjure Volley**: 40-ft-radius cylinder, DEX save, 8d8 Force.
  - **Destructive Wave**: creatures you target within 30 ft, CON save, 5d6 Thunder + 5d6 Radiant or Necrotic
    and Prone.

## 0.5.0

The rest of the priority-1 spells: 13 that needed real automation, each tested in a live v14 world. DMs: update,
then run **Mass Apply / Update**.

- **Mind Sliver** (new, PHB): INT save psychic; a failed save subtracts 1d4 from its next saving throw.
- **Thorn Whip** (new, PHB): 30-ft melee spell attack; a hit pulls a Large or smaller creature 10 ft toward you.
- **Armor of Agathys** (new, PHB): temp HP; melee attackers take cold damage while it lasts (5 per slot level);
  ends when the temp HP is gone.
- **Scorching Ray**: one attack per ray, more rays at higher levels, split between targets.
- **Mirror Image**: duplicates absorb hits (d6 roll of 3+ each); Blindsight, Truesight or a Blinded attacker
  isn't fooled.
- **Faerie Fire**: attack rolls against outlined creatures have advantage.
- **Blur**: attack rolls against you have disadvantage unless the attacker has Blindsight or Truesight.
- **Hold Person / Hold Monster**: Paralyzed with a repeat save at the end of each turn, against the caster's DC.
- **Hypnotic Pattern**: ends for a creature when it takes damage.
- **Moonbeam**: the beam becomes an area that makes creatures save when they enter it or end their turn in it
  (once per turn). Drag the area to move the beam.
- **Spirit Guardians**: 15-ft area that follows the caster. Enemies save when they enter or end their turn in it,
  or when it moves onto them, and have half speed inside.
- **Spiritual Weapon**: the official summon already worked (spell attack, scaling damage).
- **New module rule (all summons):** when a caster's concentration ends, creatures summoned by that spell are
  removed from the map (Spiritual Weapon, Bigby's Hand, Flaming Sphere, the Summon spells...). Re-casting the
  spell keeps the new summon and removes the old one.

## 0.4.0

33 priority-1 spells, each tested with midi-qol + CAT (damage, half on a successful save, cantrip and upcast
scaling, effects, AC, healing). DMs: run **Mass Apply / Update** so every character's copy, whether from
Plutonium, D&D Beyond or the compendium, gets the tested version.

- Worked as-is (now shipped so every table gets the same version): Acid Splash, Fire Bolt, Poison Spray,
  Produce Flame, Ray of Frost, Sacred Flame, Shillelagh, True Strike, Bane, Bless, Burning Hands, Color Spray,
  Cure Wounds, Divine Favor, False Life, Healing Word, Ice Knife, Inflict Wounds, Mage Armor, Shield of Faith,
  Barkskin, Misty Step, Shatter, Fireball, Fly, Lightning Bolt, Cone of Cold, Flame Strike.
- Fixed:
  - **Shocking Grasp**: the target really can't take reactions until its next turn.
  - **Vicious Mockery**: real disadvantage on the target's next attack roll.
  - **Haste**: Lethargy (Incapacitated, speed 0 until the end of its next turn) when the spell ends.
- New (Player's Handbook cantrips that aren't in the free compendium):
  - **Thunderclap**: CON save, every creature within 5 ft.
  - **Word of Radiance**: CON save, the creatures you target within 5 ft.

## 0.3.0

- **Magic Missile** (2024) - new fix 1.0.0. 3 darts at 1st level, +1 per slot level above 1st.
  - Target one creature and every dart hits it.
  - Target several and a dialog splits the darts between just those.
  - Target none and the dialog lists every visible creature within 120 ft.
  - **Fire** stays locked until every dart is assigned.
  - The dart damage (1d4 + 1 Force) is rolled once and every dart deals that amount. Each creature takes
    darts x roll, through midi, so resistances, damage cards and concentration checks apply.
  - Uses the JB2A dart animation when Sequencer and JB2A are installed.
  - Not automated: the Shield spell blocking the darts.

## 0.2.1

- **Hunter's Mark** and **Hex** - fix 1.0.1. The bonus die was added twice when a character owns the spell twice
  (for example a Vengeance paladin's oath spell plus the class-list copy). Now it's added once per damage roll no
  matter how many copies there are. DMs: run **Mass Apply / Update** on characters with either spell.
  (The extra icon on the marked creature is dnd5e's "Marked" condition, which the spell applies along with the
  mark. It isn't a second Hunter's Mark.)

## 0.2.0

New fixes (all 1.0.0). DMs: after updating, run **Mass Apply / Update** on each character.

- **Paladin's Smite** (2024) - after a hit with a melee weapon or an Unarmed Strike, the paladin is asked whether to
  smite. The prompt lists the free Divine Smite (once per Long Rest) and every smite spell they have prepared, each
  with the spell-slot levels they have left. The smite goes to the creature they hit. Critical hits double its dice.
  Divine Smite's Fiend/Undead bonus is picked automatically. The prompt appears once per turn in combat, and not
  when the target is already at 0 HP.
- **Divine Smite**, **Searing Smite**, **Thunderous Smite**, **Wrathful Smite** (2024) - work from the smite prompt or
  cast directly. Searing: burn until a CON save ends it. Thunderous: on a failed STR save, push 10 ft and Prone.
  Wrathful: on a failed WIS save, Frightened with a repeat save at the end of each turn.
- **Hunter's Mark** (2024) - +1d6 Force on every attack roll that hits the marked creature. **Move Mark** (Bonus
  Action, no slot) moves the mark to a new creature after the target drops to 0 HP. You keep concentrating and the old
  mark is removed. It asks before moving off a creature that's still up.
- **Hex** (2024) - +1d6 Necrotic on every attack roll that hits the cursed creature (each Eldritch Blast beam counts).
  **Curse New Creature** moves the curse the same way as Move Mark.
- **Repelling Blast** (2024 invocation) - Eldritch Blast hits push Large or smaller creatures 10 ft. The **Toggle
  Push** activity turns it off and on. Also matches the Plutonium-imported "Eldritch Invocations: Repelling Blast".
- **Guidance** (2024) - pick the skill from a two-column list; +1d4 to that skill while concentrating.
- **Wither and Bloom** (2024) - choose who makes the save and which creature spends Hit Point Dice to heal.
- **Benign Transposition** (2024 Conjurer) - Swap Places checks the target is a willing Medium-or-smaller creature in
  range before a use is spent, and swaps the tokens without spinning them.
- **Lucky** (2024 feat) - Advantage on your next d20 Test, or Disadvantage on an attack against you, without using
  your Reaction.

## 0.1.0

- **Eldritch Blast** (2024) - fix 1.0.0. One attack roll per beam (2/3/4 beams at levels 5/11/17), with a dialog
  to split beams between targets. Agonizing Blast adds the spellcasting modifier only if the caster has the
  invocation. Repelling Blast pushes a Large or smaller creature 10 ft on a hit, with no token spin.
