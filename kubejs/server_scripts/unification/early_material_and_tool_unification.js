// Early-Game Material & Tool Unification (1.20.1 Forge / KubeJS)
//
// - Strips tags from permanently erased duplicate items & bridges GTCEu T2+ tool tags
//   into YTech's #forge:hammers/files/saws/knives/mortar_and_pestles and Farmer's Delight
//   #farmersdelight:tools/knives.
// - Ensures gtceu:aluminium_ingot resolves #forge:ingots/aluminum for Spartan Weaponry.
// - Unifies YTech/Copperative early outputs to canonical GTCEu items (belt-and-suspenders
//   alongside Almost Unified 0.11.0 for custom YTech serializers).
// - Rewrites butchery:animal_fat inputs -> hardcore_torches:animal_fat before erasing.
// - Provides `ttech:` crafting recipes for stone_age/iron_age GTCEu utility tools & parts.
//
// Rhino 2001.2.3 safe: use `var` in loops.

ServerEvents.tags('item', event => {
  var erased = global.erasedUnificationItems || []
  for (var i = 0; i < erased.length; i++) {
    event.removeAllTagsFrom(erased[i])
  }
  event.removeAllTagsFrom('ytech:antler_pickaxe')
  event.removeAllTagsFrom('minecraft:wooden_sword')

  // Bridge GTCEu T2+ tool tags -> YTech tag aliases & Farmer's Delight knife tag
  event.add('forge:hammers', '#forge:tools/hammers')
  event.add('forge:files', '#forge:tools/files')
  event.add('forge:saws', '#forge:tools/saws')
  event.add('forge:knives', '#forge:tools/knives')
  event.add('forge:mortar_and_pestles', '#forge:tools/mortars')
  event.add('farmersdelight:tools/knives', '#forge:tools/knives')

  // Spelling bridge for Spartan Weaponry aluminum_* weapons
  if (Item.exists('gtceu:aluminium_ingot')) {
    event.add('forge:ingots/aluminum', 'gtceu:aluminium_ingot')
  }
})

function _replaceOutputIfExists(event, dupId, canonId) {
  if (Item.exists(canonId)) {
    event.replaceOutput({}, dupId, canonId)
    return 1
  }
  console.warn('[unification] Missing canonical GTCEu item: ' + canonId)
  return 0
}

function _replaceGtIronRecipe(event, outId, recipeId, pattern, keys, dmgTags) {
  if (!Item.exists(outId)) {
    console.warn('[unification] Missing GTCEu early tool/part: ' + outId)
    return 0
  }
  event.remove({ mod: 'gtceu', output: outId, type: 'minecraft:crafting_shaped' })
  var rec = event.shaped(outId, pattern, keys)
  if (dmgTags && dmgTags.length > 0) {
    for (var d = 0; d < dmgTags.length; d++) {
      rec = rec.damageIngredient(dmgTags[d])
    }
  }
  rec.id(recipeId)
  return 1
}

