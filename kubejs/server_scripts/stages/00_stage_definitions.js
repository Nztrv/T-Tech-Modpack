// Early-Game Progression & Survival Overhaul (dev branch)
// Stage hierarchy: stone_age (default) -> copper_age -> bronze_age -> iron_age -> late_ages
//
// Uses AStages 2.5.3 KubeJS bindings (`AStages`) to hide ores and lock/hide
// items, armor, and weapons in JEI until the matching progression stage is unlocked.

const _StageRL = Java.loadClass('net.minecraft.resources.ResourceLocation')
const _StageRegistries = Java.loadClass('net.minecraftforge.registries.ForgeRegistries')

function safeBlockState(id) {
  const block = _StageRegistries.BLOCKS.getValue(new _StageRL(id))
  if (!block) return null
  return block.defaultBlockState()
}

function collectItemsByPrefix(namespace, prefixes, excludes) {
  const excludedSet = {}
  if (excludes) {
    for (var i = 0; i < excludes.length; i++) excludedSet[excludes[i]] = true
  }
  const out = []
  const keys = _StageRegistries.ITEMS.getKeys()
  const it = keys.iterator()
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
  const out = []
  for (var i = 0; i < ids.length; i++) {
    var key = new _StageRL(ids[i])
    if (_StageRegistries.ITEMS.containsKey(key)) {
      var item = _StageRegistries.ITEMS.getValue(key)
      if (item) out.push(item)
    } else {
      console.warn('[stages] Skipping missing item id: ' + ids[i])
    }
  }
  return out
}

// Rhino converts JS arrays to the Item... arguments expected by AStages.
function restrictItemList(restrictionId, stage, items) {
  if (!items || items.length === 0) return
  AStages.addRestrictionForItem(restrictionId, stage, items)
}

function restrictArmorList(restrictionId, stage, items) {
  if (!items || items.length === 0) return
  AStages.addRestrictionForArmor(restrictionId, stage, items)
}

function restrictOre(restrictionId, stage, targetId, replacementId) {
  const target = safeBlockState(targetId)
  const replacement = safeBlockState(replacementId)
  if (!target || !replacement) {
    console.warn('[stages] Skipping missing ore/replacement: ' + targetId + ' -> ' + replacementId)
    return
  }
  AStages.addRestrictionForOre(restrictionId, stage, target, replacement)
}

