// Shared by the creative tab, recipes, AStages and JEI. Arrows are ammunition.
global.removedSpartanWeapons = [
  'spartanweaponry:wooden_club',
  'spartanweaponry:wooden_battle_hammer',
  'spartanweaponry:wooden_battleaxe',
  'spartanweaponry:wooden_boomerang',
  'spartanweaponry:wooden_dagger',
  'spartanweaponry:wooden_flanged_mace',
  'spartanweaponry:wooden_glaive',
  'spartanweaponry:wooden_greatsword',
  'spartanweaponry:wooden_halberd',
  'spartanweaponry:wooden_heavy_crossbow',
  'spartanweaponry:wooden_javelin',
  'spartanweaponry:wooden_katana',
  'spartanweaponry:wooden_lance',
  'spartanweaponry:wooden_longbow',
  'spartanweaponry:wooden_longsword',
  'spartanweaponry:wooden_parrying_dagger',
  'spartanweaponry:wooden_pike',
  'spartanweaponry:wooden_quarterstaff',
  'spartanweaponry:wooden_rapier',
  'spartanweaponry:wooden_saber',
  'spartanweaponry:wooden_scythe',
  'spartanweaponry:wooden_spear',
  'spartanweaponry:wooden_throwing_knife',
  'spartanweaponry:wooden_tomahawk',
  'spartanweaponry:wooden_warhammer'
]

StartupEvents.modifyCreativeTab('spartanweaponry:basic', event => {
  for (var i = 0; i < global.removedSpartanWeapons.length; i++) {
    event.remove(global.removedSpartanWeapons[i])
  }
})

// Startup-script Forge event hook blocking anvil recipes for:
//   - ALL anvil operations on vanilla wooden tools (minecraft:wooden_*)
//     and removed wooden Spartan Weaponry weapons (spartanweaponry:wooden_*)
//   - Anvil repair/combining on all other Spartan Weaponry items (allowing
//     Enchanted Books and simple renaming)

ForgeEvents.onEvent('net.minecraftforge.event.AnvilUpdateEvent', event => {
  try {
    var left = event.left
    var right = event.right
    if (!left || left.isEmpty() || !right || right.isEmpty()) return

    var leftId = left.id
    if (leftId.startsWith('minecraft:wooden_') || global.removedSpartanWeapons.indexOf(leftId) !== -1) {
      event.setCanceled(true)
      return
    }
    if (leftId.startsWith('spartanweaponry:') && right.id !== 'minecraft:enchanted_book') {
      event.setCanceled(true)
    }
  } catch (err) {
    console.error('[progression_anvil_block] AnvilUpdateEvent error: ' + err)
  }
})
