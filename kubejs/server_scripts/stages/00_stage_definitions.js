// 4-Stage Age Progression System (dev branch)
// Stages: primitive -> stone_age -> bronze_age -> wip_age
// Permanently retired items live on unobtainable stage `disabled_items`.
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
  thirst: true
}

const WIP_SPARTAN_PREFIXES = [
  'iron_', 'golden_', 'diamond_', 'netherite_', 'tin_', 'silver_',
  'electrum_', 'lead_', 'nickel_', 'invar_', 'constantan_',
  'platinum_', 'aluminum_', 'steel_'
]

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

const STONE_AGE_VANILLA_BASE_PATHS = [
  // Basic crafting / utility / storage
  'crafting_table', 'chest', 'barrel', 'ladder', 'torch', 'campfire', 'smoker',
  'composter', 'lectern', 'loom', 'cartography_table', 'fletching_table', 'bowl',
  'painting', 'item_frame', 'flower_pot', 'paper', 'book', 'bookshelf',
  'writable_book', 'written_book', 'map', 'filled_map', 'lead', 'name_tag',
  'saddle', 'leather_horse_armor', 'bone_meal', 'bone_block', 'sugar',
  'charcoal', 'hay_block', 'carved_pumpkin', 'jack_o_lantern',
  // Early tools / weapons (no wooden_sword; leather armor added via restrictArmorList)
  'wooden_pickaxe', 'wooden_axe', 'wooden_shovel', 'wooden_hoe',
  'stone_pickaxe', 'stone_axe', 'stone_shovel', 'stone_hoe', 'stone_sword',
  'bow', 'arrow', 'fishing_rod',
  // Early Old World foods
  'bread', 'cooked_beef', 'cooked_porkchop', 'cooked_mutton', 'cooked_chicken',
  'cooked_rabbit', 'cooked_cod', 'cooked_salmon', 'mushroom_stew', 'rabbit_stew',
  'pumpkin_pie', 'cake', 'cookie',
  // Stone / sandstone / clay / brick / glass / copper building blocks
  'cobblestone_stairs', 'cobblestone_slab', 'cobblestone_wall',
  'mossy_cobblestone_stairs', 'mossy_cobblestone_slab', 'mossy_cobblestone_wall',
  'smooth_stone', 'smooth_stone_slab', 'stone_stairs', 'stone_slab',
  'stone_bricks', 'cracked_stone_bricks', 'mossy_stone_bricks',
  'chiseled_stone_bricks', 'stone_brick_stairs', 'stone_brick_slab',
  'stone_brick_wall', 'stone_button', 'stone_pressure_plate',
  'sandstone_stairs', 'sandstone_slab', 'sandstone_wall', 'chiseled_sandstone',
  'cut_sandstone', 'cut_sandstone_slab', 'smooth_sandstone',
  'smooth_sandstone_stairs', 'smooth_sandstone_slab',
  'brick', 'bricks', 'brick_stairs', 'brick_slab', 'brick_wall',
  'terracotta', 'glass', 'glass_pane', 'glass_bottle',
  'copper_ingot', 'raw_copper_block', 'copper_block',
  'cut_copper', 'cut_copper_stairs', 'cut_copper_slab',
  'exposed_copper', 'exposed_cut_copper', 'exposed_cut_copper_stairs', 'exposed_cut_copper_slab',
  'weathered_copper', 'weathered_cut_copper', 'weathered_cut_copper_stairs', 'weathered_cut_copper_slab',
  'oxidized_copper', 'oxidized_cut_copper', 'oxidized_cut_copper_stairs', 'oxidized_cut_copper_slab',
  'waxed_copper_block', 'waxed_cut_copper', 'waxed_cut_copper_stairs', 'waxed_cut_copper_slab',
  'lightning_rod', 'brush'
]

