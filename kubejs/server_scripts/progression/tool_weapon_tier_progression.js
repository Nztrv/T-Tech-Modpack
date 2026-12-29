// Data-driven Primitive Wooden Tools & Linear Material-Tier Progression
// (Vanilla/YTech Tools + Spartan Weaponry) on the `dev` branch.
//
// See docs/TOOL_WEAPON_PROGRESSION.md for the Master Tier Roadmap and
// instructions for activating newly implemented metal tiers.

// ======================================================================
// CONFIGURATION
// ======================================================================
const GRASS_TWINE = 'ytech:grass_twine'
const RETIRED_PICKAXE = 'ytech:antler_pickaxe'
const REMOVE_WOODEN_SWORD = true // Stone Sword starts the sword line (matches Spartan Weaponry)

// Standard Tool Chain: wooden (base) -> stone -> copper -> bronze -> iron -> golden -> diamond -> netherite
const ACTIVE_TOOL_TIERS = [
  { name: 'wooden',    ns: 'minecraft', material: '#minecraft:logs' },
  { name: 'stone',     ns: 'minecraft', material: '#minecraft:stone_tool_materials' },
  { name: 'copper',    ns: 'ytech',     material: '#forge:ingots/copper' },
  { name: 'bronze',    ns: 'ytech',     material: '#forge:ingots/bronze' },
  { name: 'iron',      ns: 'minecraft', material: '#forge:ingots/iron' },
  { name: 'golden',    ns: 'minecraft', material: '#forge:ingots/gold' },
  { name: 'diamond',   ns: 'minecraft', material: '#forge:gems/diamond' },
  { name: 'netherite', ns: 'minecraft', material: '#forge:ingots/netherite', smithing: true }
]

// Spartan Weaponry Chains (wooden variants are removed & hidden)
// Activated for all metals currently provided by YTech / GTCEu / Occultism.
const ACTIVE_SPARTAN_MELEE_TIERS = [
  { name: 'stone',     material: '#minecraft:stone_tool_materials' },
  { name: 'copper',    material: '#forge:ingots/copper' },
  { name: 'tin',       material: '#forge:ingots/tin' },
  { name: 'bronze',    material: '#forge:ingots/bronze' },
  { name: 'iron',      material: '#forge:ingots/iron' },
  { name: 'lead',      material: '#forge:ingots/lead' },
  { name: 'silver',    material: '#forge:ingots/silver' },
  { name: 'golden',    material: '#forge:ingots/gold' },
  { name: 'nickel',    material: '#forge:ingots/nickel' },
  { name: 'invar',     material: '#forge:ingots/invar' },
  { name: 'electrum',  material: '#forge:ingots/electrum' },
  { name: 'steel',     material: '#forge:ingots/steel' },
  { name: 'aluminum',  material: '#forge:ingots/aluminium' },
  { name: 'diamond',   material: '#forge:gems/diamond' },
  { name: 'platinum',  material: '#forge:ingots/platinum' },
  { name: 'netherite', material: '#forge:ingots/netherite', smithing: true }
]

const ACTIVE_SPARTAN_RANGED_TIERS = [
  { name: 'leather',   material: '#forge:leather' },
  { name: 'copper',    material: '#forge:ingots/copper' },
  { name: 'tin',       material: '#forge:ingots/tin' },
  { name: 'bronze',    material: '#forge:ingots/bronze' },
  { name: 'iron',      material: '#forge:ingots/iron' },
  { name: 'lead',      material: '#forge:ingots/lead' },
  { name: 'silver',    material: '#forge:ingots/silver' },
  { name: 'golden',    material: '#forge:ingots/gold' },
  { name: 'nickel',    material: '#forge:ingots/nickel' },
  { name: 'invar',     material: '#forge:ingots/invar' },
  { name: 'electrum',  material: '#forge:ingots/electrum' },
  { name: 'steel',     material: '#forge:ingots/steel' },
  { name: 'aluminum',  material: '#forge:ingots/aluminium' },
  { name: 'diamond',   material: '#forge:gems/diamond' },
  { name: 'platinum',  material: '#forge:ingots/platinum' },
  { name: 'netherite', material: '#forge:ingots/netherite', smithing: true }
]

// Future tiers checked automatically on server load for #forge:ingots/<mat>
// (GTCEu uses cupronickel rather than #forge:ingots/constantan.)
const PLANNED_UNIMPLEMENTED_TIERS = [
  'constantan'
]

