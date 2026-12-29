// Old World Raw Leather Override (1.20.1 Forge / LootJS)
//
// Replaces every vanilla minecraft:leather drop from entity kills strictly inside
// old_world:old_world with YTech's Raw Hide (ytech:raw_hide), preserving stack
// counts and Looting bonuses.
//
// Idempotent with YTech's own global loot modifiers (cow, donkey, hoglin, horse,
// llama, mooshroom, mule, trader_llama) — zero duplicate drops, and YTech wild
// animals already drop ytech:raw_hide directly. Players tan ytech:raw_hide into
// minecraft:leather on a YTech Tanning Rack using #ytech:sharp_flints.

LootJS.modifiers(event => {
  event
    .addLootTypeModifier(LootType.ENTITY)
    .matchDimension('old_world:old_world')
    .replaceLoot('minecraft:leather', 'ytech:raw_hide', true)
})
