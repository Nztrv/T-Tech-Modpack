// Dynamic client-side JEI recipe & category visibility filter tied to the
// 5-stage progression system: primitive -> stone_age -> bronze_age -> iron_age -> wip_age.
//
// - No age: ALL JEI recipe categories are hidden.
// - Primitive only: YTech categories + ytech:* recipes + core primitive Minecraft/TTech recipes
//   (all restricted outputs like Bronze, Copper/Tin gear, Iron, Gold, Lead, Nether stay hidden).
// - Stone Age / Bronze Age: Early vanilla + survival mod recipes (anvil/blasting/brewing/smithing/info hidden).
// - Iron Age: Same as Stone/Bronze, PLUS minecraft:anvil (except disabled recipes) and minecraft:blasting.
// - WIP Age: All categories and recipes visible except permanently disabled items/anvil recipes.

const _JeiAClientRestrictionManager = Java.loadClass('com.alessandro.astages.engine.AClientRestrictionManager')
const _JeiAClientHolder = Java.loadClass('com.alessandro.astages.api.holder.AClientHolder')
const _JeiMcRecipe = Java.loadClass('net.minecraft.world.item.crafting.Recipe')
const _JeiFilterArrayList = Java.loadClass('java.util.ArrayList')

const SHARED_VANILLA_RECIPE_CATEGORIES = {
  'minecraft:crafting': true,
  'minecraft:furnace': true,
  'minecraft:smelting': true,
  'minecraft:campfire': true,
  'minecraft:smoking': true,
  'minecraft:stonecutting': true
}

const PRIMITIVE_ALLOWED_EXTRA_RECIPES = {
  'ttech:wooden_plate_from_chopping': true,
  'ttech:wooden_pickaxe': true,
  'ttech:wooden_axe': true,
  'ttech:wooden_shovel': true,
  'ttech:wooden_hoe': true,
  'minecraft:oak_planks': true, 'minecraft:birch_planks': true, 'minecraft:spruce_planks': true,
  'minecraft:oak_slab': true, 'minecraft:birch_slab': true, 'minecraft:spruce_slab': true,
  'minecraft:crafting_table': true, 'minecraft:chest': true, 'minecraft:barrel': true,
  'minecraft:furnace': true, 'minecraft:campfire': true, 'minecraft:torch': true, 'minecraft:charcoal': true,
  'minecraft:composter': true, 'minecraft:loom': true, 'minecraft:smoker': true,
  'minecraft:grindstone': true, 'minecraft:stonecutter': true,
  'minecraft:cartography_table': true, 'minecraft:fletching_table': true,
  'minecraft:brick': true, 'minecraft:bricks': true, 'minecraft:terracotta': true,
  'minecraft:mud': true, 'minecraft:packed_mud': true, 'minecraft:mud_bricks': true,
  'minecraft:stone_bricks': true, 'minecraft:smooth_stone': true, 'minecraft:smooth_stone_slab': true,
  'minecraft:stone_slab': true, 'minecraft:cobblestone_slab': true,
  'minecraft:glass': true, 'minecraft:flower_pot': true, 'minecraft:decorated_pot': true,
  'minecraft:bone_meal': true, 'minecraft:bone_meal_from_bone_block': true,
  'minecraft:leather_helmet': true, 'minecraft:leather_chestplate': true,
  'minecraft:leather_leggings': true, 'minecraft:leather_boots': true,
  'minecraft:bowl': true, 'minecraft:bread': true,
  'minecraft:cooked_beef': true, 'minecraft:cooked_beef_from_smoking': true, 'minecraft:cooked_beef_from_campfire_cooking': true,
  'minecraft:cooked_porkchop': true, 'minecraft:cooked_porkchop_from_smoking': true, 'minecraft:cooked_porkchop_from_campfire_cooking': true,
  'minecraft:cooked_mutton': true, 'minecraft:cooked_mutton_from_smoking': true, 'minecraft:cooked_mutton_from_campfire_cooking': true,
  'minecraft:cooked_chicken': true, 'minecraft:cooked_chicken_from_smoking': true, 'minecraft:cooked_chicken_from_campfire_cooking': true,
  'minecraft:cooked_rabbit': true, 'minecraft:cooked_rabbit_from_smoking': true, 'minecraft:cooked_rabbit_from_campfire_cooking': true,
  'minecraft:cooked_cod': true, 'minecraft:cooked_cod_from_smoking': true, 'minecraft:cooked_cod_from_campfire_cooking': true,
  'minecraft:cooked_salmon': true, 'minecraft:cooked_salmon_from_smoking': true, 'minecraft:cooked_salmon_from_campfire_cooking': true,
  'minecraft:white_bed': true, 'minecraft:light_gray_bed': true, 'minecraft:gray_bed': true,
  'minecraft:black_bed': true, 'minecraft:brown_bed': true, 'minecraft:pink_bed': true,
  'minecraft:copper_ingot': true, 'minecraft:copper_ingot_from_smelting_raw_copper': true,
  'minecraft:copper_ingot_from_smelting_copper_ore': true, 'minecraft:copper_ingot_from_waxed_copper_block': true,
  'minecraft:raw_copper_block': true, 'minecraft:map': true, 'minecraft:target': true
}

