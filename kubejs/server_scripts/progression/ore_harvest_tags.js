// Pickaxe base item tag & early-game ore harvest tier block tags.
// Tier order: Wood < Stone < Copper/Tin < Bronze < Iron < Gold < Diamond < Netherite

ServerEvents.tags('item', event => {
  event.add('ttech:bronze_pickaxe_bases', [
    'ytech:copper_pickaxe',
    'ytech:tin_pickaxe'
  ])
})

ServerEvents.tags('block', event => {
  const stoneTierOres = [
    'minecraft:copper_ore',
    'minecraft:deepslate_copper_ore',
    'ytech:nether_copper_ore',
    'ytech:cassiterite_ore',
    'ytech:deepslate_cassiterite_ore',
    'ytech:nether_cassiterite_ore'
  ]

  const bronzeTierOres = [
    'minecraft:iron_ore',
    'minecraft:deepslate_iron_ore',
    'ytech:nether_iron_ore'
  ]

  const bronzeTierCapstoneBlocks = [
    'solid_gold_stairs:gold_stairs',
    'solid_gold_stairs:gold_slab'
  ]

  const ironTierOres = [
    'minecraft:gold_ore',
    'minecraft:deepslate_gold_ore',
    'minecraft:nether_gold_ore'
  ]

  // Ensure all target ores remain pickaxe-mineable.
  event.add('minecraft:mineable/pickaxe', stoneTierOres)
  event.add('minecraft:mineable/pickaxe', bronzeTierOres)
  event.add('minecraft:mineable/pickaxe', bronzeTierCapstoneBlocks)
  event.add('minecraft:mineable/pickaxe', ironTierOres)

  // Stone tier: Copper & Cassiterite (Tin) ores (remove from any higher tier tags).
  event.add('minecraft:needs_stone_tool', stoneTierOres)
  event.remove('ttech:needs_copper_tool', stoneTierOres)
  event.remove('ttech:needs_tin_tool', stoneTierOres)
  event.remove('ttech:needs_bronze_tool', stoneTierOres)
  event.remove('minecraft:needs_iron_tool', stoneTierOres)
  event.remove('ttech:needs_gold_tool', stoneTierOres)
  event.remove('minecraft:needs_diamond_tool', stoneTierOres)

  // Bronze tier: Iron ores (remove from Stone/Copper/Tin/Iron tags so only Bronze+ gets drops).
  event.remove('minecraft:needs_stone_tool', bronzeTierOres)
  event.remove('ttech:needs_copper_tool', bronzeTierOres)
  event.remove('ttech:needs_tin_tool', bronzeTierOres)
  event.remove('minecraft:needs_iron_tool', bronzeTierOres)
  event.add('ttech:needs_bronze_tool', bronzeTierOres)

  // Bronze tier: Cursed Pyramid gold capstone blocks (Solid Gold Stairs overrides needs_iron_tool).
  event.remove('minecraft:needs_stone_tool', bronzeTierCapstoneBlocks)
  event.remove('ttech:needs_copper_tool', bronzeTierCapstoneBlocks)
  event.remove('ttech:needs_tin_tool', bronzeTierCapstoneBlocks)
  event.remove('minecraft:needs_iron_tool', bronzeTierCapstoneBlocks)
  event.remove('ttech:needs_gold_tool', bronzeTierCapstoneBlocks)
  event.remove('minecraft:needs_diamond_tool', bronzeTierCapstoneBlocks)
  event.add('ttech:needs_bronze_tool', bronzeTierCapstoneBlocks)

  // Iron tier: Gold ores including Nether Gold Ore (remove from any lower tier tags).
  event.remove('minecraft:needs_stone_tool', ironTierOres)
  event.remove('ttech:needs_copper_tool', ironTierOres)
  event.remove('ttech:needs_tin_tool', ironTierOres)
  event.remove('ttech:needs_bronze_tool', ironTierOres)
  event.add('minecraft:needs_iron_tool', ironTierOres)
})