const STONE_AGE_WOOD_TYPES = ['oak', 'birch', 'spruce']
const STONE_AGE_WOOD_SUFFIXES = [
  '_planks', '_stairs', '_slab', '_fence', '_fence_gate', '_door', '_trapdoor',
  '_button', '_pressure_plate', '_sign', '_hanging_sign', '_boat', '_chest_boat',
  '_wood'
]
const STONE_AGE_DYE_COLORS = [
  'white', 'yellow', 'red', 'orange', 'black', 'brown',
  'gray', 'light_gray', 'pink', 'green', 'lime'
]
const STONE_AGE_COLOR_SUFFIXES = [
  '_dye', '_wool', '_carpet', '_bed', '_banner',
  '_terracotta', '_stained_glass', '_stained_glass_pane'
]
const STONE_AGE_ARMOR_PATHS = [
  'leather_helmet', 'leather_chestplate', 'leather_leggings', 'leather_boots'
]
const BRONZE_AGE_VANILLA_PATHS = [
  'iron_ore', 'deepslate_iron_ore', 'raw_iron', 'raw_iron_block'
]
const DISABLED_VANILLA_PATHS = ['wooden_sword']

function buildPathSet(arr) {
  var set = {}
  for (var i = 0; i < arr.length; i++) set[arr[i]] = true
  return set
}

function buildStoneAgeVanillaPathSet() {
  var set = buildPathSet(STONE_AGE_VANILLA_BASE_PATHS)
  var w = 0
  var s = 0
  for (w = 0; w < STONE_AGE_WOOD_TYPES.length; w++) {
    var wood = STONE_AGE_WOOD_TYPES[w]
    set['stripped_' + wood + '_log'] = true
    set['stripped_' + wood + '_wood'] = true
    for (s = 0; s < STONE_AGE_WOOD_SUFFIXES.length; s++) {
      set[wood + STONE_AGE_WOOD_SUFFIXES[s]] = true
    }
  }
  var c = 0
  var cs = 0
  for (c = 0; c < STONE_AGE_DYE_COLORS.length; c++) {
    var col = STONE_AGE_DYE_COLORS[c]
    for (cs = 0; cs < STONE_AGE_COLOR_SUFFIXES.length; cs++) {
      set[col + STONE_AGE_COLOR_SUFFIXES[cs]] = true
    }
  }
  return set
}