// Upgrade patterns for standard tools (M = curr material, P = prev tool, S = stick)
const TOOL_UPGRADE_PATTERNS = {
  pickaxe: ['MMM', ' P ', ' S '], // Full vanilla materials, middle stick replaced by P
  axe:     ['MM ', 'MP ', ' S '], // Full vanilla materials, middle stick replaced by P
  hoe:     ['MM ', ' P ', ' S '], // Full vanilla materials, middle stick replaced by P
  sword:   [' M ', ' P ', ' S '], // Kept as-is (1 material + P + 1 stick)
  shovel:  [' M ', ' P ', ' S ']  // Full vanilla materials, middle stick replaced by P
}

// Upgrade patterns for Spartan Weaponry (verified from SpartanWeaponry 3.2.1 JAR).
// Standard native recipe + prev weapon (U) in an empty slot, except stick/multi-pole
// weapons (battleaxe, flanged_mace, longbow, pike) which replace 1 stick/pole with U.
const SPARTAN_MELEE_PATTERNS = {
  // Multi-material (standard native recipe + U in empty slot, or stick replaced by U)
  battle_hammer:   { pattern: ['###', '###', 'U| '], keys: { '|': 'spartanweaponry:handle' } },
  battleaxe:       { pattern: ['###', '#U#', ' | '], keys: { '|': 'spartanweaponry:handle' } },
  flanged_mace:    { pattern: [' ##', ' U#', '|  '], keys: { '|': 'spartanweaponry:handle' } },
  glaive:          { pattern: ['U#', ' #', ' /'],    keys: { '/': 'spartanweaponry:pole' } },
  greatsword:      { pattern: ['U# ', '###', '#|#'], keys: { '|': 'spartanweaponry:handle' } },
  halberd:         { pattern: ['U#', '##', '#/'],    keys: { '/': 'spartanweaponry:pole' } },
  katana:          { pattern: ['  #', ' # ', '|U '], keys: { '|': 'spartanweaponry:handle' } },
  lance:           { pattern: ['  #', '#/U', '|# '], keys: { '/': 'spartanweaponry:pole', '|': 'spartanweaponry:handle' } },
  longsword:       { pattern: [' # ', 'U# ', '#|#'], keys: { '|': 'spartanweaponry:handle' } },
  parrying_dagger: { pattern: ['U#', '#|'],          keys: { '|': 'spartanweaponry:handle' } },
  quarterstaff:    { pattern: ['  #', 'U/ ', '#  '], keys: { '/': 'spartanweaponry:pole' } },
  rapier:          { pattern: ['  #', '##U', '|# '], keys: { '|': 'spartanweaponry:handle' } },
  saber:           { pattern: ['U#', ' #', '#|'],    keys: { '|': 'spartanweaponry:handle' } },
  scythe:          { pattern: ['## ', ' U#', ' / '], keys: { '/': 'spartanweaponry:pole' } },
  tomahawk:        { pattern: ['|#', 'U#'],          keys: { '|': 'spartanweaponry:handle' } },
  warhammer:       { pattern: ['U#', '##', ' |'],    keys: { '|': 'spartanweaponry:handle' } },
  // Single-material (full native material + U in empty/replaced-pole slot)
  boomerang:       { pattern: ['#WW', 'WU ', 'W  '], keys: { 'W': '#minecraft:planks' } },
  dagger:          { pattern: ['#', 'U', '|'],       keys: { '|': '#spartanweaponry:handles' } },
  javelin:         { pattern: ['/U#'],               keys: { '/': 'spartanweaponry:pole' } },
  pike:            { pattern: ['#', 'U', '/'],       keys: { '/': 'spartanweaponry:pole' } },
  spear:           { pattern: ['#', 'U', '/'],       keys: { '/': '#spartanweaponry:poles' } },
  throwing_knife:  { pattern: ['|U#'],               keys: { '|': '#spartanweaponry:handles' } }
}

const SPARTAN_RANGED_PATTERNS = {
  longbow:        { pattern: ['|U#', '/ ~', '#~~'], keys: { '/': '#forge:rods/wooden', '|': 'spartanweaponry:handle', '~': '#forge:string' } },
  heavy_crossbow: { pattern: ['#D#', 'PHP', 'U| '], keys: { 'D': 'minecraft:bow', 'H': 'minecraft:tripwire_hook', 'P': '#minecraft:planks', '|': 'spartanweaponry:handle' } }
}

