// KubeJS exposes ForgeEvents only to startup scripts.
// Forwards natural/chunk/structure spawn events to dimension_mob_quarantine.js
// so Alex's Mobs can NEVER spawn outside minecraft:overworld (and NEVER in old_world:old_world).

ForgeEvents.onEvent('net.minecraftforge.event.entity.living.MobSpawnEvent$FinalizeSpawn', event => {
  try {
    if (global.handleDimensionMobQuarantine) {
      global.handleDimensionMobQuarantine(event)
    }
  } catch (err) {
    console.error('[dimension_mob_quarantine] FinalizeSpawn hook error: ' + err)
  }
})

ForgeEvents.onEvent('net.minecraftforge.event.entity.living.MobSpawnEvent$PositionCheck', event => {
  try {
    if (global.handleDimensionMobPositionCheck) {
      global.handleDimensionMobPositionCheck(event)
    }
  } catch (err) {
    console.error('[dimension_mob_quarantine] PositionCheck hook error: ' + err)
  }
})