const STONE_HIDDEN_CATEGORIES = {
  'minecraft:anvil': true,
  'minecraft:brewing': true,
  'minecraft:smithing': true,
  'minecraft:blasting': true,
  'minecraft:information': true,
  'jei:information': true
}

const IRON_HIDDEN_CATEGORIES = {
  'minecraft:brewing': true,
  'minecraft:smithing': true,
  'minecraft:information': true,
  'jei:information': true
}

const STONE_BASE_NAMESPACES = [
  'minecraft',
  'spartanweaponry',
  'farmersdelight',
  'butchery',
  'hardcore_torches',
  'copperative',
  'larryscopperhopper',
  'thirst',
  'sophisticatedstorage',
  'sophisticatedbackpacks',
  'ttech'
]

var _jeiSyncPendingTicks = -1
var _jeiSyncRetriesLeft = 0

function _jeiHasStage(stage) {
  return AStagesClient.playerHasStage(stage) || AStagesClient.serverHasStage(stage)
}

function _jeiGetRecipeId(category, recipe) {
  var id = null
  try {
    id = category.getRegistryName(recipe)
  } catch (e1) {
    id = null
  }
  if (id == null && recipe instanceof _JeiMcRecipe) {
    try {
      id = recipe.getId()
    } catch (e2) {
      id = null
    }
  }
  return id != null ? id.toString() : null
}

function _jeiIsOutputRestricted(recipe, regAccess, holder) {
  if (recipe instanceof _JeiMcRecipe) {
    try {
      var out = recipe.getResultItem(regAccess)
      if (out != null && !out.isEmpty()) {
        return _JeiAClientRestrictionManager.ITEM_INSTANCE.getRestriction(holder, out) != null
      }
    } catch (e) {
      return false
    }
  }
  return false
}

function _jeiBuildAllowedSet(hasPrimitive) {
  var set = {}
  for (var i = 0; i < STONE_BASE_NAMESPACES.length; i++) {
    set[STONE_BASE_NAMESPACES[i]] = true
  }
  if (hasPrimitive) set['ytech'] = true
  return set
}

function _jeiNamespaceOf(rlString) {
  var idx = rlString.indexOf(':')
  return idx !== -1 ? rlString.substring(0, idx) : 'minecraft'
}