function safeBlockState(id) {
  var block = _StageRegistries.BLOCKS.getValue(new _StageRL(id))
  if (!block) return null
  return block.defaultBlockState()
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

function restrictArmorList(restrictionId, stage, items) {
  var deduped = dedupeItems(items)
  if (deduped.length === 0) return
  AStages.addRestrictionForArmor(restrictionId, stage, deduped)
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
    // 0. REGISTER STAGES (4 active stages + unobtainable disabled_items)
    // ------------------------------------------------------------------
    AStages.customizeStage('primitive')
    AStages.customizeStage('stone_age')
    AStages.customizeStage('bronze_age')
    AStages.customizeStage('wip_age')

    // ------------------------------------------------------------------
    // 1. ORE HIDING
    // ------------------------------------------------------------------
    restrictOre('old_world_ore_iron', 'bronze_age', 'minecraft:iron_ore', 'minecraft:stone')
    restrictOre('old_world_ore_deepslate_iron', 'bronze_age', 'minecraft:deepslate_iron_ore', 'minecraft:deepslate')

    restrictOre('old_world_ore_gold', 'wip_age', 'minecraft:gold_ore', 'minecraft:stone')
    restrictOre('old_world_ore_deepslate_gold', 'wip_age', 'minecraft:deepslate_gold_ore', 'minecraft:deepslate')
    restrictOre('old_world_ore_lapis', 'wip_age', 'minecraft:lapis_ore', 'minecraft:stone')
    restrictOre('old_world_ore_deepslate_lapis', 'wip_age', 'minecraft:deepslate_lapis_ore', 'minecraft:deepslate')
    restrictOre('old_world_ore_redstone', 'wip_age', 'minecraft:redstone_ore', 'minecraft:stone')
    restrictOre('old_world_ore_deepslate_redstone', 'wip_age', 'minecraft:deepslate_redstone_ore', 'minecraft:deepslate')
    restrictOre('old_world_ore_diamond', 'wip_age', 'minecraft:diamond_ore', 'minecraft:stone')
    restrictOre('old_world_ore_deepslate_diamond', 'wip_age', 'minecraft:deepslate_diamond_ore', 'minecraft:deepslate')
    restrictOre('old_world_ore_emerald', 'wip_age', 'minecraft:emerald_ore', 'minecraft:stone')
    restrictOre('old_world_ore_deepslate_emerald', 'wip_age', 'minecraft:deepslate_emerald_ore', 'minecraft:deepslate')
    restrictOre('old_world_ore_ancient_debris', 'wip_age', 'minecraft:ancient_debris', 'minecraft:netherrack')

    // ------------------------------------------------------------------
    // 2. PARTITION VANILLA ITEMS (disjoint: natural / stone_age / bronze_age / disabled / wip_age)
    // ------------------------------------------------------------------
    var naturalSet = buildPathSet(OLD_WORLD_NATURAL_VANILLA_PATHS)
    var stoneSet = buildStoneAgeVanillaPathSet()
    var stoneArmorSet = buildPathSet(STONE_AGE_ARMOR_PATHS)
    var bronzeSet = buildPathSet(BRONZE_AGE_VANILLA_PATHS)
    var disabledSet = buildPathSet(DISABLED_VANILLA_PATHS)

    var wipVanillaItems = []
    var it = _StageRegistries.ITEMS.getKeys().iterator()
    while (it.hasNext()) {
      var key = it.next()
      if (key.getNamespace() !== 'minecraft') continue
      var path = key.getPath()
      if (naturalSet[path] || stoneSet[path] || stoneArmorSet[path] || bronzeSet[path] || disabledSet[path]) continue
      var item = _StageRegistries.ITEMS.getValue(key)
      if (item) wipVanillaItems.push(item)
    }

    // ------------------------------------------------------------------
    // 3. PERMANENTLY DISABLED ITEMS (unobtainable stage)
    // ------------------------------------------------------------------
    var disabledSpartanItems = collectExplicitItems(global.removedSpartanWeapons)
    var disabledItems = [].concat(
      disabledSpartanItems,
      collectExplicitItems(['ytech:antler_pickaxe', 'minecraft:wooden_sword'])
    )
    restrictItemList('stage_disabled_progression_items', 'disabled_items', disabledItems)

    // ------------------------------------------------------------------
    // 4. PRIMITIVE AGE (ALL YTech items except retired, Bronze gear, and WIP metals)
    // ------------------------------------------------------------------
    var ytechBronzeItems = [].concat(
      collectItemsByPrefix('ytech', ['bronze_'], ['ytech:bronze_ingot']),
      collectExplicitItems(['ytech:reinforced_brick_chimney', 'ytech:iron_bloom'])
    )
    var ytechWipItems = collectItemsByPrefix('ytech', ['iron_', 'golden_', 'lead_'], ['ytech:iron_bloom'])
    var ytechExcluded = dedupeItems([].concat(
      collectExplicitItems(['ytech:antler_pickaxe']),
      ytechBronzeItems,
      ytechWipItems
    ))
    var primitiveYtechMod = AStages.addRestrictionForMod('stage_primitive_ytech_items', 'primitive', ['ytech'])
    if (ytechExcluded.length > 0) primitiveYtechMod.ignoreItems(ytechExcluded)

    // ------------------------------------------------------------------
    // 5. STONE AGE (early vanilla + early survival mods)
    // ------------------------------------------------------------------
    restrictItemList('stage_stone_age_vanilla_items', 'stone_age', collectVanillaItemsFromPathSet(stoneSet))
    restrictArmorList('stage_stone_age_leather_armor', 'stone_age', collectExplicitItems([
      'minecraft:leather_helmet', 'minecraft:leather_chestplate',
      'minecraft:leather_leggings', 'minecraft:leather_boots'
    ]))

    var spartanBronzeItems = collectItemsByPrefix('spartanweaponry', ['bronze_'], [])
    var spartanWipItems = collectItemsByPrefix('spartanweaponry', WIP_SPARTAN_PREFIXES, [])
    var spartanExcluded = dedupeItems([].concat(disabledSpartanItems, spartanBronzeItems, spartanWipItems))
    var stoneSpartanMod = AStages.addRestrictionForMod('stage_stone_age_spartan', 'stone_age', ['spartanweaponry'])
    if (spartanExcluded.length > 0) stoneSpartanMod.ignoreItems(spartanExcluded)

    var fdWipItems = collectExplicitItems([
      'farmersdelight:iron_knife', 'farmersdelight:golden_knife',
      'farmersdelight:diamond_knife', 'farmersdelight:netherite_knife'
    ])
    var stoneFdMod = AStages.addRestrictionForMod('stage_stone_age_farmersdelight', 'stone_age', ['farmersdelight'])
    if (fdWipItems.length > 0) stoneFdMod.ignoreItems(fdWipItems)

    var butcheryWipItems = [].concat(
      collectItemsByPrefix('butchery', ['iron_', 'gold_', 'diamond_', 'netherite_'], []),
      collectExplicitItems(['butchery:cash_register', 'butchery:cash_register_block'])
    )
    var stoneButcheryMod = AStages.addRestrictionForMod('stage_stone_age_butchery', 'stone_age', ['butchery'])
    if (butcheryWipItems.length > 0) stoneButcheryMod.ignoreItems(butcheryWipItems)

    AStages.addRestrictionForMod(
      'stage_stone_age_survival_mods',
      'stone_age',
      ['hardcore_torches', 'copperative', 'larryscopperhopper', 'thirst']
    )

    // ------------------------------------------------------------------
    // 6. BRONZE AGE (Bronze gear + Iron Bloom + Iron Ore reveal)
    // ------------------------------------------------------------------
    var bronzeVanillaItems = collectVanillaItemsFromPathSet(bronzeSet)
    restrictItemList('stage_bronze_age_items', 'bronze_age', [].concat(
      ytechBronzeItems,
      spartanBronzeItems,
      bronzeVanillaItems
    ))
    restrictArmorList('stage_bronze_age_armor', 'bronze_age', collectExplicitItems([
      'ytech:bronze_helmet', 'ytech:bronze_chestplate',
      'ytech:bronze_leggings', 'ytech:bronze_boots'
    ]))

    // ------------------------------------------------------------------
    // 7. WIP AGE (Iron+, Nether, End, and all other mod namespaces)
    // ------------------------------------------------------------------
    var wipArmorItems = collectExplicitItems([
      'minecraft:iron_helmet', 'minecraft:iron_chestplate', 'minecraft:iron_leggings', 'minecraft:iron_boots',
      'minecraft:golden_helmet', 'minecraft:golden_chestplate', 'minecraft:golden_leggings', 'minecraft:golden_boots',
      'minecraft:diamond_helmet', 'minecraft:diamond_chestplate', 'minecraft:diamond_leggings', 'minecraft:diamond_boots',
      'minecraft:netherite_helmet', 'minecraft:netherite_chestplate', 'minecraft:netherite_leggings', 'minecraft:netherite_boots'
    ])
    restrictItemList('stage_wip_age_items', 'wip_age', [].concat(
      wipVanillaItems,
      ytechWipItems,
      spartanWipItems,
      fdWipItems,
      butcheryWipItems
    ))
    restrictArmorList('stage_wip_age_armor', 'wip_age', wipArmorItems)

    var wipNamespaceSet = {}
    var nsIt = _StageRegistries.ITEMS.getKeys().iterator()
    while (nsIt.hasNext()) {
      var ns = nsIt.next().getNamespace()
      if (!EARLY_MOD_NAMESPACES[ns]) wipNamespaceSet[ns] = true
    }
    var wipNamespaces = Object.keys(wipNamespaceSet).sort()

    var questBookList = collectExplicitItems(['ftbquests:book'])
    if (wipNamespaces.length > 0) {
      var wipModsRestriction = AStages.addRestrictionForMod('stage_wip_age_mods', 'wip_age', wipNamespaces)
      if (questBookList.length > 0) {
        wipModsRestriction.ignoreItems(questBookList)
      }
    }

    // Hide Quest Book in JEI until wip_age, but allow players to carry/open it at any age.
    if (questBookList.length > 0) {
      AStages.addRestrictionForItem('stage_wip_age_quest_book_jei', 'wip_age', questBookList)
        .allowInventoryStorage()
        .allowPickup()
        .allowRightClick()
        .allowLeftClick()
        .allowContainerStorage()
    }

    // ------------------------------------------------------------------
    // 8. DIMENSION RESTRICTIONS (WIP Age)
    // ------------------------------------------------------------------
    restrictDim('stage_dim_nether', 'wip_age', 'minecraft:the_nether')
    restrictDim('stage_dim_end', 'wip_age', 'minecraft:the_end')
    restrictDim('stage_dim_aether', 'wip_age', 'aether:the_aether')
    restrictDim('stage_dim_alfheim', 'wip_age', 'mythicbotany:alfheim')
    restrictDim('stage_dim_lostcity', 'wip_age', 'lostcities:lostcity')

    // ------------------------------------------------------------------
    // 9. SERVER-SIDE RECIPE RESTRICTIONS
    // ------------------------------------------------------------------
    AStages.addRestrictionForModRecipe('stage_recipe_primitive_ytech', 'primitive', 'ytech')

    AStages.addRestrictionForModRecipe('stage_recipe_stone_minecraft', 'stone_age', 'minecraft')
    AStages.addRestrictionForModRecipe('stage_recipe_stone_spartan', 'stone_age', 'spartanweaponry')
    AStages.addRestrictionForModRecipe('stage_recipe_stone_fd', 'stone_age', 'farmersdelight')
    AStages.addRestrictionForModRecipe('stage_recipe_stone_butchery', 'stone_age', 'butchery')
    AStages.addRestrictionForModRecipe('stage_recipe_stone_ht', 'stone_age', 'hardcore_torches')
    AStages.addRestrictionForModRecipe('stage_recipe_stone_copperative', 'stone_age', 'copperative')
    AStages.addRestrictionForModRecipe('stage_recipe_stone_hopper', 'stone_age', 'larryscopperhopper')
    AStages.addRestrictionForModRecipe('stage_recipe_stone_thirst', 'stone_age', 'thirst')
    AStages.addRestrictionForModRecipe('stage_recipe_stone_ttech', 'stone_age', 'ttech')
      .ignoreItems(['ttech:wooden_plate_from_chopping'])

    for (var w = 0; w < wipNamespaces.length; w++) {
      var wipNs = wipNamespaces[w]
      AStages.addRestrictionForModRecipe('stage_recipe_wip_' + wipNs, 'wip_age', wipNs)
    }

    console.info(
      '[stages] Registered 4-stage progression (primitive -> stone_age -> bronze_age -> wip_age) | ' +
      wipVanillaItems.length + ' WIP vanilla items | ' +
      wipNamespaces.length + ' WIP mod namespaces'
    )
  } catch (err) {
    console.error('[stages] Error registering AStages restrictions: ' + err)
  }
})

// ----------------------------------------------------------------------
// 10. RECIPE CLEANUP & ITEM UNIFICATION
// ----------------------------------------------------------------------
ServerEvents.recipes(event => {
  // Vanilla wooden & stone tool recipes are managed by:
  // kubejs/server_scripts/progression/tool_weapon_tier_progression.js

  // Remove direct vanilla furnace smelting of iron ore into iron ingots
  event.remove({ type: 'minecraft:smelting', output: 'minecraft:iron_ingot' })

  // Unify YTech unlit torch output with Hardcore Torches unlit torch
  event.replaceOutput({ output: 'ytech:unlit_torch' }, 'ytech:unlit_torch', 'hardcore_torches:unlit_torch')
  event.shapeless('hardcore_torches:unlit_torch', ['ytech:unlit_torch']).id('ttech:ytech_unlit_torch_to_hardcore')

  // Bridge Butchery animal fat <-> Hardcore Torches animal fat (lantern oil)
  event.shapeless('hardcore_torches:animal_fat', ['butchery:animal_fat']).id('ttech:butchery_fat_to_hardcore_fat')
  event.shapeless('butchery:animal_fat', ['hardcore_torches:animal_fat']).id('ttech:hardcore_fat_to_butchery_fat')
})