ServerEvents.loaded(() => {
  try {
    // ------------------------------------------------------------------
    // 1. ORE HIDING
    // ------------------------------------------------------------------
    // Iron Ore is revealed at bronze_age so players can mine it with a
    // YTech Bronze Pickaxe and smelt their first Iron Ingot to trigger iron_age.
    restrictOre('old_world_ore_iron', 'bronze_age', 'minecraft:iron_ore', 'minecraft:stone')
    restrictOre('old_world_ore_deepslate_iron', 'bronze_age', 'minecraft:deepslate_iron_ore', 'minecraft:deepslate')

    restrictOre('old_world_ore_gold', 'iron_age', 'minecraft:gold_ore', 'minecraft:stone')
    restrictOre('old_world_ore_deepslate_gold', 'iron_age', 'minecraft:deepslate_gold_ore', 'minecraft:deepslate')
    restrictOre('old_world_ore_lapis', 'iron_age', 'minecraft:lapis_ore', 'minecraft:stone')
    restrictOre('old_world_ore_deepslate_lapis', 'iron_age', 'minecraft:deepslate_lapis_ore', 'minecraft:deepslate')
    restrictOre('old_world_ore_redstone', 'iron_age', 'minecraft:redstone_ore', 'minecraft:stone')
    restrictOre('old_world_ore_deepslate_redstone', 'iron_age', 'minecraft:deepslate_redstone_ore', 'minecraft:deepslate')

    restrictOre('old_world_ore_diamond', 'late_ages', 'minecraft:diamond_ore', 'minecraft:stone')
    restrictOre('old_world_ore_deepslate_diamond', 'late_ages', 'minecraft:deepslate_diamond_ore', 'minecraft:deepslate')
    restrictOre('old_world_ore_emerald', 'late_ages', 'minecraft:emerald_ore', 'minecraft:stone')
    restrictOre('old_world_ore_deepslate_emerald', 'late_ages', 'minecraft:deepslate_emerald_ore', 'minecraft:deepslate')
    restrictOre('old_world_ore_ancient_debris', 'late_ages', 'minecraft:ancient_debris', 'minecraft:netherrack')

    // ------------------------------------------------------------------
    // 2. COPPER AGE
    // ------------------------------------------------------------------
    var copperAgeItems = [].concat(
      collectItemsByPrefix('ytech', ['copper_'], []),
      collectItemsByPrefix('spartanweaponry', ['copper_'], []),
      collectItemsByPrefix('larryscopperhopper', [''], []),
      collectExplicitItems([
        'farmersdelight:cooking_pot',
        'hardcore_torches:oil_can',
        'hardcore_torches:unlit_lantern',
        'hardcore_torches:lit_lantern',
        'butchery:copper_cleaver',
        'butchery:copper_skinning_knife'
      ])
    )
    // Functional Copperative mechanisms (leaves decorative bricks/tiles/pillars accessible)
    var copperativeFunctional = []
    var cKeys = _StageRegistries.ITEMS.getKeys().iterator()
    var funcWords = ['cog_block', 'comparator', 'crank', 'dispenser', 'dropper', 'headlight', 'lever', 'observer', 'piston', 'powered_rail', 'relayer', 'repeater', 'toggler', 'copper_door', 'copper_trapdoor']
    while (cKeys.hasNext()) {
      var k = cKeys.next()
      if (k.getNamespace() !== 'copperative') continue
      var p = k.getPath()
      for (var f = 0; f < funcWords.length; f++) {
        if (p.indexOf(funcWords[f]) !== -1) {
          var item = _StageRegistries.ITEMS.getValue(k)
          if (item) copperativeFunctional.push(item)
          break
        }
      }
    }
    restrictItemList('stage_copper_age_items', 'copper_age', copperAgeItems.concat(copperativeFunctional))
    restrictArmorList('stage_copper_age_armor', 'copper_age', collectExplicitItems([
      'ytech:copper_helmet', 'ytech:copper_chestplate', 'ytech:copper_leggings', 'ytech:copper_boots'
    ]))

    // ------------------------------------------------------------------
    // 3. BRONZE AGE
    // ------------------------------------------------------------------
    // Exclude ytech:bronze_ingot so obtaining it can trigger bronze_age.
    var bronzeAgeItems = [].concat(
      collectItemsByPrefix('ytech', ['bronze_'], ['ytech:bronze_ingot']),
      collectItemsByPrefix('spartanweaponry', ['bronze_'], []),
      collectExplicitItems(['ytech:reinforced_brick_chimney'])
    )
    restrictItemList('stage_bronze_age_items', 'bronze_age', bronzeAgeItems)
    restrictArmorList('stage_bronze_age_armor', 'bronze_age', collectExplicitItems([
      'ytech:bronze_helmet', 'ytech:bronze_chestplate', 'ytech:bronze_leggings', 'ytech:bronze_boots'
    ]))

    // ------------------------------------------------------------------
    // 4. IRON AGE
    // ------------------------------------------------------------------
    // Do NOT lock minecraft:iron_ingot so players can obtain it to trigger iron_age.
    var ironAgeItems = [].concat(
      collectItemsByPrefix('ytech', ['iron_', 'golden_'], ['ytech:iron_bloom']),
      collectItemsByPrefix('spartanweaponry', ['iron_', 'golden_'], []),
      collectExplicitItems([
        'minecraft:furnace',
        'minecraft:blast_furnace',
        'minecraft:iron_pickaxe', 'minecraft:iron_axe', 'minecraft:iron_shovel', 'minecraft:iron_hoe', 'minecraft:iron_sword',
        'minecraft:golden_pickaxe', 'minecraft:golden_axe', 'minecraft:golden_shovel', 'minecraft:golden_hoe', 'minecraft:golden_sword',
        'farmersdelight:iron_knife', 'farmersdelight:golden_knife',
        'butchery:iron_cleaver', 'butchery:iron_skinning_knife',
        'butchery:gold_cleaver', 'butchery:gold_skinning_knife'
      ])
    )
    restrictItemList('stage_iron_age_items', 'iron_age', ironAgeItems)
    restrictArmorList('stage_iron_age_armor', 'iron_age', collectExplicitItems([
      'minecraft:iron_helmet', 'minecraft:iron_chestplate', 'minecraft:iron_leggings', 'minecraft:iron_boots',
      'minecraft:golden_helmet', 'minecraft:golden_chestplate', 'minecraft:golden_leggings', 'minecraft:golden_boots'
    ]))

    // ------------------------------------------------------------------
    // 5. LATE AGES (Placeholder lock for dev branch)
    // ------------------------------------------------------------------
    var latePrefixes = [
      'diamond_', 'netherite_', 'tin_', 'silver_', 'electrum_', 'lead_',
      'nickel_', 'invar_', 'constantan_', 'platinum_', 'aluminum_', 'steel_'
    ]
    var lateItems = [].concat(
      collectItemsByPrefix('spartanweaponry', latePrefixes, []),
      collectItemsByPrefix('ytech', ['lead_'], []),
      collectExplicitItems([
        'minecraft:diamond_pickaxe', 'minecraft:diamond_axe', 'minecraft:diamond_shovel', 'minecraft:diamond_hoe', 'minecraft:diamond_sword',
        'minecraft:netherite_pickaxe', 'minecraft:netherite_axe', 'minecraft:netherite_shovel', 'minecraft:netherite_hoe', 'minecraft:netherite_sword',
        'farmersdelight:diamond_knife', 'farmersdelight:netherite_knife',
        'butchery:diamond_cleaver', 'butchery:diamond_skinning_knife',
        'butchery:netherite_cleaver', 'butchery:netherite_skinning_knife',
        'butchery:cash_register', 'butchery:cash_register_block'
      ])
    )
    restrictItemList('stage_late_ages_items', 'late_ages', lateItems)
    restrictArmorList('stage_late_ages_armor', 'late_ages', collectExplicitItems([
      'minecraft:diamond_helmet', 'minecraft:diamond_chestplate', 'minecraft:diamond_leggings', 'minecraft:diamond_boots',
      'minecraft:netherite_helmet', 'minecraft:netherite_chestplate', 'minecraft:netherite_leggings', 'minecraft:netherite_boots'
    ]))

    // ------------------------------------------------------------------
    // 6. PERMANENTLY DISABLED ITEMS (Unobtainable stage — ensures AStages
    //    also hides removed wooden Spartan weapons, Antler Pickaxe, and
    //    Wooden Sword from JEI and prevents use/pickup)
    // ------------------------------------------------------------------
    const disabledItems = [].concat(
      collectItemsByPrefix('spartanweaponry', ['wooden_'], ['spartanweaponry:wooden_arrow']),
      collectExplicitItems(['ytech:antler_pickaxe', 'minecraft:wooden_sword'])
    )
    restrictItemList('stage_disabled_progression_items', 'disabled_items', disabledItems)

    console.info('[stages] Registered Stone -> Copper -> Bronze -> Iron -> Late Ages AStages restrictions')
  } catch (err) {
    console.error('[stages] Error registering AStages restrictions: ' + err)
  }
})

// ----------------------------------------------------------------------
// 6. RECIPE CLEANUP & ITEM UNIFICATION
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
