// 5-Stage Age Progression System (dev branch)
// Stages: primitive -> stone_age -> bronze_age -> iron_age -> wip_age
// Permanently retired items live on unobtainable stage `disabled_items`.
//
// IMPORTANT: Never use AStages.addRestrictionForArmor — it sets SHOW_RECIPE_VIEWER_NAME = true
// and leaves locked armor visible in JEI. addRestrictionForItem already blocks equipping,
// pickup, crafting, inventory storage, AND hides items in JEI.
//
// Stage unlocks are manual / FTB Quests only (no automatic pickup triggers).
// See kubejs/client_scripts/jei_stage_recipe_filter.js for live JEI recipe/category filtering.

const _StageRL = Java.loadClass('net.minecraft.resources.ResourceLocation')
const _StageRegistries = Java.loadClass('net.minecraftforge.registries.ForgeRegistries')

const EARLY_MOD_NAMESPACES = {
  minecraft: true,
  ytech: true,
  spartanweaponry: true,
  farmersdelight: true,
  butchery: true,
  hardcore_torches: true,
  copperative: true,
  larryscopperhopper: true,
  thirst: true,
  sophisticatedstorage: true,
  sophisticatedbackpacks: true
}

const STONE_AGE_SOPHISTICATED_STORAGE_PATHS = [
  'chest', 'copper_chest',
  'barrel', 'copper_barrel',
  'limited_barrel_1', 'limited_barrel_2', 'limited_barrel_3', 'limited_barrel_4',
  'limited_copper_barrel_1', 'limited_copper_barrel_2', 'limited_copper_barrel_3', 'limited_copper_barrel_4',
  'basic_tier_upgrade', 'basic_to_copper_tier_upgrade'
]

const STONE_AGE_SOPHISTICATED_BACKPACK_PATHS = [
  'backpack', 'copper_backpack'
]

const IRON_AGE_SOPHISTICATED_STORAGE_PATHS = [
  'iron_chest', 'iron_barrel',
  'limited_iron_barrel_1', 'limited_iron_barrel_2', 'limited_iron_barrel_3', 'limited_iron_barrel_4',
  'copper_to_iron_tier_upgrade'
]

const IRON_AGE_SOPHISTICATED_BACKPACK_PATHS = [
  'iron_backpack'
]

const WIP_SPARTAN_PREFIXES = [
  'golden_', 'diamond_', 'netherite_', 'silver_',
  'electrum_', 'lead_', 'nickel_', 'invar_', 'constantan_',
  'platinum_', 'aluminum_', 'steel_'
]

// Canonical GTCEu early-stage carve-outs (unlocked alongside YTech/vanilla; excluded from wip_age)
const GTCEU_PRIMITIVE_IDS = [
  'gtceu:tin_ingot', 'gtceu:tin_block', 'gtceu:tin_nugget'
]
const GTCEU_STONE_IDS = [
  'gtceu:copper_nugget', 'gtceu:copper_plate', 'gtceu:copper_rod', 'gtceu:copper_bolt',
  'gtceu:tin_plate', 'gtceu:tin_rod', 'gtceu:tin_bolt',
  'gtceu:wood_mallet'
]
const GTCEU_BRONZE_IDS = [
  'gtceu:bronze_ingot', 'gtceu:bronze_nugget', 'gtceu:bronze_block',
  'gtceu:bronze_plate', 'gtceu:bronze_rod', 'gtceu:bronze_bolt'
]
const GTCEU_IRON_IDS = [
  'gtceu:iron_plate', 'gtceu:iron_rod', 'gtceu:iron_bolt', 'gtceu:iron_screw', 'gtceu:iron_ring',
  'gtceu:iron_hammer', 'gtceu:iron_saw', 'gtceu:iron_file', 'gtceu:iron_knife',
  'gtceu:iron_mortar', 'gtceu:iron_wrench', 'gtceu:iron_wire_cutter',
  'gtceu:iron_screwdriver', 'gtceu:iron_crowbar'
]

const YTECH_STONE_TIN_IDS = [
  'ytech:tin_pickaxe', 'ytech:tin_pickaxe_head_part',
  'ytech:tin_hammer', 'ytech:tin_hammer_head_part',
  'ytech:tin_saw', 'ytech:tin_file', 'ytech:tin_knife',
  'ytech:tin_mortar_and_pestle', 'ytech:tin_shears'
]

// Bronze-Age / Abydos Cursed Pyramid carve-outs (unlocked in bronze_age; excluded from wip_age)
const BRONZE_AGE_ABYDOS_CATACLYSM_IDS = [
  'kubejs:remnant_sigil',
  'solid_gold_stairs:gold_stairs',
  'solid_gold_stairs:gold_slab',
  'cataclysm:desert_eye',
  'cataclysm:necklace_of_the_desert',
  'cataclysm:koboleton_bone',
  'cataclysm:kobolediator_skull',
  'cataclysm:remnant_skull',
  'cataclysm:music_disc_ancient_remnant',
  'cataclysm:sandstorm_in_a_bottle',
  'cataclysm:ancient_metal_ingot',
  'cataclysm:ancient_metal_nugget',
  'cataclysm:ancient_metal_block',
  'cataclysm:unbreakable_skull',
  'cataclysm:vitality_ankh',
  'cataclysm:polished_sandstone',
  'cataclysm:stone_pillar',
  'cataclysm:chiseled_stone_brick_pillar',
  'cataclysm:sandstone_falling_trap',
  'cataclysm:sandstone_ignite_trap',
  'cataclysm:sandstone_poison_dart_trap',
  'cataclysm:cursed_tombstone'
]

const BUTCHERY_WIP_SALT_SULFUR_IDS = [
  'butchery:salt', 'butchery:salt_block',
  'butchery:salt_formation_base', 'butchery:salt_formation_frustum',
  'butchery:salt_formation_middle', 'butchery:salt_formation_tip',
  'butchery:sulfur', 'butchery:sulfur_ore', 'butchery:deepslate_sulfur_ore',
  'butchery:bottle_of_sulfuric_acid'
]

