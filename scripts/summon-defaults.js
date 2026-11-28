// Pictures for summoned creatures whose compendium copy has none (dnd5e's spell summons are the gray mystery figure, or
// an "empty" token from a paid module). Keyed by the last part of the creature's compendium uuid; see summon-art.js.
// A creature that already has a working picture keeps it.
const I = "icons/";
export const DEFAULT_ART = {
  // Magic items
  dmg3x5CarpetofFl: I + "commodities/cloth/cloth-patterned-orange.webp",
  dmg4x6CarpetofFl: I + "commodities/cloth/cloth-patterned-orange.webp",
  dmg5x7CarpetofFl: I + "commodities/cloth/cloth-patterned-teal.webp",
  dmg6x9CarpetofFl: I + "commodities/cloth/cloth-patterned-teal.webp",
  dmgIllusoryCreat: I + "creatures/magical/humanoid-silhouette-glowing-pink.webp",
  dmgGiantFly00000: I + "creatures/invertebrates/fly-wasp-mosquito-green.webp",
  mmSphinxOfWonder: I + "creatures/abilities/lion-roar-yellow.webp",
  mmSlaadTadpole00: I + "environment/creatures/bug-worm-toothed-green.webp",
  // Spells
  phbhaoAnimatedOb: I + "containers/chest/chest-reinforced-steel-brown.webp",
  phblaoAnimatedOb: I + "containers/chest/chest-reinforced-steel-brown.webp",
  phbmaoAnimatedOb: I + "containers/chest/chest-oak-steel-brown.webp",
  phbsaoAnimatedOb: I + "commodities/wood/furniture-stool-brown.webp",
  phbtaoAnimatedOb: I + "commodities/wood/furniture-stool-brown.webp",
  phbsplBigbysHand: I + "magic/earth/strike-fist-stone-light.webp",
  phbsplMordSword0: I + "weapons/swords/greatsword-blue.webp",
  phbSpectralAnima: I + "creatures/mammals/spirit-deer-herd-blue.webp",
  phbsplConjuredEl: I + "magic/air/wind-tornado-cyclone-white.webp",
  phbConjuredEarth: I + "creatures/magical/construct-stone-earth-gray.webp",
  phbConjuredFireE: I + "magic/fire/elemental-fire-humanoid.webp",
  phbConjuredWater: I + "magic/water/elemental-water.webp",
  phbsplConjuredFe: I + "creatures/magical/fae-fairy-winged-glowing-green.webp",
  phbsplLight00000: I + "magic/fire/orbs-silhouette-sun.webp",
  phbsplTinyDancin: I + "magic/light/explosion-star-small-orange.webp",
  phbsplMediumDanc: I + "magic/light/explosion-star-glow-silhouette.webp",
  phbmobFaithfulHo: I + "creatures/mammals/wolf-shadow-black.webp",
  phbostCelestial0: I + "creatures/mammals/unicorn-horned-white.webp",
  phbostFey0000000: I + "creatures/mammals/deer-antlers-glowing-blue.webp",
  phbostFiend00000: I + "magic/fire/elemental-creature-horse.webp",
  phbsplFlamingSph: I + "magic/fire/flame-burning-earth-yellow.webp",
  phbginGiantCenti: I + "creatures/invertebrates/centipede-brown.webp",
  phbginGiantSpide: I + "creatures/invertebrates/spider-mandibles-brown.webp",
  phbginGiantWasp0: I + "creatures/invertebrates/wasp-swarm-attack.webp",
  phbsplGuardianof: I + "magic/holy/angel-winged-humanoid-blue.webp",
  phbsplMageHand00: I + "magic/light/orbs-hand-gray.webp",
  phbiluCreature00: I + "creatures/magical/humanoid-silhouette-glowing-pink.webp",
  phbiluObject0000: I + "containers/chest/chest-elm-steel-tan.webp",
  phbsumPhantomSte: I + "environment/creatures/horse-white.webp",
  phbsplSpiritualW: I + "magic/light/swords-light-glowing-white.webp",
  phbmobDraconicSp: I + "creatures/reptiles/dragon-winged-blue.webp",
  phbsplFloatingDi: I + "magic/defensive/shield-barrier-blue.webp",
  phbsplUnseenServ: I + "creatures/magical/humanoid-silhouette-dashing-blue.webp",
  // CGA creatures whose file name was wrong before v0.49 (copies already in a world keep the bad path)
  cgaSumBatFamBrut: I + "creatures/abilities/bear-roar-bite-brown.webp",
  cgaSumDinoTricer: I + "creatures/mammals/beast-horned-scaled-glowing-orange.webp",
  cgaSumDinoTyrann: I + "creatures/reptiles/lizard-mouth-glowing-red.webp",
  cgaSumPlantFungu: I + "consumables/mushrooms/mushroom-spotted-red.webp"
};
