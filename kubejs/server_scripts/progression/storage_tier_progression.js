// Linear Storage & Backpack Tier Progression (Sophisticated Storage + Sophisticated Backpacks)
//
// - Replaces `minecraft:lever` (WIP Age) in Stone Age Basic storage recipes and
//   `basic_tier_upgrade` with `#forge:ingots/copper`.
// - Replaces `minecraft:lever` (WIP Age) in `basic_to_copper_tier_upgrade` and
//   `copper_to_iron_tier_upgrade` with `sophisticatedstorage:basic_tier_upgrade`
//   (avoids colliding with copper_block/compass and keeps Iron tier craftable in iron_age).
// - Enforces strictly linear progression: Basic -> Copper -> Iron -> Gold -> Diamond -> Netherite.
//   Removes all 10 skip-tier upgrade items and all skip-tier container/backpack recipes
//   while preserving custom NBT-transferring upgrade serializers.
// - Disables crafting for ALL functional upgrades (including `upgrade_base`, stack upgrades/
//   downgrades, chipped upgrades, cross-mod conversions), tanks, storage network blocks
//   (controller, links, I/O, connectors), and utility tools (storage_tool, packing tapes,
//   paintbrush, decoration_table). Those items stay in `wip_age` so they remain visible in
//   JEI during `wip_age` for future balancing.

const _StorageReg = Java.loadClass('net.minecraftforge.registries.ForgeRegistries')

const CRAFTABLE_SOPHISTICATED_STORAGE_ITEMS = {
  chest: true,
  copper_chest: true,
  iron_chest: true,
  gold_chest: true,
  diamond_chest: true,
  netherite_chest: true,
  barrel: true,
  copper_barrel: true,
  iron_barrel: true,
  gold_barrel: true,
  diamond_barrel: true,
  netherite_barrel: true,
  limited_barrel_1: true,
  limited_barrel_2: true,
  limited_barrel_3: true,
  limited_barrel_4: true,
  limited_copper_barrel_1: true,
  limited_copper_barrel_2: true,
  limited_copper_barrel_3: true,
  limited_copper_barrel_4: true,
  limited_iron_barrel_1: true,
  limited_iron_barrel_2: true,
  limited_iron_barrel_3: true,
  limited_iron_barrel_4: true,
  limited_gold_barrel_1: true,
  limited_gold_barrel_2: true,
  limited_gold_barrel_3: true,
  limited_gold_barrel_4: true,
  limited_diamond_barrel_1: true,
  limited_diamond_barrel_2: true,
  limited_diamond_barrel_3: true,
  limited_diamond_barrel_4: true,
  limited_netherite_barrel_1: true,
  limited_netherite_barrel_2: true,
  limited_netherite_barrel_3: true,
  limited_netherite_barrel_4: true,
  shulker_box: true,
  copper_shulker_box: true,
  iron_shulker_box: true,
  gold_shulker_box: true,
  diamond_shulker_box: true,
  netherite_shulker_box: true,
  basic_tier_upgrade: true,
  basic_to_copper_tier_upgrade: true,
  copper_to_iron_tier_upgrade: true,
  iron_to_gold_tier_upgrade: true,
  gold_to_diamond_tier_upgrade: true,
  diamond_to_netherite_tier_upgrade: true
}

const CRAFTABLE_SOPHISTICATED_BACKPACK_ITEMS = {
  backpack: true,
  copper_backpack: true,
  iron_backpack: true,
  gold_backpack: true,
  diamond_backpack: true,
  netherite_backpack: true
}

const BASIC_LEVER_REPLACE_OUTPUTS = [
  'sophisticatedstorage:chest',
  'sophisticatedstorage:barrel',
  'sophisticatedstorage:limited_barrel_1',
  'sophisticatedstorage:limited_barrel_2',
  'sophisticatedstorage:limited_barrel_3',
  'sophisticatedstorage:limited_barrel_4',
  'sophisticatedstorage:basic_tier_upgrade'
]

const SKIP_TIER_RECIPE_IDS = [
  'sophisticatedbackpacks:iron_backpack',
  'sophisticatedstorage:iron_chest',
  'sophisticatedstorage:double_iron_chest',
  'sophisticatedstorage:iron_barrel',
  'sophisticatedstorage:iron_shulker_box',
  'sophisticatedstorage:limited_iron_barrel_1',
  'sophisticatedstorage:limited_iron_barrel_2',
  'sophisticatedstorage:limited_iron_barrel_3',
  'sophisticatedstorage:limited_iron_barrel_4'
]

const GENERIC_WOOD_STORAGE_RECIPES = [
  {
    id: 'sophisticatedstorage:generic_chest',
    item: 'sophisticatedstorage:chest',
    woodType: 'oak',
    pattern: ['PPP', 'PCP', 'PPP'],
    hasSlabs: false
  },
  {
    id: 'sophisticatedstorage:generic_barrel',
    item: 'sophisticatedstorage:barrel',
    woodType: 'spruce',
    pattern: ['PSP', 'PCP', 'PSP'],
    hasSlabs: true
  },
  {
    id: 'sophisticatedstorage:generic_limited_barrel_1',
    item: 'sophisticatedstorage:limited_barrel_1',
    woodType: 'spruce',
    pattern: ['PSP', 'PCP', 'PPP'],
    hasSlabs: true
  },
  {
    id: 'sophisticatedstorage:generic_limited_barrel_2',
    item: 'sophisticatedstorage:limited_barrel_2',
    woodType: 'spruce',
    pattern: ['PPP', 'SCS', 'PPP'],
    hasSlabs: true
  },
  {
    id: 'sophisticatedstorage:generic_limited_barrel_3',
    item: 'sophisticatedstorage:limited_barrel_3',
    woodType: 'spruce',
    pattern: ['PSP', 'PCP', 'SPS'],
    hasSlabs: true
  },
  {
    id: 'sophisticatedstorage:generic_limited_barrel_4',
    item: 'sophisticatedstorage:limited_barrel_4',
    woodType: 'spruce',
    pattern: ['SPS', 'PCP', 'SPS'],
    hasSlabs: true
  }
]