ServerEvents.recipes(event => {
  // 1. Rewire butchery:animal_fat inputs -> hardcore_torches:animal_fat BEFORE erasing
  //    (preserves butchery:animalfatcandlerecipe using unified fat).
  event.replaceInput({ input: 'butchery:animal_fat' }, 'butchery:animal_fat', 'hardcore_torches:animal_fat')

  // 2. Remove all recipes producing or consuming permanently erased items
  var erased = global.erasedUnificationItems || []
  for (var i = 0; i < erased.length; i++) {
    var id = erased[i]
    event.remove({ output: id })
    event.remove({ input: id })
  }

  // 3. Explicit output unification -> canonical GTCEu early material forms
  //    (covers custom serializers like ytech:hammering, ytech:smelting, ytech:remaining_*)
  var unifiedCount = 0
  var directMap = [
    ['ytech:tin_ingot', 'gtceu:tin_ingot'],
    ['ytech:tin_block', 'gtceu:tin_block'],
    ['ytech:bronze_ingot', 'gtceu:bronze_ingot'],
    ['ytech:bronze_block', 'gtceu:bronze_block'],
    ['ytech:lead_ingot', 'gtceu:lead_ingot'],
    ['ytech:lead_block', 'gtceu:lead_block'],
    ['copperative:copper_nugget', 'gtceu:copper_nugget'],
    ['ytech:golden_plate', 'gtceu:gold_plate'],
    ['ytech:golden_rod', 'gtceu:gold_rod'],
    ['ytech:golden_bolt', 'gtceu:gold_bolt']
  ]
  for (var m = 0; m < directMap.length; m++) {
    unifiedCount += _replaceOutputIfExists(event, directMap[m][0], directMap[m][1])
  }

  var earlyMetals = ['copper', 'bronze', 'iron', 'tin', 'lead']
  var earlyForms = ['plate', 'rod', 'bolt']
  for (var em = 0; em < earlyMetals.length; em++) {
    var metal = earlyMetals[em]
    for (var ef = 0; ef < earlyForms.length; ef++) {
      var form = earlyForms[ef]
      unifiedCount += _replaceOutputIfExists(event, 'ytech:' + metal + '_' + form, 'gtceu:' + metal + '_' + form)
    }
  }

  // 4. `ttech:` recipes for Stone Age & Iron Age GTCEu utility tools and parts
  //    (allowed in stone_age/iron_age via stage_recipe_stone_ttech and jei_stage_recipe_filter.js)
  var gtTools = 0
  gtTools += _replaceGtIronRecipe(
    event,
    'gtceu:wood_mallet',
    'ttech:gt_wood_mallet',
    [' WW', 'WW ', 'S  '],
    { W: '#minecraft:planks', S: '#forge:rods/wooden' },
    []
  )
  gtTools += _replaceGtIronRecipe(
    event,
    'gtceu:iron_hammer',
    'ttech:gt_iron_hammer',
    ['II ', 'IIS', 'II '],
    { I: '#forge:ingots/iron', S: '#forge:rods/wooden' },
    []
  )
  gtTools += _replaceGtIronRecipe(
    event,
    'gtceu:iron_file',
    'ttech:gt_iron_file',
    [' P', ' P', 'S '],
    { P: '#forge:plates/iron', S: '#forge:rods/wooden' },
    []
  )
  gtTools += _replaceGtIronRecipe(
    event,
    'gtceu:iron_saw',
    'ttech:gt_iron_saw',
    ['SSP', 'FPH'],
    { S: '#forge:rods/wooden', P: '#forge:plates/iron', F: '#forge:files', H: '#forge:hammers' },
    ['#forge:files', '#forge:hammers']
  )
  gtTools += _replaceGtIronRecipe(
    event,
    'gtceu:iron_knife',
    'ttech:gt_iron_knife',
    ['F ', 'PH', 'S '],
    { P: '#forge:plates/iron', S: '#forge:rods/wooden', F: '#forge:files', H: '#forge:hammers' },
    ['#forge:files', '#forge:hammers']
  )
  gtTools += _replaceGtIronRecipe(
    event,
    'gtceu:iron_mortar',
    'ttech:gt_iron_mortar',
    [' I ', 'SIS', 'SSS'],
    { I: '#forge:ingots/iron', S: '#forge:stone' },
    []
  )
  gtTools += _replaceGtIronRecipe(
    event,
    'gtceu:iron_wrench',
    'ttech:gt_iron_wrench',
    ['IHI', 'III', ' I '],
    { I: '#forge:plates/iron', H: '#forge:hammers' },
    ['#forge:hammers']
  )
  gtTools += _replaceGtIronRecipe(
    event,
    'gtceu:iron_screw',
    'ttech:gt_iron_screw',
    ['FB', 'B '],
    { F: '#forge:files', B: '#forge:bolts/iron' },
    ['#forge:files']
  )
  gtTools += _replaceGtIronRecipe(
    event,
    'gtceu:iron_ring',
    'ttech:gt_iron_ring',
    ['H ', ' R'],
    { H: '#forge:hammers', R: '#forge:rods/iron' },
    ['#forge:hammers']
  )
  gtTools += _replaceGtIronRecipe(
    event,
    'gtceu:iron_wire_cutter',
    'ttech:gt_iron_wire_cutter',
    ['PFP', 'HPS', 'R R'],
    { P: '#forge:plates/iron', R: '#forge:rods/wooden', F: '#forge:files', H: '#forge:hammers', S: 'gtceu:iron_screw' },
    ['#forge:files', '#forge:hammers']
  )
  gtTools += _replaceGtIronRecipe(
    event,
    'gtceu:iron_screwdriver',
    'ttech:gt_iron_screwdriver',
    [' FH', ' R ', 'S  '],
    { F: '#forge:files', H: '#forge:hammers', R: '#forge:rods/iron', S: '#forge:rods/wooden' },
    ['#forge:files', '#forge:hammers']
  )
  gtTools += _replaceGtIronRecipe(
    event,
    'gtceu:iron_crowbar',
    'ttech:gt_iron_crowbar',
    [' HR', ' R ', 'RF '],
    { H: '#forge:hammers', R: '#forge:rods/iron', F: '#forge:files' },
    ['#forge:hammers', '#forge:files']
  )

  console.info('[unification] Erased ' + erased.length + ' duplicate items, unified ' + unifiedCount + ' early material outputs, registered ' + gtTools + ' ttech GTCEu early tool/part recipes')
})