function _applyJeiStageFilter() {
  if (global.jeiRuntime == null || Client.level == null || !_JeiAClientRestrictionManager.areRestrictionsAvailable()) {
    if (_jeiSyncRetriesLeft > 0) {
      _jeiSyncRetriesLeft--
      _jeiSyncPendingTicks = 10
    } else {
      _jeiSyncPendingTicks = -1
      console.warn('[jei_stage_recipe_filter] Gave up waiting for JEI / AStages client restrictions')
    }
    return
  }

  _jeiSyncPendingTicks = -1
  _jeiSyncRetriesLeft = 0

  var manager = global.jeiRuntime.getRecipeManager()
  var regAccess = Client.level.registryAccess()
  var holder = _JeiAClientHolder.serverAndPlayer()

  var hasPrimitive = _jeiHasStage('primitive')
  var hasStone = _jeiHasStage('stone_age')
  var hasBronze = _jeiHasStage('bronze_age')
  var hasIron = _jeiHasStage('iron_age')
  var hasWip = _jeiHasStage('wip_age')

  var mode = 'none'
  if (hasWip) {
    mode = 'wip'
  } else if (hasIron) {
    mode = 'iron'
  } else if (hasStone || hasBronze) {
    mode = 'stone'
  } else if (hasPrimitive) {
    mode = 'primitive'
  }

  var allowedNs = _jeiBuildAllowedSet(hasPrimitive)
  var categories = manager.createRecipeCategoryLookup().includeHidden().get().iterator()
  var catCount = 0
  var hiddenCatCount = 0

  while (categories.hasNext()) {
    var category = categories.next()
    catCount++
    try {
      var recipeType = category.getRecipeType()
      var uidObj = recipeType.getUid()
      var catUid = uidObj.toString()
      var catNs = uidObj.getNamespace()

      // Case 0: No age unlocked -> hide EVERY recipe category in JEI.
      if (mode === 'none') {
        manager.hideRecipeCategory(recipeType)
        hiddenCatCount++
        continue
      }

      // Case 1: Primitive only -> YTech categories + ytech:* recipes + core primitive MC/TTech recipes.
      if (mode === 'primitive') {
        if (catNs === 'ytech') {
          var primYtechIt = manager.createRecipeLookup(recipeType).includeHidden().get().iterator()
          var primYtechHidden = new _JeiFilterArrayList()
          var primYtechVisible = new _JeiFilterArrayList()
          while (primYtechIt.hasNext()) {
            var pyRec = primYtechIt.next()
            if (_jeiIsOutputRestricted(pyRec, regAccess, holder)) {
              primYtechHidden.add(pyRec)
            } else {
              primYtechVisible.add(pyRec)
            }
          }
          if (!primYtechHidden.isEmpty()) manager.hideRecipes(recipeType, primYtechHidden)
          if (!primYtechVisible.isEmpty()) manager.unhideRecipes(recipeType, primYtechVisible)
          if (primYtechVisible.isEmpty()) {
            manager.hideRecipeCategory(recipeType)
            hiddenCatCount++
          } else {
            manager.unhideRecipeCategory(recipeType)
          }
        } else if (SHARED_VANILLA_RECIPE_CATEGORIES[catUid]) {
          var primShIt = manager.createRecipeLookup(recipeType).includeHidden().get().iterator()
          var primShHidden = new _JeiFilterArrayList()
          var primShVisible = new _JeiFilterArrayList()
          while (primShIt.hasNext()) {
            var psRec = primShIt.next()
            var psId = _jeiGetRecipeId(category, psRec)
            var isPrimAllowed = (psId != null && (psId.indexOf('ytech:') === 0 || !!PRIMITIVE_ALLOWED_EXTRA_RECIPES[psId]))
            if (isPrimAllowed && !_jeiIsOutputRestricted(psRec, regAccess, holder)) {
              primShVisible.add(psRec)
            } else {
              primShHidden.add(psRec)
            }
          }
          if (!primShHidden.isEmpty()) manager.hideRecipes(recipeType, primShHidden)
          if (!primShVisible.isEmpty()) manager.unhideRecipes(recipeType, primShVisible)
          if (primShVisible.isEmpty()) {
            manager.hideRecipeCategory(recipeType)
            hiddenCatCount++
          } else {
            manager.unhideRecipeCategory(recipeType)
          }
        } else {
          manager.hideRecipeCategory(recipeType)
          hiddenCatCount++
        }
        continue
      }

      // Case 2: Stone / Bronze / Iron -> early survival namespaces & unlocked outputs only.
      if (mode === 'stone' || mode === 'iron') {
        var hiddenCatSet = (mode === 'iron') ? IRON_HIDDEN_CATEGORIES : STONE_HIDDEN_CATEGORIES
        if (hiddenCatSet[catUid] || !allowedNs[catNs]) {
          manager.hideRecipeCategory(recipeType)
          hiddenCatCount++
          continue
        }
        var stIt = manager.createRecipeLookup(recipeType).includeHidden().get().iterator()
        var stHidden = new _JeiFilterArrayList()
        var stVisible = new _JeiFilterArrayList()
        while (stIt.hasNext()) {
          var stRec = stIt.next()
          var stAnvilBlocked = (catUid === 'minecraft:anvil' && global.isPermanentlyHiddenAnvilRecipe && global.isPermanentlyHiddenAnvilRecipe(stRec))
          var stId = _jeiGetRecipeId(category, stRec)
          var stNsOk = (stId == null) || !!allowedNs[_jeiNamespaceOf(stId)]
          if (!stAnvilBlocked && stNsOk && !_jeiIsOutputRestricted(stRec, regAccess, holder)) {
            stVisible.add(stRec)
          } else {
            stHidden.add(stRec)
          }
        }
        if (!stHidden.isEmpty()) manager.hideRecipes(recipeType, stHidden)
        if (!stVisible.isEmpty()) manager.unhideRecipes(recipeType, stVisible)
        if (stVisible.isEmpty()) {
          manager.hideRecipeCategory(recipeType)
          hiddenCatCount++
        } else {
          manager.unhideRecipeCategory(recipeType)
        }
        continue
      }

      // Case 3: WIP Age -> all categories & recipes visible except permanently disabled items/anvil recipes.
      var wipIt = manager.createRecipeLookup(recipeType).includeHidden().get().iterator()
      var wipHidden = new _JeiFilterArrayList()
      var wipVisible = new _JeiFilterArrayList()
      while (wipIt.hasNext()) {
        var wRec = wipIt.next()
        var isAnvilBlocked = (catUid === 'minecraft:anvil' && global.isPermanentlyHiddenAnvilRecipe && global.isPermanentlyHiddenAnvilRecipe(wRec))
        if (isAnvilBlocked || _jeiIsOutputRestricted(wRec, regAccess, holder)) {
          wipHidden.add(wRec)
        } else {
          wipVisible.add(wRec)
        }
      }
      if (!wipHidden.isEmpty()) manager.hideRecipes(recipeType, wipHidden)
      if (!wipVisible.isEmpty()) manager.unhideRecipes(recipeType, wipVisible)
      manager.unhideRecipeCategory(recipeType)
    } catch (catErr) {
      console.warn('[jei_stage_recipe_filter] Skipped category error: ' + catErr)
    }
  }

  console.info('[jei_stage_recipe_filter] Applied JEI filter mode="' + mode + '" (' + hiddenCatCount + '/' + catCount + ' categories hidden)')
}

global.scheduleJeiStageSync = function (delayTicks) {
  var delay = (typeof delayTicks === 'number' && delayTicks >= 0) ? delayTicks : 5
  _jeiSyncPendingTicks = delay
  _jeiSyncRetriesLeft = 20
}

ClientEvents.loggedIn(() => {
  global.scheduleJeiStageSync(15)
})

ClientEvents.loggedOut(() => {
  _jeiSyncPendingTicks = -1
  _jeiSyncRetriesLeft = 0
})

ClientEvents.tick(() => {
  if (_jeiSyncPendingTicks < 0) return
  if (_jeiSyncPendingTicks > 0) {
    _jeiSyncPendingTicks--
    return
  }
  try {
    _applyJeiStageFilter()
  } catch (err) {
    _jeiSyncPendingTicks = -1
    _jeiSyncRetriesLeft = 0
    console.error('[jei_stage_recipe_filter] ' + err)
  }
})
