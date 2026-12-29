// The startup script shares the same weapon list with the server and creative inventory.
const JEIRecipeTypes = Java.loadClass('mezz.jei.api.constants.RecipeTypes')
const JEIArrayList = Java.loadClass('java.util.ArrayList')

// Cosmetic Botany Pots / Botany Pots Tiers variants hidden from JEI (and catalysts)
// while keeping their crafting/dyeing recipes functional in-game.
// Canonical terracotta & hopper terracotta pots remain visible across all 4 tiers (8 total).
const BOTANY_POT_COLORS = [
  'white', 'orange', 'magenta', 'light_blue', 'yellow', 'lime', 'pink', 'gray',
  'light_gray', 'cyan', 'purple', 'blue', 'brown', 'green', 'red', 'black'
]
const BOTANY_POT_MATERIALS = ['terracotta', 'concrete', 'glazed_terracotta']
const BOTANY_POT_SUFFIXES = ['_botany_pot', '_hopper_botany_pot']
const BOTANY_POT_TIERS = ['elite_', 'ultra_', 'creative_']

global.isPermanentlyHiddenAnvilRecipe = function (recipe) {
  var rawOutputs = recipe.getOutputs()
  var outputs = new JEIArrayList(rawOutputs)
  for (var i = 0; i < outputs.size(); i++) {
    var id = outputs.get(i).id
    if (
      id.startsWith('minecraft:wooden_') ||
      global.removedSpartanWeapons.indexOf(id) !== -1 ||
      (id.startsWith('spartanweaponry:') && recipe.getUid() != null)
    ) {
      return true
    }
  }
  return false
}

JEIEvents.hideItems(event => {
  event.hide('ytech:antler_pickaxe')
  event.hide('minecraft:wooden_sword')
  for (var i = 0; i < global.removedSpartanWeapons.length; i++) {
    event.hide(global.removedSpartanWeapons[i])
  }
  if (global.removedSophisticatedSkipUpgrades) {
    for (var s = 0; s < global.removedSophisticatedSkipUpgrades.length; s++) {
      event.hide(global.removedSophisticatedSkipUpgrades[s])
    }
  }
  if (global.erasedUnificationItems) {
    for (var u = 0; u < global.erasedUnificationItems.length; u++) {
      event.hide(global.erasedUnificationItems[u])
    }
  }
  if (global.erasedCataclysmEyes) {
    for (var e = 0; e < global.erasedCataclysmEyes.length; e++) {
      event.hide(global.erasedCataclysmEyes[e])
    }
  }

  // Hide 96 cosmetic botanypots:* + 288 cosmetic botanypotstiers:* variants
  for (var c = 0; c < BOTANY_POT_COLORS.length; c++) {
    var col = BOTANY_POT_COLORS[c]
    for (var m = 0; m < BOTANY_POT_MATERIALS.length; m++) {
      var mat = BOTANY_POT_MATERIALS[m]
      for (var sf = 0; sf < BOTANY_POT_SUFFIXES.length; sf++) {
        var suf = BOTANY_POT_SUFFIXES[sf]
        event.hide('botanypots:' + col + '_' + mat + suf)
        for (var t = 0; t < BOTANY_POT_TIERS.length; t++) {
          event.hide('botanypotstiers:' + BOTANY_POT_TIERS[t] + col + '_' + mat + suf)
        }
      }
    }
  }
})

// JEI generates anvil recipes independently of server recipes, including
// enchanted-book combinations without a recipe ID.
JEIEvents.removeRecipes(() => {
  const manager = global.jeiRuntime.getRecipeManager()
  const recipes = manager.createRecipeLookup(JEIRecipeTypes.ANVIL).get().iterator()
  const hidden = new JEIArrayList()
  while (recipes.hasNext()) {
    var recipe = recipes.next()
    if (global.isPermanentlyHiddenAnvilRecipe(recipe)) {
      hidden.add(recipe)
    }
  }
  if (!hidden.isEmpty()) manager.hideRecipes(JEIRecipeTypes.ANVIL, hidden)

  if (global.scheduleJeiStageSync) global.scheduleJeiStageSync(5)
})
