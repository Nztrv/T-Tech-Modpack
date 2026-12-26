// Startup-script Forge event hook blocking anvil recipes for:
//   - ALL anvil operations on vanilla wooden tools (minecraft:wooden_*)
//     and removed wooden Spartan Weaponry weapons (spartanweaponry:wooden_*)
//   - Anvil repair/combining on all other Spartan Weaponry items (allowing
//     Enchanted Books and simple renaming)

ForgeEvents.onEvent('net.minecraftforge.event.AnvilUpdateEvent', event => {
  try {
    const left = event.left
    const right = event.right
    if (!left || left.isEmpty() || !right || right.isEmpty()) return

    const leftId = left.id
    if (leftId.startsWith('minecraft:wooden_') || leftId.startsWith('spartanweaponry:wooden_')) {
      event.setCanceled(true)
      return
    }
    if (leftId.startsWith('spartanweaponry:') && right.id !== 'minecraft:enchanted_book') {
      event.setCanceled(true)
    }
  } catch (err) {
    console.error('[progression_anvil_block] AnvilUpdateEvent error: ' + err)
  }
})