function buildGenericWoodStorageJson(spec) {
  var key = {
    C: { tag: 'forge:ingots/copper' },
    P: { tag: 'minecraft:planks' }
  }
  if (spec.hasSlabs) {
    key.S = { tag: 'minecraft:wooden_slabs' }
  }
  return {
    type: 'sophisticatedstorage:generic_wood_storage',
    conditions: [
      {
        type: 'sophisticatedcore:item_enabled',
        itemRegistryName: spec.item
      }
    ],
    key: key,
    pattern: spec.pattern,
    result: {
      item: spec.item,
      nbt: '{woodType:"' + spec.woodType + '"}'
    }
  }
}

ServerEvents.recipes(event => {
  var disabledOutputCount = 0
  var skipRemovedCount = 0
  var leverReplacedCount = 0

  // 1. Remove all recipes producing or consuming permanently retired skip-tier upgrades
  if (global.removedSophisticatedSkipUpgrades) {
    for (var s = 0; s < global.removedSophisticatedSkipUpgrades.length; s++) {
      var skipItemId = global.removedSophisticatedSkipUpgrades[s]
      event.remove({ output: skipItemId })
      event.remove({ input: skipItemId })
      skipRemovedCount++
    }
  }

  // 2. Remove skip-tier container and backpack recipes (keep linear *_from_copper* recipes)
  for (var r = 0; r < SKIP_TIER_RECIPE_IDS.length; r++) {
    event.remove({ id: SKIP_TIER_RECIPE_IDS[r] })
    skipRemovedCount++
  }

  // 3. Remove recipes for ALL non-allowlisted Sophisticated Storage & Backpacks items
  //    (functional upgrades, upgrade_base, stack upgrades/downgrades, chipped upgrades,
  //    cross-mod conversions, tanks, controllers, links, I/O, connectors, utility tools).
  //    Dynamic recipes with no static output (storage_dye, backpack_dye, flat_top_barrel_toggle,
  //    barrel_material) are left intact.
  var keyIt = _StorageReg.ITEMS.getKeys().iterator()
  while (keyIt.hasNext()) {
    var key = keyIt.next()
    var ns = key.getNamespace()
    var path = key.getPath()
    var allowed = false
    if (ns === 'sophisticatedstorage') {
      allowed = !!CRAFTABLE_SOPHISTICATED_STORAGE_ITEMS[path]
    } else if (ns === 'sophisticatedbackpacks') {
      allowed = !!CRAFTABLE_SOPHISTICATED_BACKPACK_ITEMS[path]
    } else {
      continue
    }
    if (!allowed) {
      event.remove({ output: key.toString() })
      disabledOutputCount++
    }
  }

  // 4. Replace `minecraft:lever` with `#forge:ingots/copper` in Stone Age Basic storage
  //    containers (all wood variants + vanilla chest/barrel conversions) & `basic_tier_upgrade`.
  for (var b = 0; b < BASIC_LEVER_REPLACE_OUTPUTS.length; b++) {
    var basicOut = BASIC_LEVER_REPLACE_OUTPUTS[b]
    event.replaceInput({ type: 'minecraft:crafting_shaped', output: basicOut }, 'minecraft:lever', '#forge:ingots/copper')
    event.replaceInput({ type: 'minecraft:crafting_shapeless', output: basicOut }, 'minecraft:lever', '#forge:ingots/copper')
    leverReplacedCount++
  }

  // Preserve custom `sophisticatedstorage:generic_wood_storage` serializer verbatim
  for (var g = 0; g < GENERIC_WOOD_STORAGE_RECIPES.length; g++) {
    var spec = GENERIC_WOOD_STORAGE_RECIPES[g]
    event.remove({ id: spec.id })
    event.custom(buildGenericWoodStorageJson(spec)).id(spec.id)
    leverReplacedCount++
  }

  // 5. Fix `basic_to_copper_tier_upgrade` and `copper_to_iron_tier_upgrade`:
  //    replace `minecraft:lever` (WIP Age) with `sophisticatedstorage:basic_tier_upgrade`
  //    so Stone Age and Iron Age upgrades are craftable without colliding with
  //    `minecraft:copper_block` or `minecraft:compass`.
  event.remove({ id: 'sophisticatedstorage:basic_to_copper_tier_upgrade' })
  event.shaped('sophisticatedstorage:basic_to_copper_tier_upgrade', ['CCC', 'CTC', 'CCC'], {
    C: '#forge:ingots/copper',
    T: 'sophisticatedstorage:basic_tier_upgrade'
  }).id('sophisticatedstorage:basic_to_copper_tier_upgrade')

  event.remove({ id: 'sophisticatedstorage:copper_to_iron_tier_upgrade' })
  event.shaped('sophisticatedstorage:copper_to_iron_tier_upgrade', [' I ', 'ITI', ' I '], {
    I: '#forge:ingots/iron',
    T: 'sophisticatedstorage:basic_tier_upgrade'
  }).id('sophisticatedstorage:copper_to_iron_tier_upgrade')

  console.info(
    '[storage_progression] Removed recipes for ' + disabledOutputCount + ' disabled addon/utility items, ' +
    skipRemovedCount + ' skip-tier entries, and updated ' + leverReplacedCount + ' basic lever->copper entries + basic_to_copper & copper_to_iron tier upgrades'
  )
})
