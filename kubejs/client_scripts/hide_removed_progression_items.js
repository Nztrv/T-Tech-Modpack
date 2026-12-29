// The startup script shares the same weapon list with the server and creative inventory.
const JEIRecipeTypes = Java.loadClass('mezz.jei.api.constants.RecipeTypes')
const JEIArrayList = Java.loadClass('java.util.ArrayList')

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
