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
const ACTIVE_SPARTAN_MELEE_TIERS = [
  { name: 'stone',     material: '#minecraft:stone_tool_materials' },
  { name: 'copper',    material: '#forge:ingots/copper' },
  { name: 'bronze',    material: '#forge:ingots/bronze' },
  { name: 'iron',      material: '#forge:ingots/iron' },
  { name: 'golden',    material: '#forge:ingots/gold' },
  { name: 'diamond',   material: '#forge:gems/diamond' },
  { name: 'netherite', material: '#forge:ingots/netherite', smithing: true }
]

const ACTIVE_SPARTAN_RANGED_TIERS = [
  { name: 'leather',   material: '#forge:leather' },
  { name: 'copper',    material: '#forge:ingots/copper' },
  { name: 'bronze',    material: '#forge:ingots/bronze' },
  { name: 'iron',      material: '#forge:ingots/iron' },
  { name: 'golden',    material: '#forge:ingots/gold' },
  { name: 'diamond',   material: '#forge:gems/diamond' },
  { name: 'netherite', material: '#forge:ingots/netherite', smithing: true }
]

// Future tiers checked automatically on server load for #forge:ingots/<mat>
// (Note: tin and lead exist in YTech tags and are intentionally deferred to late_ages.)
const PLANNED_UNIMPLEMENTED_TIERS = [
  'silver',
  'nickel',
  'constantan',
  'invar',
  'electrum',
  'steel',
  'platinum',
  'aluminum'
]

// Upgrade patterns for standard tools (M = curr material, P = prev tool, S = stick)
const TOOL_UPGRADE_PATTERNS = {
  pickaxe: ['MPM', ' S ', ' S '], // Rule A: top-center replaced
  axe:     ['PM ', 'MS ', ' S '], // Rule A: top-left replaced
  hoe:     ['PM ', ' S ', ' S '], // Rule A: top-left replaced
  sword:   [' M ', ' P ', ' S '], // Rule A: middle material replaced (keeps top M)
  shovel:  [' M ', ' P ', ' S ']  // Rule B: 1-material keeps M, puts P in middle
}

// Upgrade patterns for Spartan Weaponry (verified from SpartanWeaponry 3.2.1 JAR).
// Every pattern preserves >= 1 curr material (#) AND 1 prev weapon (U).
const SPARTAN_MELEE_PATTERNS = {
  // Multi-material (Rule A)
  battle_hammer:   { pattern: ['#U#', '###', ' | '], keys: { '|': 'spartanweaponry:handle' } },
  battleaxe:       { pattern: ['#U#', '#/#', ' | '], keys: { '/': '#forge:rods/wooden', '|': 'spartanweaponry:handle' } },
  flanged_mace:    { pattern: [' U#', ' /#', '|  '], keys: { '/': '#forge:rods/wooden', '|': 'spartanweaponry:handle' } },
  glaive:          { pattern: [' U', ' #', ' /'],    keys: { '/': 'spartanweaponry:pole' } },
  greatsword:      { pattern: [' U ', '###', '#|#'], keys: { '|': 'spartanweaponry:handle' } },
  halberd:         { pattern: [' U', '##', '#/'],    keys: { '/': 'spartanweaponry:pole' } },
  katana:          { pattern: ['  U', ' # ', '|  '], keys: { '|': 'spartanweaponry:handle' } },
  lance:           { pattern: ['  U', '#/ ', '|# '], keys: { '/': 'spartanweaponry:pole', '|': 'spartanweaponry:handle' } },
  longsword:       { pattern: [' U ', ' # ', '#|#'], keys: { '|': 'spartanweaponry:handle' } },
  parrying_dagger: { pattern: [' U', '#|'],          keys: { '|': 'spartanweaponry:handle' } },
  quarterstaff:    { pattern: ['  U', ' / ', '#  '], keys: { '/': 'spartanweaponry:pole' } },
  rapier:          { pattern: ['  U', '## ', '|# '], keys: { '|': 'spartanweaponry:handle' } },
  saber:           { pattern: [' U', ' #', '#|'],    keys: { '|': 'spartanweaponry:handle' } },
  scythe:          { pattern: ['U# ', '  #', ' / '], keys: { '/': 'spartanweaponry:pole' } },
  tomahawk:        { pattern: ['|U', ' #'],          keys: { '|': 'spartanweaponry:handle' } },
  warhammer:       { pattern: [' U', '##', ' |'],    keys: { '|': 'spartanweaponry:handle' } },
  // Single-material (Rule B: never drop sole material slot)
  boomerang:       { pattern: ['#WW', 'WU ', 'W  '], keys: { 'W': '#minecraft:planks' } },
  dagger:          { pattern: ['#', 'U', '|'],       keys: { '|': '#spartanweaponry:handles' } },
  javelin:         { pattern: ['/U#'],               keys: { '/': 'spartanweaponry:pole' } },
  pike:            { pattern: ['#', 'U', '/'],       keys: { '/': 'spartanweaponry:pole' } },
  spear:           { pattern: ['#', 'U', '/'],       keys: { '/': '#spartanweaponry:poles' } },
  throwing_knife:  { pattern: ['|U#'],               keys: { '|': '#spartanweaponry:handles' } }
}

