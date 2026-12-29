// End-of-Copper-Age (stone_age) Scaling & Eye Cleanup for L_Ender's Cataclysm (3.31)
//
// Audited Player Stats at End of Copper Age (verified from installed JARs & AStages):
//   - Max HP:        20.0 (colorfulhearts is visual-only; no reachable heart items)
//   - Copper Armor:  ytech:copper_{boots,leggings,chestplate,helmet} = 1+2+4+1 = 8 Armor, 0 Toughness
//                    DR(dmg) = min(20, max(1.6, 8 - dmg/2)) / 25
//   - Weapons (50% uptime effective DPS, base player ATK = 1.0):
//       ytech:copper_sword                 -> 4.5 dmg @ 1.6/s = 3.60 eff DPS
//       spartanweaponry:copper_longsword   -> 7.75 dmg @ 1.4/s = 5.43 eff DPS
//       spartanweaponry:copper_halberd     -> 8.25 dmg @ 1.2/s = 4.95 eff DPS
//       spartanweaponry:copper_battle_hammer -> 9.0 dmg @ 0.8/s = 3.60 eff DPS
//       spartanweaponry:copper_dagger      -> 5.0 dmg @ 2.5/s = 6.25 eff DPS
//   - Sustain/Defense: Cooked foods, campfire regen, Farmer's Delight meals.
//                      NO minecraft:shield (gated to iron_age), NO potions/enchantments.
//
// See config/cataclysm-common.toml for native TOML multipliers and docs/CATACLYSM_BALANCE.md
// for the full breakdown. This script handles attributes without native TOML multipliers.
// Rhino 2001.2.3 safe: use `var` in loops and top-level Java.loadClass bindings.

const _CatAttributes = Java.loadClass('net.minecraft.world.entity.ai.attributes.Attributes')

function _setBaseAttribute(entity, attr, value, clearModifiers) {
  var inst = entity.getAttribute(attr)
  if (inst != null) {
    if (clearModifiers) {
      inst.removeModifiers()
    }
    inst.setBaseValue(value)
  }
}

// Idempotent spawn scaling guarded by persistentData flag so chunk reloads never stack/re-heal.
EntityEvents.spawned(event => {
  var entity = event.entity
  if (!entity || entity.level == null || entity.level.isClientSide()) return

  var entityType = String(entity.type)
  if (
    entityType !== 'cataclysm:ancient_remnant' &&
    entityType !== 'cataclysm:kobolediator' &&
    entityType !== 'cataclysm:koboleton'
  ) {
    return
  }

  var pdata = entity.persistentData
  if (pdata.getBoolean('pack_scaled')) return

  if (entityType === 'cataclysm:ancient_remnant') {
    // Keep native 12.0 armor / 4.0 armor toughness unmodified.
    // Set exact 20.0 HP and strip knockback resistance (caps/regen disabled in cataclysm-common.toml).
    _setBaseAttribute(entity, _CatAttributes.MAX_HEALTH, 20.0, true)
    entity.setHealth(20.0)
    _setBaseAttribute(entity, _CatAttributes.KNOCKBACK_RESISTANCE, 0.0, true)
  } else if (entityType === 'cataclysm:kobolediator') {
    // Reduce native 10.0 armor to 4.0
    _setBaseAttribute(entity, _CatAttributes.ARMOR, 4.0, false)
  } else if (entityType === 'cataclysm:koboleton') {
    // Native: 25 HP / 3.0 ATK -> target 20 HP (3-4 Copper hits) / 3.5 ATK (~2.6 net dmg = 13% HP)
    _setBaseAttribute(entity, _CatAttributes.MAX_HEALTH, 20.0, false)
    entity.setHealth(20.0)
    _setBaseAttribute(entity, _CatAttributes.ATTACK_DAMAGE, 3.5, false)
  }

  pdata.putBoolean('pack_scaled', true)
})

// Layer 1 erasure for disabled Cataclysm eyes + Copper-Age recipe for cataclysm:desert_eye
ServerEvents.recipes(event => {
  var erasedEyes = global.erasedCataclysmEyes || []
  for (var i = 0; i < erasedEyes.length; i++) {
    var eyeId = erasedEyes[i]
    event.remove({ output: eyeId })
    event.remove({ input: eyeId })
  }

  // Rewrite Eye of Desert from gold/emerald/ender_eye to Copper-Age + desert ingredients
  event.remove({ output: 'cataclysm:desert_eye' })
  event.shaped('cataclysm:desert_eye', [
    'GCG',
    'DSB',
    'FRB'
  ], {
    G: '#forge:ingots/copper',
    C: 'minecraft:chiseled_sandstone',
    D: 'minecraft:dead_bush',
    S: 'minecraft:spider_eye',
    B: 'minecraft:bone',
    F: 'minecraft:cactus',
    R: 'minecraft:rotten_flesh'
  }).id('ttech:cataclysm_desert_eye')
})
