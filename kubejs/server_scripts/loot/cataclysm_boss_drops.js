// Exclusive Ancient Remnant Gate Drop & Cursed Pyramid Loot Audit (1.20.1 Forge / LootJS)
//
// - Guarantees exactly 1x kubejs:remnant_sigil on cataclysm:ancient_remnant player kills
//   (static count, unaffected by Looting; zero other sources anywhere in game).
// - Replaces ancient_metal_block with 3x ancient_metal_ingot to fit Copper->Iron transition.
// - Strips progression-breaking Nether/Diamond/Gold/Enchanted loot from Cursed Pyramid
//   archaeology & chests while preserving cataclysm:necklace_of_the_desert (boss summoner).

LootJS.modifiers(event => {
  // 1. Ancient Remnant boss drops
  event
    .addEntityLootModifier('cataclysm:ancient_remnant')
    .killedByPlayer()
    .addLoot('kubejs:remnant_sigil')

  event
    .addEntityLootModifier('cataclysm:ancient_remnant')
    .removeLoot('cataclysm:ancient_metal_block')
    .addLoot(LootEntry.of('cataclysm:ancient_metal_ingot').limitCount([3, 3]))

  // 2. Cursed Pyramid archaeology audit (preserve cataclysm:necklace_of_the_desert & sherds)
  event
    .addLootTableModifier('cataclysm:archaeology/cursed_pyramid')
    .removeLoot('minecraft:diamond')
    .removeLoot('minecraft:emerald')

  // 3. Cursed Pyramid chest audit (cataclysm:chests/desert_treasure)
  event
    .addLootTableModifier('cataclysm:chests/desert_treasure')
    .removeLoot('minecraft:diamond')
    .removeLoot('minecraft:emerald')
    .removeLoot('minecraft:iron_ingot')
    .removeLoot('minecraft:iron_horse_armor')
    .removeLoot('minecraft:golden_horse_armor')
    .removeLoot('minecraft:diamond_horse_armor')
    .removeLoot('minecraft:golden_apple')
    .removeLoot('minecraft:enchanted_golden_apple')
    .removeLoot('minecraft:book')
    .removeLoot('minecraft:dune_armor_trim_smithing_template')
})
