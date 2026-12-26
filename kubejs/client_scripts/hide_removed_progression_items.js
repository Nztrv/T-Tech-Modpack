// Hide retired Antler Pickaxe, Wooden Sword, and all removed Wooden Spartan Weaponry
// variants from JEI. (See kubejs/assets/emi/index/stacks/hidden_progression_items.json for EMI.)

const HIDDEN_PROGRESSION_ITEMS = [
  'ytech:antler_pickaxe',
  'minecraft:wooden_sword',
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

JEIEvents.hideItems(event => {
  for (let i = 0; i < HIDDEN_PROGRESSION_ITEMS.length; i++) {
    const id = HIDDEN_PROGRESSION_ITEMS[i]
    if (Item.exists(id)) {
      event.hide(id)
    }
  }
})

// Remove all Spartan Weaponry anvil repair recipes from JEI's minecraft:anvil tab.
// Verified UID format in JEI 15.75 (AnvilRecipeMaker + ResourceLocationUtil.sanitizePath):
//   spartanweaponry:/anvil.self_repair.spartanweaponry.<path>
//   spartanweaponry:/anvil.materials_repair.spartanweaponry.<path>
JEIEvents.removeRecipes(event => {
  try {
    const ForgeRegistries = Java.loadClass('net.minecraftforge.registries.ForgeRegistries')
    const uids = []
    const it = ForgeRegistries.ITEMS.getKeys().iterator()
    while (it.hasNext()) {
      const key = it.next()
      if (key.getNamespace() !== 'spartanweaponry') continue
      const p = key.getPath()
      uids.push('spartanweaponry:/anvil.self_repair.spartanweaponry.' + p)
      uids.push('spartanweaponry:/anvil.materials_repair.spartanweaponry.' + p)
    }
    if (uids.length > 0) {
      event.remove('minecraft:anvil', uids)
    }
  } catch (err) {
    console.error('[hide_removed_progression_items] Failed removing Spartan Weaponry JEI anvil recipes: ' + err)
  }
})