// Ignore input durability (output is always fresh/full durability), while preserving
// enchantments, Spartan Weaponry oil/potion coatings, custom name, and other NBT.
function attachUpgradeDataCarryover(recipe, prevItemId) {
  return recipe.modifyResult(function (grid, result) {
    var prevStack = grid.find(prevItemId)
    if (prevStack && !prevStack.isEmpty() && prevStack.hasNBT()) {
      var nbt = prevStack.nbt.copy()
      nbt.remove('Damage')
      nbt.remove('AmmoUsed')
      nbt.remove('Original')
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
  let toolUpdates = 0
  let spartanUpdates = 0
  let missingCount = 0

  // --- Phase 1: Retire Antler Pickaxe & reinstate Vanilla Wooden Tools ---
  event.remove({ output: RETIRED_PICKAXE })
  if (REMOVE_WOODEN_SWORD) {
    event.remove({ output: 'minecraft:wooden_sword' })
  }

  const woodenTools = ['minecraft:wooden_pickaxe', 'minecraft:wooden_hoe', 'minecraft:wooden_axe', 'minecraft:wooden_shovel']
  for (var w = 0; w < woodenTools.length; w++) {
    event.remove({ output: woodenTools[w] })
  }

  const woodKeys = {
    L: '#minecraft:logs',
    T: GRASS_TWINE,
    S: '#forge:rods/wooden'
  }
  event.shaped('minecraft:wooden_pickaxe', ['LLL', 'TST', ' S '], woodKeys).id('ttech:wooden_pickaxe')
  event.shaped('minecraft:wooden_hoe',     ['LL ', 'TS ', 'TS '], woodKeys).id('ttech:wooden_hoe')
  event.shaped('minecraft:wooden_axe',     ['LLT', 'LST', ' S '], woodKeys).id('ttech:wooden_axe')
  event.shaped('minecraft:wooden_shovel',  ['TLT', ' S ', ' S '], woodKeys).id('ttech:wooden_shovel')

  // Rhino 2001.2.3 redeclares block-scoped variables on repeated loop iterations.
  // --- Phase 2: Remove ALL Wooden Spartan Weaponry weapons ---
  for (var i = 0; i < global.removedSpartanWeapons.length; i++) {
    var id = global.removedSpartanWeapons[i]
    event.remove({ output: id })
    event.remove({ input: id })
  }

  // --- Phase 3a: Linear Vanilla/YTech Tool Progression ---
  const toolTypes = Object.keys(TOOL_UPGRADE_PATTERNS)
  for (var t = 0; t < toolTypes.length; t++) {
    var toolType = toolTypes[t]
    var pattern = TOOL_UPGRADE_PATTERNS[toolType]

    for (var i = 1; i < ACTIVE_TOOL_TIERS.length; i++) {
      var prev = ACTIVE_TOOL_TIERS[i - 1]
      var curr = ACTIVE_TOOL_TIERS[i]

      if (toolType === 'sword' && prev.name === 'wooden' && REMOVE_WOODEN_SWORD) continue
      if (curr.smithing) continue // Keep native smithing_transform for Netherite

      var prevId = prev.ns + ':' + prev.name + '_' + toolType
      var currId = curr.ns + ':' + curr.name + '_' + toolType

      if (!Item.exists(prevId) || !Item.exists(currId)) {
        console.warn('[progression] Missing tool item(s): ' + prevId + ' -> ' + currId)
        missingCount++
        continue
      }

      var prevIngredient = (currId === 'ytech:bronze_pickaxe') ? '#ttech:bronze_pickaxe_bases' : prevId

      event.remove({ id: currId })
      event.remove({ output: currId })
      attachUpgradeDataCarryover(
        event.shaped(currId, pattern, {
          M: curr.material,
          P: prevIngredient,
          S: '#forge:rods/wooden'
        }),
        prevIngredient
      ).id('ttech:tool_upgrade_' + curr.name + '_' + toolType)
      toolUpdates++
    }
  }

  // Parallel early-game branch: Stone Pickaxe -> Tin Pickaxe (Copper-equivalent tier)
  if (Item.exists('minecraft:stone_pickaxe') && Item.exists('ytech:tin_pickaxe')) {
    event.remove({ id: 'ytech:tin_pickaxe' })
    event.remove({ output: 'ytech:tin_pickaxe' })
    attachUpgradeDataCarryover(
      event.shaped('ytech:tin_pickaxe', TOOL_UPGRADE_PATTERNS.pickaxe, {
        M: '#forge:ingots/tin',
        P: 'minecraft:stone_pickaxe',
        S: '#forge:rods/wooden'
      }),
      'minecraft:stone_pickaxe'
    ).id('ttech:tool_upgrade_tin_pickaxe')
    toolUpdates++
  } else {
    console.warn('[progression] Missing tool item(s): minecraft:stone_pickaxe -> ytech:tin_pickaxe')
    missingCount++
  }

  // --- Phase 3b: Linear Spartan Weaponry Progression ---
  function applySpartanChain(tiers, patternMap, label) {
    var weaponTypes = Object.keys(patternMap)
    for (var w = 0; w < weaponTypes.length; w++) {
      var weaponType = weaponTypes[w]
      var spec = patternMap[weaponType]

      for (var i = 1; i < tiers.length; i++) {
        var prev = tiers[i - 1]
        var curr = tiers[i]
        if (curr.smithing) continue // Keep native smithing_transform for Netherite

        var prevId = 'spartanweaponry:' + prev.name + '_' + weaponType
        var currId = 'spartanweaponry:' + curr.name + '_' + weaponType

        if (!Item.exists(prevId) || !Item.exists(currId)) {
          console.warn('[progression] Missing Spartan ' + label + ' item(s): ' + prevId + ' -> ' + currId)
          missingCount++
          continue
        }

        // Remove only crafting_shaped so nugget smelting/blasting recycling remains intact.
        event.remove({ type: 'minecraft:crafting_shaped', output: currId })

        var keys = { '#': curr.material, 'U': prevId }
        var extraKeys = Object.keys(spec.keys)
        for (var k = 0; k < extraKeys.length; k++) {
          var sym = extraKeys[k]
          keys[sym] = spec.keys[sym]
        }

        attachUpgradeDataCarryover(
          event.shaped(currId, spec.pattern, keys),
          prevId
        ).id('ttech:sw_upgrade_' + curr.name + '_' + weaponType)
        spartanUpdates++
      }
    }
  }

  applySpartanChain(ACTIVE_SPARTAN_MELEE_TIERS, SPARTAN_MELEE_PATTERNS, 'melee')
  applySpartanChain(ACTIVE_SPARTAN_RANGED_TIERS, SPARTAN_RANGED_PATTERNS, 'ranged')

  // Update all 24 Netherite Spartan Weaponry smithing_transform recipes to upgrade from platinum
  var spartanAllWeapons = Object.keys(SPARTAN_MELEE_PATTERNS).concat(Object.keys(SPARTAN_RANGED_PATTERNS))
  var smithUpdates = 0
  for (var sw = 0; sw < spartanAllWeapons.length; sw++) {
    var wType = spartanAllWeapons[sw]
    var baseId = 'spartanweaponry:platinum_' + wType
    var outId = 'spartanweaponry:netherite_' + wType
    if (!Item.exists(baseId) || !Item.exists(outId)) {
      console.warn('[progression] Missing Spartan smithing item(s): ' + baseId + ' -> ' + outId)
      missingCount++
      continue
    }
    event.remove({ type: 'minecraft:smithing_transform', output: outId })
    event.smithing(outId, 'minecraft:netherite_upgrade_smithing_template', baseId, 'minecraft:netherite_ingot')
      .id('ttech:sw_smithing_netherite_' + wType)
    smithUpdates++
  }

  console.info('[progression] Updated ' + toolUpdates + ' tool recipes, ' + spartanUpdates + ' Spartan Weaponry recipes, and ' + smithUpdates + ' Netherite smithing upgrades (' + missingCount + ' missing)')
})

// ======================================================================
// PHASE 4: AUTOMATIC FUTURE-MATERIAL REMINDER
// ======================================================================
ServerEvents.loaded(() => {
  try {
    for (var i = 0; i < PLANNED_UNIMPLEMENTED_TIERS.length; i++) {
      var mat = PLANNED_UNIMPLEMENTED_TIERS[i]
      var matchingIds = Ingredient.of('#forge:ingots/' + mat).itemIds
      if (matchingIds && matchingIds.length > 0) {
        console.warn(
          '[PROGRESSION REMINDER] Material "' + mat + '" is now present in the pack! ' +
          'Activate it in kubejs/server_scripts/progression/tool_weapon_tier_progression.js ' +
          'in its proper tier order (see docs/TOOL_WEAPON_PROGRESSION.md).'
        )
      }
    }
  } catch (err) {
    console.warn('[PROGRESSION REMINDER] Failed to check future material tags: ' + err)
  }
})

// Remove retired weapons/tools from existing saves and from items transferred into player inventories.
function isRetiredInventoryItem(itemId) {
  return (
    itemId === RETIRED_PICKAXE ||
    itemId === 'minecraft:wooden_sword' ||
    global.removedSpartanWeapons.indexOf(itemId) !== -1
  )
}

function removeRetiredWeapons(player) {
  const inventory = player.inventory
  for (var slot = 0; slot < inventory.slots; slot++) {
    var stack = inventory.getStackInSlot(slot)
    if (isRetiredInventoryItem(stack.id)) {
      inventory.extractItem(slot, stack.count, false)
    }
  }
}

PlayerEvents.loggedIn(event => removeRetiredWeapons(event.player))
PlayerEvents.inventoryChanged(event => {
  if (isRetiredInventoryItem(event.item.id)) {
    removeRetiredWeapons(event.player)
  }
})
