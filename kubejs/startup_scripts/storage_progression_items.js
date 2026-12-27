// Shared list of permanently retired Sophisticated Storage skip-tier upgrade items.
// Used by startup creative tab cleanup, recipe removal, AStages `disabled_items`, and JEI hiding.
global.removedSophisticatedSkipUpgrades = [
  'sophisticatedstorage:basic_to_iron_tier_upgrade',
  'sophisticatedstorage:basic_to_gold_tier_upgrade',
  'sophisticatedstorage:basic_to_diamond_tier_upgrade',
  'sophisticatedstorage:basic_to_netherite_tier_upgrade',
  'sophisticatedstorage:copper_to_gold_tier_upgrade',
  'sophisticatedstorage:copper_to_diamond_tier_upgrade',
  'sophisticatedstorage:copper_to_netherite_tier_upgrade',
  'sophisticatedstorage:iron_to_diamond_tier_upgrade',
  'sophisticatedstorage:iron_to_netherite_tier_upgrade',
  'sophisticatedstorage:gold_to_netherite_tier_upgrade'
]

try {
  StartupEvents.modifyCreativeTab('sophisticatedstorage:main', event => {
    for (var i = 0; i < global.removedSophisticatedSkipUpgrades.length; i++) {
      event.remove(global.removedSophisticatedSkipUpgrades[i])
    }
  })
} catch (err) {
  console.warn('[storage_progression_items] Could not modify sophisticatedstorage:main creative tab: ' + err)
}
