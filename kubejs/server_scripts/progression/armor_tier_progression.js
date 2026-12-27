// Data-driven Linear Material-Tier Armor Progression (1.20.1 Forge / KubeJS)
//
// Follows the same material tier order and Rhino 2001.2.3 conventions as
// kubejs/server_scripts/progression/tool_weapon_tier_progression.js.
// See docs/TOOL_WEAPON_PROGRESSION.md for active vs. planned armor tiers.

// ======================================================================
// CONFIGURATION
// ======================================================================
// Active craftable armor sets in ascending tier order.
// Excluded intentionally: minecraft:chainmail_* (uncraftable), minecraft:turtle_helmet,
// and minecraft:elytra. YTech does not register tin or lead armor sets.
const ACTIVE_ARMOR_TIERS = [
  { name: 'leather',   ns: 'minecraft', material: 'minecraft:leather' },
  { name: 'copper',    ns: 'ytech',     material: 'ytech:copper_plate' },
  { name: 'bronze',    ns: 'ytech',     material: 'ytech:bronze_plate' },
  { name: 'iron',      ns: 'minecraft', material: 'ytech:iron_plate' },
  { name: 'golden',    ns: 'minecraft', material: 'ytech:golden_plate' },
  { name: 'diamond',   ns: 'minecraft', material: '#forge:gems/diamond' },
  { name: 'netherite', ns: 'minecraft', material: '#forge:ingots/netherite', smithing: true }
]

// Future tiers checked automatically on server load for #forge:ingots/<mat>
const PLANNED_UNIMPLEMENTED_ARMOR_TIERS = [
  'silver',
  'nickel',
  'constantan',
  'invar',
  'electrum',
  'steel',
  'platinum',
  'aluminum'
]

// P fills an empty slot in the vanilla layout. Leather leaves that slot empty.
const ARMOR_UPGRADE_PATTERNS = {
  helmet:     ['MMM', 'MPM'],
  chestplate: ['MPM', 'MMM', 'MMM'],
  leggings:   ['MMM', 'MPM', 'M M'],
  boots:      ['M M', 'MPM']
}

// Ignore input durability (output is always fresh/full durability), while preserving
// enchantments, custom name, armor trims, and other non-durability NBT.
// Defined outside loops to avoid Rhino 2001.2.3 var closure bugs.
function attachArmorUpgradeDataCarryover(recipe, prevItemId) {
  return recipe.modifyResult(function (grid, result) {
    var prevStack = grid.find(prevItemId)
    if (!prevStack || !prevStack.hasTag()) return result

    var nbt = prevStack.getTag().copy()
    nbt.remove('Damage')
    return nbt.isEmpty() ? result : result.withNBT(nbt)
  })
}

// ======================================================================
// RECIPE REWRITES
// ======================================================================
ServerEvents.recipes(event => {
  // Remove only grid recipes, keeping YTech's separate *_from_hammering recipes.
  for (var metal of ['copper', 'bronze', 'iron', 'golden', 'tin', 'lead']) {
    event.remove({ id: 'ytech:' + metal + '_plate' })
  }
  event.remove({ id: 'ytech:wooden_plate_using_axe' })
  event.remove({ id: 'ytech:wooden_plate_using_saw' })

  // The brick mold needs wooden plates, which have no hammering recipe.
  event.custom({
    type: 'ytech:chopping',
    ingredient: { tag: 'minecraft:wooden_slabs' },
    tool: { tag: 'minecraft:axes' },
    hitCount: 1,
    result: { item: 'ytech:wooden_plate' }
  }).id('ttech:wooden_plate_from_chopping')

  var armorUpdates = 0
  var missingCount = 0
  var slots = Object.keys(ARMOR_UPGRADE_PATTERNS)

  // Rhino 2001.2.3 redeclares block-scoped variables on repeated loop iterations.
  for (var s = 0; s < slots.length; s++) {
    var slot = slots[s]
    var pattern = ARMOR_UPGRADE_PATTERNS[slot]

    var base = ACTIVE_ARMOR_TIERS[0]
    var baseId = base.ns + ':' + base.name + '_' + slot
    event.remove({ output: baseId })
    event.shaped(baseId, pattern.map(row => row.replace('P', ' ')), {
      M: base.material
    }).id('ttech:' + base.name + '_' + slot)

    for (var i = 1; i < ACTIVE_ARMOR_TIERS.length; i++) {
      var prev = ACTIVE_ARMOR_TIERS[i - 1]
      var curr = ACTIVE_ARMOR_TIERS[i]

      if (curr.smithing) continue // Keep native smithing_transform for Netherite

      var prevId = prev.ns + ':' + prev.name + '_' + slot
      var currId = curr.ns + ':' + curr.name + '_' + slot

      if (!Item.exists(prevId) || !Item.exists(currId)) {
        console.warn('[progression] Missing armor item(s): ' + prevId + ' -> ' + currId)
        missingCount++
        continue
      }

      event.remove({ id: currId })
      event.remove({ output: currId })
      attachArmorUpgradeDataCarryover(
        event.shaped(currId, pattern, {
          M: curr.material,
          P: prevId
        }),
        prevId
      ).id('ttech:armor_upgrade_' + curr.name + '_' + slot)
      armorUpdates++
    }
  }

  console.info('[progression] Updated ' + armorUpdates + ' armor recipes (' + missingCount + ' missing)')
})

// ======================================================================
// AUTOMATIC FUTURE-MATERIAL REMINDER
// ======================================================================
ServerEvents.loaded(() => {
  try {
    for (var i = 0; i < PLANNED_UNIMPLEMENTED_ARMOR_TIERS.length; i++) {
      var mat = PLANNED_UNIMPLEMENTED_ARMOR_TIERS[i]
      var matchingIds = Ingredient.of('#forge:ingots/' + mat).itemIds
      if (matchingIds && matchingIds.length > 0) {
        console.warn(
          '[PROGRESSION REMINDER] Armor material "' + mat + '" is now present in the pack! ' +
          'Activate it in kubejs/server_scripts/progression/armor_tier_progression.js ' +
          'in its proper tier order (see docs/TOOL_WEAPON_PROGRESSION.md).'
        )
      }
    }
  } catch (err) {
    console.warn('[PROGRESSION REMINDER] Failed to check future armor material tags: ' + err)
  }
})