// Forced into wip_age across ALL early mods so zero Nether/End/spawn-egg items leak.
const WIP_FORBIDDEN_SUBSTRINGS = [
  'nether', 'soul', 'crimson', 'warped', 'blaze', 'ghast', 'wither',
  'magma', 'basalt', 'blackstone', 'quartz', 'piglin', 'shroomlight',
  'enderman', 'endermite', 'ender_dragon', 'shulker', 'chorus', 'purpur',
  'obsidian', 'crying', 'spawn_egg'
]

// Unrestricted at No Age (strictly Old World Beta 1.7.3 natural surface/raw blocks & drops)
const OLD_WORLD_NATURAL_VANILLA_PATHS = [
  'air', 'dirt', 'coarse_dirt', 'grass_block', 'sand', 'sandstone', 'gravel',
  'clay', 'clay_ball', 'stone', 'cobblestone', 'mossy_cobblestone', 'bedrock',
  'ice', 'snow', 'snow_block', 'snowball', 'flint', 'coal_ore', 'coal',
  'copper_ore', 'raw_copper', 'oak_log', 'birch_log', 'spruce_log',
  'oak_leaves', 'birch_leaves', 'spruce_leaves', 'oak_sapling', 'birch_sapling',
  'spruce_sapling', 'stick', 'apple', 'grass', 'tall_grass', 'fern',
  'large_fern', 'dead_bush', 'vine', 'lily_pad', 'dandelion', 'poppy',
  'brown_mushroom', 'red_mushroom', 'sugar_cane', 'cactus', 'pumpkin',
  'wheat_seeds', 'wheat', 'beef', 'porkchop', 'mutton', 'chicken', 'rabbit',
  'rabbit_hide', 'rabbit_foot', 'cod', 'salmon', 'leather', 'feather', 'egg',
  'white_wool', 'light_gray_wool', 'gray_wool', 'black_wool', 'brown_wool',
  'pink_wool', 'ink_sac', 'bone', 'string', 'spider_eye', 'rotten_flesh',
  'gunpowder', 'slime_ball'
]

// Core Minecraft blocks/items required or produced by YTech primitive progression
const PRIMITIVE_VANILLA_PATHS = [
  'oak_planks', 'birch_planks', 'spruce_planks',
  'oak_slab', 'birch_slab', 'spruce_slab',
  'crafting_table', 'chest', 'barrel', 'furnace', 'campfire', 'torch', 'charcoal',
  'composter', 'loom', 'smoker', 'grindstone', 'stonecutter',
  'cartography_table', 'fletching_table',
  'brick', 'bricks', 'terracotta', 'mud', 'packed_mud', 'mud_bricks',
  'stone_bricks', 'smooth_stone', 'smooth_stone_slab', 'stone_slab', 'cobblestone_slab',
  'glass', 'flower_pot', 'decorated_pot', 'bone_meal',
  'wooden_pickaxe', 'wooden_axe', 'wooden_shovel', 'wooden_hoe',
  'leather_helmet', 'leather_chestplate', 'leather_leggings', 'leather_boots',
  'bowl', 'bread', 'cooked_beef', 'cooked_porkchop', 'cooked_mutton',
  'cooked_chicken', 'cooked_rabbit', 'cooked_cod', 'cooked_salmon',
  'white_bed', 'light_gray_bed', 'gray_bed', 'black_bed', 'brown_bed', 'pink_bed',
  'copper_ingot', 'raw_copper_block', 'honeycomb', 'nautilus_shell', 'map', 'target'
]

// Minecraft recipes exempted from stone_age recipe lock so they work in primitive
const PRIMITIVE_MC_RECIPE_IDS = [
  'minecraft:oak_planks', 'minecraft:birch_planks', 'minecraft:spruce_planks',
  'minecraft:oak_slab', 'minecraft:birch_slab', 'minecraft:spruce_slab',
  'minecraft:crafting_table', 'minecraft:chest', 'minecraft:barrel',
  'minecraft:furnace', 'minecraft:campfire', 'minecraft:torch', 'minecraft:charcoal',
  'minecraft:composter', 'minecraft:loom', 'minecraft:smoker',
  'minecraft:grindstone', 'minecraft:stonecutter',
  'minecraft:cartography_table', 'minecraft:fletching_table',
  'minecraft:brick', 'minecraft:bricks', 'minecraft:terracotta',
  'minecraft:mud', 'minecraft:packed_mud', 'minecraft:mud_bricks',
  'minecraft:stone_bricks', 'minecraft:smooth_stone', 'minecraft:smooth_stone_slab',
  'minecraft:stone_slab', 'minecraft:cobblestone_slab',
  'minecraft:glass', 'minecraft:flower_pot', 'minecraft:decorated_pot',
  'minecraft:bone_meal', 'minecraft:bone_meal_from_bone_block',
  'minecraft:leather_helmet', 'minecraft:leather_chestplate',
  'minecraft:leather_leggings', 'minecraft:leather_boots',
  'minecraft:bowl', 'minecraft:bread',
  'minecraft:cooked_beef', 'minecraft:cooked_beef_from_smoking', 'minecraft:cooked_beef_from_campfire_cooking',
  'minecraft:cooked_porkchop', 'minecraft:cooked_porkchop_from_smoking', 'minecraft:cooked_porkchop_from_campfire_cooking',
  'minecraft:cooked_mutton', 'minecraft:cooked_mutton_from_smoking', 'minecraft:cooked_mutton_from_campfire_cooking',
  'minecraft:cooked_chicken', 'minecraft:cooked_chicken_from_smoking', 'minecraft:cooked_chicken_from_campfire_cooking',
  'minecraft:cooked_rabbit', 'minecraft:cooked_rabbit_from_smoking', 'minecraft:cooked_rabbit_from_campfire_cooking',
  'minecraft:cooked_cod', 'minecraft:cooked_cod_from_smoking', 'minecraft:cooked_cod_from_campfire_cooking',
  'minecraft:cooked_salmon', 'minecraft:cooked_salmon_from_smoking', 'minecraft:cooked_salmon_from_campfire_cooking',
  'minecraft:white_bed', 'minecraft:light_gray_bed', 'minecraft:gray_bed',
  'minecraft:black_bed', 'minecraft:brown_bed', 'minecraft:pink_bed',
  'minecraft:copper_ingot', 'minecraft:copper_ingot_from_smelting_raw_copper',
  'minecraft:copper_ingot_from_smelting_copper_ore', 'minecraft:copper_ingot_from_waxed_copper_block',
  'minecraft:raw_copper_block', 'minecraft:map', 'minecraft:target'
]