const SPARTAN_RANGED_PATTERNS = {
  longbow:        { pattern: ['|/U', '/ ~', '#~~'], keys: { '/': '#forge:rods/wooden', '|': 'spartanweaponry:handle', '~': '#forge:string' } },
  heavy_crossbow: { pattern: ['UD#', 'PHP', ' | '], keys: { 'D': 'minecraft:bow', 'H': 'minecraft:tripwire_hook', 'P': '#minecraft:planks', '|': 'spartanweaponry:handle' } }
}

const ALL_SPARTAN_WOODEN_WEAPONS = Object.keys(SPARTAN_MELEE_PATTERNS)
  .concat(Object.keys(SPARTAN_RANGED_PATTERNS))
  .concat(['club'])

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
  for (var i = 0; i < ALL_SPARTAN_WOODEN_WEAPONS.length; i++) {
    var id = 'spartanweaponry:wooden_' + ALL_SPARTAN_WOODEN_WEAPONS[i]
    event.remove({ output: id })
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

      event.remove({ output: currId })
      event.shaped(currId, pattern, {
        M: curr.material,
        P: prevId,
        S: '#forge:rods/wooden'
      }).id('ttech:tool_upgrade_' + curr.name + '_' + toolType)
      toolUpdates++
    }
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

        event.shaped(currId, spec.pattern, keys).id('ttech:sw_upgrade_' + curr.name + '_' + weaponType)
        spartanUpdates++
      }
    }
  }

  applySpartanChain(ACTIVE_SPARTAN_MELEE_TIERS, SPARTAN_MELEE_PATTERNS, 'melee')
  applySpartanChain(ACTIVE_SPARTAN_RANGED_TIERS, SPARTAN_RANGED_PATTERNS, 'ranged')

  console.info('[progression] Updated ' + toolUpdates + ' tool recipes and ' + spartanUpdates + ' Spartan Weaponry recipes (' + missingCount + ' missing)')
})

// ======================================================================
// PHASE 4: AUTOMATIC FUTURE-MATERIAL REMINDER
// ======================================================================
ServerEvents.loaded(() => {
  try {
    for (var i = 0; i < PLANNED_UNIMPLEMENTED_TIERS.length; i++) {
      var mat = PLANNED_UNIMPLEMENTED_TIERS[i]
      if (!Ingredient.of('#forge:ingots/' + mat).isEmpty()) {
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

// ======================================================================
// BLOCK WOODEN TOOL & SPARTAN WEAPONRY ANVIL RECIPES
// ======================================================================
// - Blocks ALL anvil recipes (repair, combining, enchanting) for wooden tools
//   (minecraft:wooden_*) and removed wooden Spartan weapons (spartanweaponry:wooden_*).
// - Blocks anvil repair/combining on all other spartanweaponry:* items while
//   still allowing Enchanted Books and simple renaming.
ForgeEvents.onEvent('net.minecraftforge.event.AnvilUpdateEvent', event => {
  try {
    const left = event.left
    const right = event.right
    if (!left || left.isEmpty() || !right || right.isEmpty()) return

    const leftId = left.id
    if (leftId.startsWith('minecraft:wooden_') || leftId.startsWith('spartanweaponry:wooden_')) {
      event.setCanceled(true)
      return
    }
    if (leftId.startsWith('spartanweaponry:') && right.id !== 'minecraft:enchanted_book') {
      event.setCanceled(true)
    }
  } catch (err) {
    console.error('[progression] AnvilUpdateEvent handler error: ' + err)
  }
})
