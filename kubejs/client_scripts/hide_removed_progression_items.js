// Hide retired Antler Pickaxe, Wooden Sword, and all 25 removed Wooden Spartan Weaponry
// weapons from JEI, and remove all wooden tool + Spartan Weaponry anvil recipes from JEI.
// (See kubejs/assets/emi/index/stacks/hidden_progression_items.json for EMI.)

const _JEIRegistries = Java.loadClass('net.minecraftforge.registries.ForgeRegistries')
const _JEIRL = Java.loadClass('net.minecraft.resources.ResourceLocation')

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
  try {
    let hidden = 0
    for (let i = 0; i < HIDDEN_PROGRESSION_ITEMS.length; i++) {
      const id = HIDDEN_PROGRESSION_ITEMS[i]
      if (_JEIRegistries.ITEMS.containsKey(new _JEIRL(id))) {
        event.hide(id)
        hidden++
      }
    }
    console.info('[hide_removed_progression_items] Hid ' + hidden + ' items in JEI')
  } catch (err) {
    console.error('[hide_removed_progression_items] JEIEvents.hideItems error: ' + err)
  }
})

// Remove ALL JEI minecraft:anvil recipes producing:
//   - any vanilla wooden tool (minecraft:wooden_*) — self-repair, material-repair, AND enchanted book recipes
//   - any Spartan Weaponry item (spartanweaponry:*) — self-repair, material-repair, AND enchanted book recipes for wooden_*
JEIEvents.removeRecipes(event => {
  try {
    const uids = []
    const vanillaWooden = ['wooden_pickaxe', 'wooden_axe', 'wooden_shovel', 'wooden_hoe', 'wooden_sword']
    for (let i = 0; i < vanillaWooden.length; i++) {
      const p = vanillaWooden[i]
      uids.push('minecraft:/anvil.self_repair.minecraft.' + p)
      uids.push('minecraft:/anvil.materials_repair.minecraft.' + p)
    }

    const it = _JEIRegistries.ITEMS.getKeys().iterator()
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

    // Also hide null-UID JEI Anvil recipes (Enchanted Book combinations) whose
    // output is any minecraft:wooden_* or spartanweaponry:wooden_* item.
    const RecipeTypes = Java.loadClass('mezz.jei.api.constants.RecipeTypes')
    const ArrayList = Java.loadClass('java.util.ArrayList')
    const runtimeField = event.getClass().getDeclaredField('runtime')
    runtimeField.setAccessible(true)
    const runtime = runtimeField.get(event)
    if (runtime) {
      const recipeManager = runtime.getRecipeManager()
      const allAnvil = recipeManager.createRecipeLookup(RecipeTypes.ANVIL).get().toList()
      const toHide = new ArrayList()
      for (let i = 0; i < allAnvil.size(); i++) {
        const recipe = allAnvil.get(i)
        const outputs = recipe.getOutputs()
        let match = false
        for (let j = 0; j < outputs.size(); j++) {
          const outStack = outputs.get(j)
          if (!outStack || outStack.isEmpty()) continue
          const outKey = _JEIRegistries.ITEMS.getKey(outStack.getItem())
          if (!outKey) continue
          const outId = outKey.toString()
          if (outId.startsWith('minecraft:wooden_') || outId.startsWith('spartanweaponry:wooden_')) {
            match = true
            break
          }
        }
        if (match) {
          toHide.add(recipe)
        }
      }
      if (!toHide.isEmpty()) {
        recipeManager.hideRecipes(RecipeTypes.ANVIL, toHide)
        console.info('[hide_removed_progression_items] Hid ' + toHide.size() + ' wooden tool/weapon JEI anvil recipes')
      }
    }
  } catch (err) {
    console.error('[hide_removed_progression_items] Failed removing JEI anvil recipes: ' + err)
  }
})