const PRIMITIVE_TTECH_RECIPE_IDS = [
  'ttech:wooden_plate_from_chopping',
  'ttech:wooden_pickaxe',
  'ttech:wooden_axe',
  'ttech:wooden_shovel',
  'ttech:wooden_hoe'
]

const STONE_AGE_VANILLA_BASE_PATHS = [
  // Remaining early utility / storage / crafting
  'ladder', 'lectern', 'painting', 'item_frame', 'paper', 'book', 'bookshelf',
  'writable_book', 'written_book', 'filled_map', 'lead', 'name_tag', 'saddle',
  'leather_horse_armor', 'bone_block', 'sugar', 'hay_block',
  'carved_pumpkin', 'jack_o_lantern',
  // Stone tools & basic ranged/fishing
  'stone_pickaxe', 'stone_axe', 'stone_shovel', 'stone_hoe', 'stone_sword',
  'bow', 'arrow', 'fishing_rod',
  // Remaining early foods
  'mushroom_stew', 'rabbit_stew', 'pumpkin_pie', 'cake', 'cookie',
  // Stone / sandstone / brick / glass / copper building blocks
  'cobblestone_stairs', 'cobblestone_wall',
  'mossy_cobblestone_stairs', 'mossy_cobblestone_slab', 'mossy_cobblestone_wall',
  'stone_stairs', 'cracked_stone_bricks', 'mossy_stone_bricks', 'chiseled_stone_bricks',
  'stone_brick_stairs', 'stone_brick_slab', 'stone_brick_wall',
  'stone_button', 'stone_pressure_plate',
  'sandstone_stairs', 'sandstone_slab', 'sandstone_wall', 'chiseled_sandstone',
  'cut_sandstone', 'cut_sandstone_slab', 'smooth_sandstone',
  'smooth_sandstone_stairs', 'smooth_sandstone_slab',
  'brick_stairs', 'brick_slab', 'brick_wall',
  'glass_pane', 'glass_bottle',
  'copper_block', 'cut_copper', 'cut_copper_stairs', 'cut_copper_slab',
  'exposed_copper', 'exposed_cut_copper', 'exposed_cut_copper_stairs', 'exposed_cut_copper_slab',
  'weathered_copper', 'weathered_cut_copper', 'weathered_cut_copper_stairs', 'weathered_cut_copper_slab',
  'oxidized_copper', 'oxidized_cut_copper', 'oxidized_cut_copper_stairs', 'oxidized_cut_copper_slab',
  'waxed_copper_block', 'waxed_cut_copper', 'waxed_cut_copper_stairs', 'waxed_cut_copper_slab',
  'lightning_rod', 'brush'
]

const STONE_AGE_WOOD_TYPES = ['oak', 'birch', 'spruce']
const STONE_AGE_WOOD_SUFFIXES = [
  '_stairs', '_fence', '_fence_gate', '_door', '_trapdoor', '_button',
  '_pressure_plate', '_sign', '_hanging_sign', '_boat', '_chest_boat', '_wood'
]
const STONE_AGE_DYE_COLORS = [
  'white', 'yellow', 'red', 'orange', 'black', 'brown',
  'gray', 'light_gray', 'pink', 'green', 'lime'
]
const STONE_AGE_COLOR_SUFFIXES = [
  '_dye', '_wool', '_carpet', '_bed', '_banner',
  '_terracotta', '_stained_glass', '_stained_glass_pane'
]

const BRONZE_AGE_VANILLA_PATHS = [
  'iron_ore', 'deepslate_iron_ore', 'raw_iron', 'raw_iron_block',
  'raw_gold', 'gold_ingot', 'gold_nugget'
]

const IRON_AGE_VANILLA_PATHS = [
  'iron_ingot', 'iron_nugget', 'iron_block',
  'iron_pickaxe', 'iron_axe', 'iron_shovel', 'iron_hoe', 'iron_sword',
  'iron_helmet', 'iron_chestplate', 'iron_leggings', 'iron_boots',
  'bucket', 'water_bucket', 'lava_bucket', 'milk_bucket', 'powder_snow_bucket',
  'cod_bucket', 'salmon_bucket',
  'shears', 'flint_and_steel', 'shield', 'crossbow',
  'iron_bars', 'iron_door', 'iron_trapdoor', 'heavy_weighted_pressure_plate',
  'chain', 'lantern', 'cauldron', 'hopper',
  'anvil', 'chipped_anvil', 'damaged_anvil', 'blast_furnace',
  'rail', 'minecart', 'chest_minecart', 'furnace_minecart', 'hopper_minecart',
  'iron_horse_armor', 'tripwire_hook', 'compass', 'piston', 'sticky_piston',
  'gold_ore', 'deepslate_gold_ore', 'raw_gold_block',
  'lapis_ore', 'deepslate_lapis_ore', 'lapis_lazuli', 'lapis_block',
  'redstone_ore', 'deepslate_redstone_ore', 'redstone', 'redstone_block'
]

const DISABLED_VANILLA_PATHS = ['wooden_sword']

function buildPathSet(arr) {
  var set = {}
  for (var i = 0; i < arr.length; i++) set[arr[i]] = true
  return set
}

