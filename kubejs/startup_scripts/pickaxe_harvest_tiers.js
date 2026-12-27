// Pickaxe-only harvest tier progression (Minecraft 1.20.1 Forge)
// Order: Wood < Stone < Copper/Tin < Bronze < Iron < Gold < Diamond < Netherite
//
// YTech's built-in YTechTier.getTag() returns #forge:needs_wood_tool for all of
// COPPER/TIN/LEAD/BRONZE, so it cannot enforce per-tier ore gates on its own.
// We register dedicated ForgeTier wrappers copying each pickaxe's exact existing
// stats and assign them only to the pickaxes via KubeJS's public-f TieredItem.tier AT.

const _PickTieredItem = Java.loadClass('net.minecraft.world.item.TieredItem')
const _PickTiers = Java.loadClass('net.minecraft.world.item.Tiers')
const _PickForgeTier = Java.loadClass('net.minecraftforge.common.ForgeTier')
const _PickTierSortingRegistry = Java.loadClass('net.minecraftforge.common.TierSortingRegistry')
const _PickBlockTags = Java.loadClass('net.minecraft.tags.BlockTags')
const _PickRL = Java.loadClass('net.minecraft.resources.ResourceLocation')
const _PickCollections = Java.loadClass('java.util.Collections')

function _pickRegisterOrGetTier(tierId, level, origTier, blockTagId, afterTier, beforeTier) {
  var rl = new _PickRL(tierId)
  var existing = _PickTierSortingRegistry.byName(rl)
  if (existing != null) return existing

  var tag = _PickBlockTags.create(new _PickRL(blockTagId))
  var forgeTier = new _PickForgeTier(
    level,
    origTier.getUses(),
    origTier.getSpeed(),
    origTier.getAttackDamageBonus(),
    origTier.getEnchantmentValue(),
    tag,
    function () { return origTier.getRepairIngredient() }
  )
  return _PickTierSortingRegistry.registerTier(
    forgeTier,
    rl,
    _PickCollections.singletonList(afterTier),
    _PickCollections.singletonList(beforeTier)
  )
}

function _pickAssignTier(item, newTier, label) {
  if (!(item instanceof _PickTieredItem)) {
    console.warn('[pickaxe_harvest_tiers] Skipping non-TieredItem: ' + label)
    return
  }
  item.tier = newTier
  if (item.getTier() !== newTier) {
    console.error('[pickaxe_harvest_tiers] Failed to update tier field on: ' + label)
  }
}

ItemEvents.modification(event => {
  try {
    var copperTier = null
    var tinTier = null
    var bronzeTier = null

    // 1. Copper Pickaxe: above Stone, below Iron (#ttech:needs_copper_tool)
    event.modify('ytech:copper_pickaxe', item => {
      if (!(item instanceof _PickTieredItem)) return
      copperTier = _pickRegisterOrGetTier(
        'ttech:copper',
        1,
        item.getTier(),
        'ttech:needs_copper_tool',
        _PickTiers.STONE,
        _PickTiers.IRON
      )
      _pickAssignTier(item, copperTier, 'ytech:copper_pickaxe')
    })

    // 2. Tin Pickaxe: equivalent to Copper (immediately after ttech:copper with
    //    empty tag #ttech:needs_tin_tool so Copper and Tin share identical drops)
    event.modify('ytech:tin_pickaxe', item => {
      if (!(item instanceof _PickTieredItem)) return
      var afterRef = copperTier != null ? copperTier : _PickTiers.STONE
      tinTier = _pickRegisterOrGetTier(
        'ttech:tin',
        1,
        item.getTier(),
        'ttech:needs_tin_tool',
        afterRef,
        _PickTiers.IRON
      )
      _pickAssignTier(item, tinTier, 'ytech:tin_pickaxe')
    })

    // 3. Bronze Pickaxe: above Copper/Tin, below Iron (#ttech:needs_bronze_tool)
    event.modify('ytech:bronze_pickaxe', item => {
      if (!(item instanceof _PickTieredItem)) return
      var afterRef = tinTier != null ? tinTier : (copperTier != null ? copperTier : _PickTiers.STONE)
      bronzeTier = _pickRegisterOrGetTier(
        'ttech:bronze',
        2,
        item.getTier(),
        'ttech:needs_bronze_tool',
        afterRef,
        _PickTiers.IRON
      )
      _pickAssignTier(item, bronzeTier, 'ytech:bronze_pickaxe')
    })

    // 4. Gold Pickaxe: moved above Iron and below Diamond (#ttech:needs_gold_tool)
    //    without altering non-pickaxe golden tools or vanilla Tiers.GOLD edges.
    event.modify('minecraft:golden_pickaxe', item => {
      if (!(item instanceof _PickTieredItem)) return
      var goldPickTier = _pickRegisterOrGetTier(
        'ttech:gold_pickaxe',
        2,
        item.getTier(),
        'ttech:needs_gold_tool',
        _PickTiers.IRON,
        _PickTiers.DIAMOND
      )
      _pickAssignTier(item, goldPickTier, 'minecraft:golden_pickaxe')
    })

    console.info('[pickaxe_harvest_tiers] Registered pickaxe harvest tiers: Wood < Stone < Copper/Tin < Bronze < Iron < Gold < Diamond < Netherite')
  } catch (err) {
    console.error('[pickaxe_harvest_tiers] Failed to register pickaxe harvest tiers: ' + err)
  }
})
