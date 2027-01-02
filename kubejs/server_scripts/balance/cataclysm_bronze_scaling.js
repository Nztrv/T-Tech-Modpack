// Bronze-Age (bronze_age) Scaling, Eye Cleanup & Gold Capstone Breakdown
// for L_Ender's Cataclysm (3.31) + Solid Gold Stairs (0.1.5-1.20.1-forge)
//
// Audited Player Stats at Bronze Age (verified from installed JARs & AStages):
//   - Max HP:        20.0 (colorfulhearts is visual-only; no reachable heart items)
//   - Bronze Armor:  ytech:bronze_{boots,leggings,chestplate,helmet} = 2+3+5+2 = 12 Armor, 0 Toughness
//                    DR(dmg) = min(20, max(2.4, 12 - dmg/2)) / 25
//   - Weapons (50% uptime effective DPS, base player ATK = 1.0):
//       ytech:bronze_sword                   -> 5.5 dmg @ 1.6/s = 4.40 eff DPS
//       spartanweaponry:bronze_dagger        -> 5.5 dmg @ 2.5/s = 6.88 eff DPS
//       spartanweaponry:bronze_longsword     -> 8.5 dmg @ 1.4/s = 5.95 eff DPS
//       spartanweaponry:bronze_halberd       -> 9.0 dmg @ 1.2/s = 5.40 eff DPS
//       spartanweaponry:bronze_battle_hammer -> 9.5 dmg @ 0.8/s = 3.80 eff DPS
//   - Sustain/Defense: Cooked foods, campfire regen, Farmer's Delight meals.
//                      NO minecraft:shield (gated to iron_age), NO potions/enchantments.
//
// See config/cataclysm-common.toml for native TOML multipliers,
// kubejs/startup_scripts/cataclysm_combat_hooks.js for effect/arrow hooks, and
// docs/CATACLYSM_BALANCE.md for the full breakdown.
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

// Idempotent spawn scaling guarded by persistentData flag (`pack_scaled_v3`) so chunk
// reloads never stack/re-heal, while entities from older `pack_scaled`/`pack_scaled_v2`
// worlds get rescaled immediately on load.
EntityEvents.spawned(event => {
  var entity = event.entity
  if (!entity || entity.level == null || entity.level.isClientSide()) return

  var entityType = String(entity.type)
  if (
    entityType !== 'cataclysm:ancient_remnant' &&
    entityType !== 'cataclysm:kobolediator' &&
    entityType !== 'cataclysm:wadjet' &&
    entityType !== 'cataclysm:koboleton'
  ) {
    return
  }

  var pdata = entity.persistentData
  if (pdata.getBoolean('pack_scaled_v3')) return
  if (pdata.contains('pack_scaled')) {
    pdata.remove('pack_scaled')
  }
  if (pdata.contains('pack_scaled_v2')) {
    pdata.remove('pack_scaled_v2')
  }

  if (entityType === 'cataclysm:ancient_remnant') {
    // 450 * 0.20 = 90 HP, 25 * 0.15 = 3.75 ATK, 1.0 Armor, 0 Toughness, 0 KB Resistance
    _setBaseAttribute(entity, _CatAttributes.MAX_HEALTH, 90.0, true)
    entity.setHealth(90.0)
    _setBaseAttribute(entity, _CatAttributes.ATTACK_DAMAGE, 3.75, true)
    _setBaseAttribute(entity, _CatAttributes.ARMOR, 1.0, true)
    _setBaseAttribute(entity, _CatAttributes.ARMOR_TOUGHNESS, 0.0, true)
    _setBaseAttribute(entity, _CatAttributes.KNOCKBACK_RESISTANCE, 0.0, true)
  } else if (entityType === 'cataclysm:kobolediator') {
    // 180 * 0.20 = 36 HP, 14 * 0.225 = 3.15 ATK, 1.0 Armor, 0 Toughness, 0 KB Resistance
    _setBaseAttribute(entity, _CatAttributes.MAX_HEALTH, 36.0, true)
    entity.setHealth(36.0)
    _setBaseAttribute(entity, _CatAttributes.ATTACK_DAMAGE, 3.15, true)
    _setBaseAttribute(entity, _CatAttributes.ARMOR, 1.0, true)
    _setBaseAttribute(entity, _CatAttributes.ARMOR_TOUGHNESS, 0.0, true)
    _setBaseAttribute(entity, _CatAttributes.KNOCKBACK_RESISTANCE, 0.0, true)
  } else if (entityType === 'cataclysm:wadjet') {
    // 150 * 0.20 = 30 HP, 11 * 0.25 = 2.75 ATK, 0.5 Armor, 0 Toughness, 0 KB Resistance
    _setBaseAttribute(entity, _CatAttributes.MAX_HEALTH, 30.0, true)
    entity.setHealth(30.0)
    _setBaseAttribute(entity, _CatAttributes.ATTACK_DAMAGE, 2.75, true)
    _setBaseAttribute(entity, _CatAttributes.ARMOR, 0.5, true)
    _setBaseAttribute(entity, _CatAttributes.ARMOR_TOUGHNESS, 0.0, true)
    _setBaseAttribute(entity, _CatAttributes.KNOCKBACK_RESISTANCE, 0.0, true)
  } else if (entityType === 'cataclysm:koboleton') {
    // Halved Bronze pass: 8 HP, 1.75 ATK, 0.0 Armor, 0.0 KB Resistance; cannot pick up loot
    _setBaseAttribute(entity, _CatAttributes.MAX_HEALTH, 8.0, true)
    entity.setHealth(8.0)
    _setBaseAttribute(entity, _CatAttributes.ATTACK_DAMAGE, 1.75, true)
    _setBaseAttribute(entity, _CatAttributes.ARMOR, 0.0, true)
    _setBaseAttribute(entity, _CatAttributes.KNOCKBACK_RESISTANCE, 0.0, true)
    entity.setCanPickUpLoot(false)
  }

  pdata.putBoolean('pack_scaled_v3', true)
})