function buildStoneAgeVanillaPathSet(excludedSets) {
  var set = {}
  var i = 0
  var w = 0
  var s = 0
  var c = 0
  var cs = 0

  function addIfFree(path) {
    for (var e = 0; e < excludedSets.length; e++) {
      if (excludedSets[e][path]) return
    }
    set[path] = true
  }

  for (i = 0; i < STONE_AGE_VANILLA_BASE_PATHS.length; i++) {
    addIfFree(STONE_AGE_VANILLA_BASE_PATHS[i])
  }
  for (w = 0; w < STONE_AGE_WOOD_TYPES.length; w++) {
    var wood = STONE_AGE_WOOD_TYPES[w]
    addIfFree('stripped_' + wood + '_log')
    addIfFree('stripped_' + wood + '_wood')
    for (s = 0; s < STONE_AGE_WOOD_SUFFIXES.length; s++) {
      addIfFree(wood + STONE_AGE_WOOD_SUFFIXES[s])
    }
  }
  for (c = 0; c < STONE_AGE_DYE_COLORS.length; c++) {
    var col = STONE_AGE_DYE_COLORS[c]
    for (cs = 0; cs < STONE_AGE_COLOR_SUFFIXES.length; cs++) {
      addIfFree(col + STONE_AGE_COLOR_SUFFIXES[cs])
    }
  }
  return set
}

function safeBlockState(id) {
  var block = _StageRegistries.BLOCKS.getValue(new _StageRL(id))
  if (!block) return null
  return block.defaultBlockState()
}

function hasAnySubstring(str, subs) {
  var lower = str.toLowerCase()
  for (var i = 0; i < subs.length; i++) {
    if (lower.indexOf(subs[i]) !== -1) return true
  }
  return false
}

function collectItemsByPrefix(namespace, prefixes, excludes) {
  var excludedSet = {}
  if (excludes) {
    for (var i = 0; i < excludes.length; i++) excludedSet[excludes[i]] = true
  }
  var out = []
  var it = _StageRegistries.ITEMS.getKeys().iterator()
  while (it.hasNext()) {
    var key = it.next()
    if (key.getNamespace() !== namespace) continue
    var full = key.toString()
    if (excludedSet[full]) continue
    var path = key.getPath()
    for (var p = 0; p < prefixes.length; p++) {
      if (path.indexOf(prefixes[p]) === 0) {
        var item = _StageRegistries.ITEMS.getValue(key)
        if (item) out.push(item)
        break
      }
    }
  }
  return out
}

function collectItemsBySubstrings(namespace, substrings, excludes) {
  var excludedSet = {}
  if (excludes) {
    for (var i = 0; i < excludes.length; i++) excludedSet[excludes[i]] = true
  }
  var out = []
  var it = _StageRegistries.ITEMS.getKeys().iterator()
  while (it.hasNext()) {
    var key = it.next()
    if (key.getNamespace() !== namespace) continue
    var full = key.toString()
    if (excludedSet[full]) continue
    if (hasAnySubstring(key.getPath(), substrings)) {
      var item = _StageRegistries.ITEMS.getValue(key)
      if (item) out.push(item)
    }
  }
  return out
}

function collectExplicitItems(ids) {
  var out = []
  var seen = {}
  for (var i = 0; i < ids.length; i++) {
    var id = ids[i]
    if (seen[id]) continue
    var key = new _StageRL(id)
    if (_StageRegistries.ITEMS.containsKey(key)) {
      var item = _StageRegistries.ITEMS.getValue(key)
      if (item) {
        out.push(item)
        seen[id] = true
      }
    } else {
      console.warn('[stages] Skipping missing item id: ' + id)
    }
  }
  return out
}

function collectVanillaItemsFromPathSet(pathSet) {
  var out = []
  var keys = Object.keys(pathSet)
  for (var i = 0; i < keys.length; i++) {
    var key = new _StageRL('minecraft:' + keys[i])
    if (_StageRegistries.ITEMS.containsKey(key)) {
      var item = _StageRegistries.ITEMS.getValue(key)
      if (item) out.push(item)
    }
  }
  return out
}

function itemIdsOf(items) {
  var ids = []
  for (var i = 0; i < items.length; i++) {
    var item = items[i]
    if (!item) continue
    var key = _StageRegistries.ITEMS.getKey(item)
    if (key) ids.push(key.toString())
  }
  return ids
}

function dedupeItems(items) {
  var out = []
  var seen = {}
  for (var i = 0; i < items.length; i++) {
    var item = items[i]
    if (!item) continue
    var key = _StageRegistries.ITEMS.getKey(item)
    var id = key ? key.toString() : null
    if (!id || seen[id]) continue
    seen[id] = true
    out.push(item)
  }
  return out
}

function restrictItemList(restrictionId, stage, items) {
  var deduped = dedupeItems(items)
  if (deduped.length === 0) return
  AStages.addRestrictionForItem(restrictionId, stage, deduped)
}

function restrictOre(restrictionId, stage, targetId, replacementId) {
  var target = safeBlockState(targetId)
  var replacement = safeBlockState(replacementId)
  if (!target || !replacement) {
    console.warn('[stages] Skipping missing ore/replacement: ' + targetId + ' -> ' + replacementId)
    return
  }
  AStages.addRestrictionForOre(restrictionId, stage, target, replacement)
}

function restrictDim(restrictionId, stage, dimId) {
  try {
    AStages.addRestrictionForDimension(restrictionId, stage, new _StageRL(dimId))
  } catch (err) {
    console.warn('[stages] Could not restrict dimension ' + dimId + ': ' + err)
  }
}

