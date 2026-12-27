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
  { name: 'leather',   ns: 'minecraft', material: '#forge:leather' },
  { name: 'copper',    ns: 'ytech',     material: '#forge:ingots/copper' },
  { name: 'bronze',    ns: 'ytech',     material: '#forge:ingots/bronze' },
  { name: 'iron',      ns: 'minecraft', material: '#forge:ingots/iron' },
  { name: 'golden',    ns: 'minecraft', material: '#forge:ingots/gold' },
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

// Upgrade patterns (M = curr material, P = prev tier matching armor piece)
const ARMOR_UPGRADE_PATTERNS = {
  helmet:     ['MPM', 'M M'],
  chestplate: ['M M', 'MPM', 'MMM'],
  leggings:   ['MPM', 'M M', 'M M'],
  boots:      ['M M', 'MPM']
}

// Ignore input durability (output is always fresh/full durability), while preserving
// enchantments, custom name, armor trims, and other non-durability NBT.
// Defined outside loops to avoid Rhino 2001.2.3 var closure bugs.
function attachArmorUpgradeDataCarryover(recipe, prevItemId) {
  return recipe.modifyResult(function (grid, result) {
    var prevStack = grid.find(prevItemId)
    if (prevStack && !prevStack.isEmpty() && prevStack.hasNBT()) {
      var nbt = prevStack.nbt.copy()
      nbt.remove('Damage')
      if (!nbt.isEmpty()) {
        return result.withNBT(nbt)
      }
    }
    return result
  })
}

// ======================================================================
// RECIPE REWRITES
// ======================================================================
ServerEvents.recipes(event => {
  var armorUpdates = 0
  var missingCount = 0
  var slots = Object.keys(ARMOR_UPGRADE_PATTERNS)

  // Rhino 2001.2.3 redeclares block-scoped variables on repeated loop iterations.
  for (var s = 0; s < slots.length; s++) {
    var slot = slots[s]
    var pattern = ARMOR_UPGRADE_PATTERNS[slot]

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