// Tag every item as #cataclysm:sticky_item so Koboletons can never disarm or steal
// mainhand/offhand items (bypasses the <= 0.0 float edge case in Koboleton_Entity).
ServerEvents.tags('item', event => {
  event.add('cataclysm:sticky_item', /.*/)
})

// Layer 1 erasure for disabled Cataclysm eyes + Bronze-Age Desert Eye + Lossy Gold Capstone breakdown
ServerEvents.recipes(event => {
  var erasedEyes = global.erasedCataclysmEyes || []
  for (var i = 0; i < erasedEyes.length; i++) {
    var eyeId = erasedEyes[i]
    event.remove({ output: eyeId })
    event.remove({ input: eyeId })
  }

  // Rewrite Eye of Desert for Bronze-Age progression
  event.remove({ output: 'cataclysm:desert_eye' })
  event.shaped('cataclysm:desert_eye', [
    'GCG',
    'DSB',
    'FRB'
  ], {
    G: '#forge:ingots/bronze',
    C: 'minecraft:chiseled_sandstone',
    D: 'minecraft:dead_bush',
    S: 'minecraft:spider_eye',
    B: 'minecraft:bone',
    F: 'minecraft:cactus',
    R: 'minecraft:rotten_flesh'
  }).id('ttech:cataclysm_desert_eye')

  // Lossy breakdown of Solid Gold Stairs capstone blocks into gold ingots
  // (Prevents turning stairs/slabs into full gold_blocks or >9 ingots)
  var goldOutputs = ['minecraft:gold_block', 'minecraft:gold_ingot', 'minecraft:gold_nugget']
  for (var g = 0; g < goldOutputs.length; g++) {
    event.remove({ input: 'solid_gold_stairs:gold_stairs', output: goldOutputs[g] })
    event.remove({ input: 'solid_gold_stairs:gold_slab', output: goldOutputs[g] })
  }

  // 1 gold stair (1.5 gold blocks = 13.5 ingots native) -> 9 gold ingots (lossy)
  event.shapeless('9x minecraft:gold_ingot', ['solid_gold_stairs:gold_stairs'])
    .id('ttech:gold_stairs_to_ingots')

  // 1 gold slab (0.5 gold blocks = 4.5 ingots native) -> 4 gold ingots (lossy)
  event.shapeless('4x minecraft:gold_ingot', ['solid_gold_stairs:gold_slab'])
    .id('ttech:gold_slab_to_ingots')
})