ServerEvents.loaded(() => {
  try {
    // ------------------------------------------------------------------
    // 0. REGISTER STAGES (5 active stages + unobtainable disabled_items)
    // ------------------------------------------------------------------
    AStages.customizeStage('primitive')
    AStages.customizeStage('stone_age')
    AStages.customizeStage('bronze_age')
    AStages.customizeStage('iron_age')
    AStages.customizeStage('wip_age')

    // ------------------------------------------------------------------
    // 1. ORE HIDING
    // ------------------------------------------------------------------
    restrictOre('old_world_ore_iron', 'bronze_age', 'minecraft:iron_ore', 'minecraft:stone')
    restrictOre('old_world_ore_deepslate_iron', 'bronze_age', 'minecraft:deepslate_iron_ore', 'minecraft:deepslate')

    restrictOre('old_world_ore_gold', 'iron_age', 'minecraft:gold_ore', 'minecraft:stone')
    restrictOre('old_world_ore_deepslate_gold', 'iron_age', 'minecraft:deepslate_gold_ore', 'minecraft:deepslate')
    restrictOre('old_world_ore_lapis', 'iron_age', 'minecraft:lapis_ore', 'minecraft:stone')
    restrictOre('old_world_ore_deepslate_lapis', 'iron_age', 'minecraft:deepslate_lapis_ore', 'minecraft:deepslate')
    restrictOre('old_world_ore_redstone', 'iron_age', 'minecraft:redstone_ore', 'minecraft:stone')
    restrictOre('old_world_ore_deepslate_redstone', 'iron_age', 'minecraft:deepslate_redstone_ore', 'minecraft:deepslate')

    restrictOre('old_world_ore_diamond', 'wip_age', 'minecraft:diamond_ore', 'minecraft:stone')
    restrictOre('old_world_ore_deepslate_diamond', 'wip_age', 'minecraft:deepslate_diamond_ore', 'minecraft:deepslate')
    restrictOre('old_world_ore_emerald', 'wip_age', 'minecraft:emerald_ore', 'minecraft:stone')
    restrictOre('old_world_ore_deepslate_emerald', 'wip_age', 'minecraft:deepslate_emerald_ore', 'minecraft:deepslate')
    restrictOre('old_world_ore_ancient_debris', 'wip_age', 'minecraft:ancient_debris', 'minecraft:netherrack')

    // ------------------------------------------------------------------
    // 2. DISJOINT VANILLA PARTITION
    //    (natural / primitive / stone_age / bronze_age / iron_age / disabled / wip_age)
    // ------------------------------------------------------------------
    var naturalSet = buildPathSet(OLD_WORLD_NATURAL_VANILLA_PATHS)
    var primitiveSet = buildPathSet(PRIMITIVE_VANILLA_PATHS)
    var bronzeSet = buildPathSet(BRONZE_AGE_VANILLA_PATHS)
    var ironSet = buildPathSet(IRON_AGE_VANILLA_PATHS)
    var disabledSet = buildPathSet(DISABLED_VANILLA_PATHS)
    var stoneSet = buildStoneAgeVanillaPathSet([naturalSet, primitiveSet, bronzeSet, ironSet, disabledSet])

    var wipVanillaItems = []
    var mcIt = _StageRegistries.ITEMS.getKeys().iterator()
    while (mcIt.hasNext()) {
      var mcKey = mcIt.next()
      if (mcKey.getNamespace() !== 'minecraft') continue
      var mcPath = mcKey.getPath()
      if (naturalSet[mcPath] || primitiveSet[mcPath] || stoneSet[mcPath] || bronzeSet[mcPath] || ironSet[mcPath] || disabledSet[mcPath]) continue
      var mcItem = _StageRegistries.ITEMS.getValue(mcKey)
      if (mcItem) wipVanillaItems.push(mcItem)
    }

    // ------------------------------------------------------------------
    // 3. UNIVERSAL NETHER / END / SPAWN-EGG FILTER ACROSS EARLY MODS
    // ------------------------------------------------------------------
    var ytechNetherEnd = collectItemsBySubstrings('ytech', WIP_FORBIDDEN_SUBSTRINGS, [])
    var spartanNetherEnd = collectItemsBySubstrings('spartanweaponry', WIP_FORBIDDEN_SUBSTRINGS, [])
    var fdNetherEnd = collectItemsBySubstrings('farmersdelight', WIP_FORBIDDEN_SUBSTRINGS, [])
    var butcheryNetherEnd = collectItemsBySubstrings('butchery', WIP_FORBIDDEN_SUBSTRINGS, [])
    var htNetherEnd = collectItemsBySubstrings('hardcore_torches', WIP_FORBIDDEN_SUBSTRINGS, [])
    var copperativeNetherEnd = collectItemsBySubstrings('copperative', WIP_FORBIDDEN_SUBSTRINGS, [])
    var hopperNetherEnd = collectItemsBySubstrings('larryscopperhopper', WIP_FORBIDDEN_SUBSTRINGS, [])
    var thirstNetherEnd = collectItemsBySubstrings('thirst', WIP_FORBIDDEN_SUBSTRINGS, [])
    var survivalNetherEnd = dedupeItems([].concat(copperativeNetherEnd, hopperNetherEnd, thirstNetherEnd))

    var earlyModsNetherEndItems = dedupeItems([].concat(
      ytechNetherEnd, spartanNetherEnd, fdNetherEnd, butcheryNetherEnd, htNetherEnd, survivalNetherEnd
    ))

    // ------------------------------------------------------------------
    // 4. PERMANENTLY DISABLED ITEMS (unobtainable stage)
    // ------------------------------------------------------------------
    var disabledSpartanItems = collectExplicitItems(global.removedSpartanWeapons)
    var disabledSophisticatedSkipUpgrades = collectExplicitItems(global.removedSophisticatedSkipUpgrades)
    var erasedUnificationList = global.erasedUnificationItems || []
    var disabledUnificationItems = collectExplicitItems(erasedUnificationList)
    var disabledCataclysmEyeItems = collectExplicitItems(global.erasedCataclysmEyes || [])
    var disabledItems = dedupeItems([].concat(
      disabledSpartanItems,
      disabledSophisticatedSkipUpgrades,
      disabledUnificationItems,
      disabledCataclysmEyeItems,
      collectExplicitItems(['ytech:antler_pickaxe', 'minecraft:wooden_sword'])
    ))
    restrictItemList('stage_disabled_progression_items', 'disabled_items', disabledItems)

    // ------------------------------------------------------------------
    // 5. PRIMITIVE AGE (YTech primitive + core Minecraft & GTCEu Tin base)
    // ------------------------------------------------------------------
    var ytechNetherIds = itemIdsOf(ytechNetherEnd)
    var ytechErasedIds = []
    for (var ye = 0; ye < erasedUnificationList.length; ye++) {
      if (erasedUnificationList[ye].indexOf('ytech:') === 0) ytechErasedIds.push(erasedUnificationList[ye])
    }
    var ytechStoneItems = dedupeItems([].concat(
      collectItemsByPrefix('ytech', ['copper_'], ytechNetherIds.concat(ytechErasedIds)),
      collectExplicitItems(YTECH_STONE_TIN_IDS)
    ))
    var ytechBronzeItems = dedupeItems([].concat(
      collectItemsByPrefix('ytech', ['bronze_'], ytechNetherIds.concat(ytechErasedIds)),
      collectExplicitItems(['ytech:reinforced_brick_chimney', 'ytech:iron_bloom', 'ytech:crushed_iron'])
    ))
    var ytechIronItems = dedupeItems(
      collectItemsByPrefix('ytech', ['iron_'], ['ytech:iron_bloom'].concat(ytechNetherIds, ytechErasedIds))
    )
    var ytechWipItems = dedupeItems([].concat(
      collectItemsByPrefix('ytech', [
        'golden_', 'gold_', 'crushed_gold', 'lead_', 'galena_', 'crushed_galena',
        'raw_galena', 'deepslate_galena_ore', 'deepslate_cassiterite_ore',
        'acacia_', 'jungle_', 'dark_oak_', 'mangrove_', 'cherry_'
      ], ytechErasedIds),
      ytechNetherEnd
    ))

    var ytechExcludedFromPrimitive = dedupeItems([].concat(
      collectExplicitItems(['ytech:antler_pickaxe'].concat(ytechErasedIds)),
      ytechStoneItems,
      ytechBronzeItems,
      ytechIronItems,
      ytechWipItems
    ))
    var primitiveYtechMod = AStages.addRestrictionForMod('stage_primitive_ytech_items', 'primitive', ['ytech'])
    if (ytechExcludedFromPrimitive.length > 0) primitiveYtechMod.ignoreItems(ytechExcludedFromPrimitive)

    restrictItemList('stage_primitive_vanilla_items', 'primitive', collectVanillaItemsFromPathSet(primitiveSet))

    var gtceuPrimitiveItems = collectExplicitItems(GTCEU_PRIMITIVE_IDS)
    var gtceuStoneItems = collectExplicitItems(GTCEU_STONE_IDS)
    var gtceuBronzeItems = collectExplicitItems(GTCEU_BRONZE_IDS)
    var gtceuIronItems = collectExplicitItems(GTCEU_IRON_IDS)
    restrictItemList('stage_primitive_gtceu_items', 'primitive', gtceuPrimitiveItems)

    // ------------------------------------------------------------------
    // 6. STONE AGE (early vanilla + YTech Copper/Tin gear + GTCEu early forms + early survival mods)
    // ------------------------------------------------------------------
    restrictItemList('stage_stone_age_vanilla_items', 'stone_age', collectVanillaItemsFromPathSet(stoneSet))
    restrictItemList('stage_stone_age_ytech_items', 'stone_age', ytechStoneItems)
    restrictItemList('stage_stone_age_gtceu_items', 'stone_age', gtceuStoneItems)

    var spartanNetherIds = itemIdsOf(spartanNetherEnd)
    var spartanBronzeItems = dedupeItems(collectItemsByPrefix('spartanweaponry', ['bronze_'], spartanNetherIds))
    var spartanIronItems = dedupeItems(collectItemsByPrefix('spartanweaponry', ['iron_'], spartanNetherIds))
    var spartanWipItems = dedupeItems([].concat(
      collectItemsByPrefix('spartanweaponry', WIP_SPARTAN_PREFIXES, spartanNetherIds),
      spartanNetherEnd
    ))
    var spartanExcludedFromStone = dedupeItems([].concat(
      disabledSpartanItems, spartanBronzeItems, spartanIronItems, spartanWipItems
    ))
    var stoneSpartanMod = AStages.addRestrictionForMod('stage_stone_age_spartan', 'stone_age', ['spartanweaponry'])
    if (spartanExcludedFromStone.length > 0) stoneSpartanMod.ignoreItems(spartanExcludedFromStone)

    var fdErasedItems = collectExplicitItems([
      'farmersdelight:flint_knife', 'farmersdelight:iron_knife',
      'farmersdelight:golden_knife', 'farmersdelight:diamond_knife',
      'farmersdelight:netherite_knife'
    ])
    var fdIronItems = collectExplicitItems([
      'farmersdelight:skillet',
      'farmersdelight:cooking_pot', 'farmersdelight:stove'
    ])
    var fdWipItems = dedupeItems(fdNetherEnd)
    var fdExcludedFromStone = dedupeItems([].concat(fdErasedItems, fdIronItems, fdWipItems))
    var stoneFdMod = AStages.addRestrictionForMod('stage_stone_age_farmersdelight', 'stone_age', ['farmersdelight'])
    if (fdExcludedFromStone.length > 0) stoneFdMod.ignoreItems(fdExcludedFromStone)

    var butcheryNetherIds = itemIdsOf(butcheryNetherEnd)
    var butcheryErasedItems = collectExplicitItems(['butchery:animal_fat'])
    var butcheryIronItems = dedupeItems(collectItemsByPrefix('butchery', ['iron_'], butcheryNetherIds))
    var butcheryWipItems = dedupeItems([].concat(
      collectItemsByPrefix('butchery', ['gold_', 'diamond_', 'netherite_'], butcheryNetherIds),
      collectExplicitItems(['butchery:cash_register', 'butchery:cash_register_block'].concat(BUTCHERY_WIP_SALT_SULFUR_IDS)),
      butcheryNetherEnd
    ))
    var butcheryExcludedFromStone = dedupeItems([].concat(butcheryErasedItems, butcheryIronItems, butcheryWipItems))
    var stoneButcheryMod = AStages.addRestrictionForMod('stage_stone_age_butchery', 'stone_age', ['butchery'])
    if (butcheryExcludedFromStone.length > 0) stoneButcheryMod.ignoreItems(butcheryExcludedFromStone)

    var stoneHtMod = AStages.addRestrictionForMod('stage_stone_age_hardcore_torches', 'stone_age', ['hardcore_torches'])
    if (htNetherEnd.length > 0) stoneHtMod.ignoreItems(htNetherEnd)

    var stoneSurvivalMod = AStages.addRestrictionForMod(
      'stage_stone_age_survival_mods',
      'stone_age',
      ['copperative', 'larryscopperhopper', 'thirst']
    )
    if (survivalNetherEnd.length > 0) stoneSurvivalMod.ignoreItems(survivalNetherEnd)

    // Partition Sophisticated Storage & Backpacks into 4 disjoint buckets:
    //   skip-tier upgrades -> disabled_items (Section 4)
    //   Basic + Copper containers/backpacks/upgrades -> stone_age
    //   Iron containers/backpack/copper_to_iron upgrade -> iron_age
    //   Everything else (Gold+, Shulkers, upgrades, tanks, network/utility) -> wip_age
    var stoneSophStorageSet = buildPathSet(STONE_AGE_SOPHISTICATED_STORAGE_PATHS)
    var stoneSophBackpackSet = buildPathSet(STONE_AGE_SOPHISTICATED_BACKPACK_PATHS)
    var ironSophStorageSet = buildPathSet(IRON_AGE_SOPHISTICATED_STORAGE_PATHS)
    var ironSophBackpackSet = buildPathSet(IRON_AGE_SOPHISTICATED_BACKPACK_PATHS)
    var disabledSkipSet = buildPathSet(global.removedSophisticatedSkipUpgrades)

    var stoneSophStorageItems = []
    var stoneSophBackpackItems = []
    var ironSophItems = []
    var wipSophItems = []

    var sophIt = _StageRegistries.ITEMS.getKeys().iterator()
    while (sophIt.hasNext()) {
      var sKey = sophIt.next()
      var sNs = sKey.getNamespace()
      if (sNs !== 'sophisticatedstorage' && sNs !== 'sophisticatedbackpacks') continue
      var sFull = sKey.toString()
      if (disabledSkipSet[sFull]) continue
      var sPath = sKey.getPath()
      var sItem = _StageRegistries.ITEMS.getValue(sKey)
      if (!sItem) continue
      if (sNs === 'sophisticatedstorage') {
        if (stoneSophStorageSet[sPath]) {
          stoneSophStorageItems.push(sItem)
        } else if (ironSophStorageSet[sPath]) {
          ironSophItems.push(sItem)
        } else {
          wipSophItems.push(sItem)
        }
      } else {
        if (stoneSophBackpackSet[sPath]) {
          stoneSophBackpackItems.push(sItem)
        } else if (ironSophBackpackSet[sPath]) {
          ironSophItems.push(sItem)
        } else {
          wipSophItems.push(sItem)
        }
      }
    }

    restrictItemList('stage_stone_age_sophisticated_storage', 'stone_age', stoneSophStorageItems)
    restrictItemList('stage_stone_age_sophisticated_backpacks', 'stone_age', stoneSophBackpackItems)

    // ------------------------------------------------------------------
    // 7. BRONZE AGE (ALL Bronze gear & ingot + GTCEu bronze forms + Iron Bloom + Crushed Iron + Iron Ore reveal)
    // ------------------------------------------------------------------
    restrictItemList('stage_bronze_age_items', 'bronze_age', [].concat(
      ytechBronzeItems,
      gtceuBronzeItems,
      spartanBronzeItems,
      collectVanillaItemsFromPathSet(bronzeSet)
    ))

    // ------------------------------------------------------------------
    // 8. IRON AGE (Vanilla/YTech/GTCEu/Spartan/FD/Butchery Iron + Gold/Lapis/Redstone ores)
    // ------------------------------------------------------------------
    restrictItemList('stage_iron_age_items', 'iron_age', [].concat(
      collectVanillaItemsFromPathSet(ironSet),
      ytechIronItems,
      gtceuIronItems,
      spartanIronItems,
      fdIronItems,
      butcheryIronItems,
      ironSophItems
    ))

    // ------------------------------------------------------------------
    // 9. WIP AGE (Nether, End, Gold/Diamond/Netherite, Lead, and all other mods)
    // ------------------------------------------------------------------
    restrictItemList('stage_wip_age_items', 'wip_age', [].concat(
      wipVanillaItems,
      ytechWipItems,
      spartanWipItems,
      fdWipItems,
      butcheryWipItems,
      earlyModsNetherEndItems,
      wipSophItems
    ))

    var wipNamespaceSet = {}
    var nsIt = _StageRegistries.ITEMS.getKeys().iterator()
    while (nsIt.hasNext()) {
      var ns = nsIt.next().getNamespace()
      if (!EARLY_MOD_NAMESPACES[ns]) wipNamespaceSet[ns] = true
    }
    var wipNamespaces = Object.keys(wipNamespaceSet).sort()

    var bronzeAgeAbydosCataclysmItems = collectExplicitItems(BRONZE_AGE_ABYDOS_CATACLYSM_IDS)
    restrictItemList('stage_bronze_age_abydos_cataclysm', 'bronze_age', bronzeAgeAbydosCataclysmItems)

    var questBookList = collectExplicitItems(['ftbquests:book', 'trophymanager:trophy'])
    var wipExcludedItems = dedupeItems([].concat(
      questBookList,
      gtceuPrimitiveItems,
      gtceuStoneItems,
      gtceuBronzeItems,
      gtceuIronItems,
      bronzeAgeAbydosCataclysmItems,
      disabledCataclysmEyeItems
    ))
    if (wipNamespaces.length > 0) {
      var wipModsRestriction = AStages.addRestrictionForMod('stage_wip_age_mods', 'wip_age', wipNamespaces)
      if (wipExcludedItems.length > 0) {
        wipModsRestriction.ignoreItems(wipExcludedItems)
      }
    }

    // Hide Quest Book in JEI until wip_age, but allow players to carry/open it at any age.
    // (trophymanager:trophy is exempted above so players can claim/place quest reward trophies at any age.)
    var questBookOnly = collectExplicitItems(['ftbquests:book'])
    if (questBookOnly.length > 0) {
      AStages.addRestrictionForItem('stage_wip_age_quest_book_jei', 'wip_age', questBookOnly)
        .allowInventoryStorage()
        .allowPickup()
        .allowRightClick()
        .allowLeftClick()
        .allowContainerStorage()
    }

    // ------------------------------------------------------------------
    // 10. DIMENSION RESTRICTIONS (WIP Age)
    // ------------------------------------------------------------------
    restrictDim('stage_dim_nether', 'wip_age', 'minecraft:the_nether')
    restrictDim('stage_dim_end', 'wip_age', 'minecraft:the_end')
    restrictDim('stage_dim_aether', 'wip_age', 'aether:the_aether')
    restrictDim('stage_dim_alfheim', 'wip_age', 'mythicbotany:alfheim')
    restrictDim('stage_dim_lostcity', 'wip_age', 'lostcities:lostcity')
    restrictDim('stage_dim_bloodmagic_dungeon', 'wip_age', 'bloodmagic:dungeon')
    restrictDim('stage_dim_mahoutsukai_marble', 'wip_age', 'mahoutsukai:reality_marble')
    restrictDim('stage_dim_woot_drop_sim', 'wip_age', 'woot_revived:drop_simulator')
    restrictDim('stage_dim_sg_abydos', 'bronze_age', 'sgjourney:abydos')
    restrictDim('stage_dim_sg_athos', 'wip_age', 'sgjourney:athos')
    restrictDim('stage_dim_sg_cavum_tenebrae', 'wip_age', 'sgjourney:cavum_tenebrae')
    restrictDim('stage_dim_sg_chulak', 'wip_age', 'sgjourney:chulak')
    restrictDim('stage_dim_sg_destiny', 'wip_age', 'sgjourney:destiny')
    restrictDim('stage_dim_sg_lantea', 'wip_age', 'sgjourney:lantea')
    restrictDim('stage_dim_sg_rima', 'wip_age', 'sgjourney:rima')
    restrictDim('stage_dim_sg_tollan', 'wip_age', 'sgjourney:tollan')
    restrictDim('stage_dim_sg_unitas', 'wip_age', 'sgjourney:unitas')

    // ------------------------------------------------------------------
    // 11. SERVER-SIDE RECIPE RESTRICTIONS
    // ------------------------------------------------------------------
    AStages.addRestrictionForModRecipe('stage_recipe_primitive_ytech', 'primitive', 'ytech')

    AStages.addRestrictionForModRecipe('stage_recipe_stone_minecraft', 'stone_age', 'minecraft')
      .ignoreItems(PRIMITIVE_MC_RECIPE_IDS)
    AStages.addRestrictionForModRecipe('stage_recipe_stone_ttech', 'stone_age', 'ttech')
      .ignoreItems(PRIMITIVE_TTECH_RECIPE_IDS)
    AStages.addRestrictionForModRecipe('stage_recipe_stone_spartan', 'stone_age', 'spartanweaponry')
    AStages.addRestrictionForModRecipe('stage_recipe_stone_fd', 'stone_age', 'farmersdelight')
    AStages.addRestrictionForModRecipe('stage_recipe_stone_butchery', 'stone_age', 'butchery')
    AStages.addRestrictionForModRecipe('stage_recipe_stone_ht', 'stone_age', 'hardcore_torches')
    AStages.addRestrictionForModRecipe('stage_recipe_stone_copperative', 'stone_age', 'copperative')
    AStages.addRestrictionForModRecipe('stage_recipe_stone_hopper', 'stone_age', 'larryscopperhopper')
    AStages.addRestrictionForModRecipe('stage_recipe_stone_thirst', 'stone_age', 'thirst')
    AStages.addRestrictionForModRecipe('stage_recipe_stone_sophisticatedstorage', 'stone_age', 'sophisticatedstorage')
    AStages.addRestrictionForModRecipe('stage_recipe_stone_sophisticatedbackpacks', 'stone_age', 'sophisticatedbackpacks')

    for (var w = 0; w < wipNamespaces.length; w++) {
      var wipNs = wipNamespaces[w]
      AStages.addRestrictionForModRecipe('stage_recipe_wip_' + wipNs, 'wip_age', wipNs)
    }

    console.info(
      '[stages] Registered 5-stage progression (primitive -> stone_age -> bronze_age -> iron_age -> wip_age) | ' +
      wipVanillaItems.length + ' WIP vanilla items | ' +
      earlyModsNetherEndItems.length + ' early-mod Nether/End/spawn-egg items forced to WIP | ' +
      wipNamespaces.length + ' WIP mod namespaces'
    )
  } catch (err) {
    console.error('[stages] Error registering AStages restrictions: ' + err)
  }
})

// ----------------------------------------------------------------------
// 12. RECIPE CLEANUP & ITEM UNIFICATION
// ----------------------------------------------------------------------
ServerEvents.recipes(event => {
  // Vanilla wooden & stone tool recipes are managed by:
  // kubejs/server_scripts/progression/tool_weapon_tier_progression.js

  // Remove direct vanilla furnace smelting of iron ore into iron ingots
  event.remove({ type: 'minecraft:smelting', output: 'minecraft:iron_ingot' })

  // Unify YTech unlit torch output with Hardcore Torches unlit torch
  // (ytech:unlit_torch & butchery:animal_fat are 5-layer erased via unification_erased_items.js)
  event.replaceOutput({ output: 'ytech:unlit_torch' }, 'ytech:unlit_torch', 'hardcore_torches:unlit_torch')
})
