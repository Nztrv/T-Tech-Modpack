// Shared registry of permanently erased duplicate / retired unification items.
// Used by startup creative tab pruning, tag stripping, recipe removal,
// AStages `disabled_items`, JEI hiding, and EMI hidden stacks.
//
// Rhino 2001.2.3 safe: use `var` inside loops.

global.erasedUnificationItems = [
  // Non-pickaxe YTech Tin tools (4) — ytech:tin_pickaxe is kept as Copper-equivalent
  'ytech:tin_axe',
  'ytech:tin_shovel',
  'ytech:tin_hoe',
  'ytech:tin_sword',

  // All YTech Lead tools (5)
  'ytech:lead_pickaxe',
  'ytech:lead_axe',
  'ytech:lead_shovel',
  'ytech:lead_hoe',
  'ytech:lead_sword',

  // Farmer's Delight duplicate knives (5)
  'farmersdelight:flint_knife',
  'farmersdelight:iron_knife',
  'farmersdelight:golden_knife',
  'farmersdelight:diamond_knife',
  'farmersdelight:netherite_knife',

  // YTech Iron / Gold utility tool duplicates (10) — handed off to GTCEu at T2+
  'ytech:iron_hammer',
  'ytech:golden_hammer',
  'ytech:iron_saw',
  'ytech:golden_saw',
  'ytech:iron_file',
  'ytech:golden_file',
  'ytech:iron_knife',
  'ytech:golden_knife',
  'ytech:iron_mortar_and_pestle',
  'ytech:golden_mortar_and_pestle',

  // Early duplicate items (2)
  'ytech:unlit_torch',
  'butchery:animal_fat'
]

function _pruneCreativeTabSafe(tabId, items) {
  try {
    StartupEvents.modifyCreativeTab(tabId, function (event) {
      for (var i = 0; i < items.length; i++) {
        event.remove(items[i])
      }
    })
  } catch (err) {
    console.warn('[unification_erased_items] Could not modify creative tab ' + tabId + ': ' + err)
  }
}

var _erasedYtech = ['ytech:antler_pickaxe']
var _erasedFd = []
var _erasedButchery = []

for (var _ei = 0; _ei < global.erasedUnificationItems.length; _ei++) {
  var _eid = global.erasedUnificationItems[_ei]
  if (_eid.indexOf('ytech:') === 0) {
    _erasedYtech.push(_eid)
  } else if (_eid.indexOf('farmersdelight:') === 0) {
    _erasedFd.push(_eid)
  } else if (_eid.indexOf('butchery:') === 0) {
    _erasedButchery.push(_eid)
  }
}

// Layer 2: Complete creative-tab erasure (including minecraft:wooden_sword & ytech:antler_pickaxe)
_pruneCreativeTabSafe('minecraft:combat', ['minecraft:wooden_sword'])
_pruneCreativeTabSafe('ytech:ytech', _erasedYtech)
_pruneCreativeTabSafe('ytech:tab', _erasedYtech)
_pruneCreativeTabSafe('ytech:ytech_tab', _erasedYtech)
_pruneCreativeTabSafe('farmersdelight:farmersdelight', _erasedFd)
_pruneCreativeTabSafe('butchery:butchery', _erasedButchery)
