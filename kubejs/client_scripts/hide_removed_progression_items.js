// The startup script shares the same weapon list with the server and creative inventory.
const JEIRecipeTypes = Java.loadClass('mezz.jei.api.constants.RecipeTypes')
const JEIArrayList = Java.loadClass('java.util.ArrayList')

JEIEvents.hideItems(event => {
  event.hide('ytech:antler_pickaxe')
  event.hide('minecraft:wooden_sword')
  for (var i = 0; i < global.removedSpartanWeapons.length; i++) {
    event.hide(global.removedSpartanWeapons[i])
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
    var outputs = recipe.getOutputs()
    for (var i = 0; i < outputs.size(); i++) {
      var id = outputs.get(i).id
      if (id.startsWith('minecraft:wooden_') || global.removedSpartanWeapons.indexOf(id) !== -1 ||
          (id.startsWith('spartanweaponry:') && recipe.getUid() != null)) {
        hidden.add(recipe)
        break
      }
    }
  }
  if (!hidden.isEmpty()) manager.hideRecipes(JEIRecipeTypes.ANVIL, hidden)
})
