// Temporary bidirectional Diamond Block portal between Old World (Beta 1.7.3)
// and New World (1.20.1 Overworld).
// Uses default PortalIgnitionSource.FIRE (Flint & Steel / Fire Charge).
// returnDim(overworld, true) allows ignition in BOTH minecraft:overworld and
// old_world:old_world while preventing ignition in the Nether and End.

// Keep class bindings outside the try block to avoid Rhino redeclaration errors.
const CustomPortalBuilder = Java.loadClass('net.kyrptonaught.customportalapi.api.CustomPortalBuilder')
const ResourceLocation = Java.loadClass('net.minecraft.resources.ResourceLocation')

StartupEvents.postInit(() => {
  try {
    CustomPortalBuilder.beginPortal()
      // KubeJS can also convert a ResourceLocation to a Block, so select the overload explicitly.
      ['frameBlock(net.minecraft.resources.ResourceLocation)'](new ResourceLocation('minecraft', 'diamond_block'))
      .destDimID(new ResourceLocation('old_world', 'old_world'))
      .returnDim(new ResourceLocation('minecraft', 'overworld'), true)
      .tintColor(80, 220, 240)
      .registerPortal()

    console.info('[old_world_portal] Registered Diamond Block portal (old_world:old_world <-> minecraft:overworld)')
  } catch (err) {
    console.error('[old_world_portal] Failed to register Diamond Block portal: ' + err)
  }
})
